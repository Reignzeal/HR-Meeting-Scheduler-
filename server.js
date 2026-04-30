const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const tls = require("tls");

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "0.0.0.0";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Imagineyou";
const HR_EMAIL = "bobiallor@imlcs.org";
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "schedule.json");
const OUTBOX_FILE = path.join(DATA_DIR, "email-outbox.jsonl");
const PUBLIC_FILES = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/app.js", "app.js"],
]);
const SLOTS = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"];
const sessions = new Map();

const initialData = {
  bookings: [],
  blockedDates: [],
  blockedSlots: [],
  sentReminders: [],
};

const ensureData = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
  }
};

const readData = () => {
  ensureData();
  return { ...initialData, ...JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) };
};

const writeData = (data) => {
  ensureData();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
};

const sendJson = (res, status, payload, headers = {}) => {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(JSON.stringify(payload));
};

const readJsonBody = (req) => {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON request."));
      }
    });
  });
};

const parseCookies = (cookieHeader = "") => {
  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((item) => item.trim().split("="))
      .filter(([key, value]) => key && value)
      .map(([key, value]) => [key, decodeURIComponent(value)])
  );
};

const createSession = () => {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { role: "admin", expiresAt: Date.now() + 1000 * 60 * 60 * 8 });
  return token;
};

const getSession = (req) => {
  const token = parseCookies(req.headers.cookie).hr_session;
  const session = token ? sessions.get(token) : null;

  if (!session || session.expiresAt < Date.now()) {
    if (token) {
      sessions.delete(token);
    }
    return null;
  }

  return { token, ...session };
};

const requireAdmin = (req, res) => {
  const session = getSession(req);

  if (!session || session.role !== "admin") {
    sendJson(res, 401, { error: "Admin access required." });
    return null;
  }

  return session;
};

const isValidDate = (date) => /^\d{4}-\d{2}-\d{2}$/.test(String(date || ""));
const isValidTime = (time) => SLOTS.includes(time);
const normalize = (value) => String(value || "").trim();

const isWeekday = (dateString) => {
  const day = new Date(`${dateString}T12:00:00`).getDay();
  return day > 0 && day < 6;
};

const isPastSlot = (date, time) => {
  return new Date(`${date}T${time}:00`).getTime() <= Date.now();
};

const isSlotBlocked = (data, date, time) => {
  return (
    data.blockedDates.includes(date) ||
    data.blockedSlots.some((slot) => slot.date === date && slot.time === time)
  );
};

const isSlotBooked = (data, date, time, exceptId = "") => {
  return data.bookings.some(
    (booking) =>
      booking.status !== "canceled" &&
      booking.id !== exceptId &&
      booking.date === date &&
      booking.time === time
  );
};

const getAvailability = (data) => {
  const days = [];
  const start = new Date();

  for (let index = 0; index < 45; index += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const dateString = date.toISOString().slice(0, 10);

    if (!isWeekday(dateString) || data.blockedDates.includes(dateString)) {
      continue;
    }

    const slots = SLOTS.filter((time) => {
      return !isPastSlot(dateString, time) && !isSlotBlocked(data, dateString, time) && !isSlotBooked(data, dateString, time);
    });

    days.push({ date: dateString, slots });
  }

  return days;
};

const validateOpenSlot = (data, date, time, exceptId = "") => {
  if (!isValidDate(date) || !isValidTime(time)) {
    return "Choose a valid available date and time.";
  }

  if (!isWeekday(date)) {
    return "HR meetings are available Monday through Friday.";
  }

  if (isPastSlot(date, time)) {
    return "That time has already passed.";
  }

  if (isSlotBlocked(data, date, time)) {
    return "That date or time slot is blocked by HR.";
  }

  if (isSlotBooked(data, date, time, exceptId)) {
    return "That time slot has already been booked.";
  }

  return "";
};

const emailHtml = ({ title, lines }) => `
  <div style="font-family:Arial,sans-serif;color:#17202a;line-height:1.5">
    <h2>${escapeHtml(title)}</h2>
    ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
  </div>
`;

const escapeHtml = (value) => {
  return String(value).replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char];
  });
};

const smtpSend = ({ to, subject, html, text }) => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return Promise.resolve(false);
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
  const from = process.env.SMTP_FROM || HR_EMAIL;

  return new Promise((resolve, reject) => {
    let socket = secure ? tls.connect(port, process.env.SMTP_HOST) : net.connect(port, process.env.SMTP_HOST);
    let buffer = "";
    let pending = Promise.resolve();

    const command = (line, expected = [250]) => {
      pending = pending.then(() => {
        return new Promise((commandResolve, commandReject) => {
          const onData = (chunk) => {
            buffer += chunk.toString();
            const lines = buffer.split(/\r?\n/).filter(Boolean);
            const last = lines[lines.length - 1] || "";

            if (/^\d{3} /.test(last)) {
              socket.off("data", onData);
              const code = Number(last.slice(0, 3));
              buffer = "";
              if (expected.includes(code)) {
                commandResolve();
              } else {
                commandReject(new Error(`SMTP error ${code}: ${last}`));
              }
            }
          };
          socket.on("data", onData);
          if (line) {
            socket.write(`${line}\r\n`);
          }
        });
      });
      return pending;
    };

    socket.setTimeout(15000);
    socket.on("timeout", () => reject(new Error("SMTP connection timed out.")));
    socket.on("error", reject);
    socket.on(secure ? "secureConnect" : "connect", async () => {
      try {
        await command("", [220]);
        await command(`EHLO ${process.env.SMTP_HELO || "localhost"}`);

        if (!secure) {
          await command("STARTTLS", [220]);
          socket.removeAllListeners("data");
          socket = tls.connect({ socket, servername: process.env.SMTP_HOST });
          await new Promise((resolveUpgrade, rejectUpgrade) => {
            socket.once("secureConnect", resolveUpgrade);
            socket.once("error", rejectUpgrade);
          });
          await command(`EHLO ${process.env.SMTP_HELO || "localhost"}`);
        }

        await command(`AUTH PLAIN ${Buffer.from(`\0${process.env.SMTP_USER}\0${process.env.SMTP_PASS}`).toString("base64")}`, [235]);
        await command(`MAIL FROM:<${from}>`);
        await command(`RCPT TO:<${to}>`);
        await command("DATA", [354]);
        socket.write([
          `From: ${from}`,
          `To: ${to}`,
          `Subject: ${subject}`,
          "MIME-Version: 1.0",
          "Content-Type: text/html; charset=utf-8",
          "",
          html || escapeHtml(text),
          ".",
          "",
        ].join("\r\n"));
        await command("", [250]);
        await command("QUIT", [221]);
        resolve(true);
      } catch (error) {
        reject(error);
      }
    });
  });
};

const queueEmail = async ({ to, subject, lines }) => {
  const message = {
    to,
    subject,
    text: lines.join("\n\n"),
    html: emailHtml({ title: subject, lines }),
    createdAt: new Date().toISOString(),
  };

  try {
    const sent = await smtpSend(message);
    message.status = sent ? "sent" : "queued-local";
  } catch (error) {
    message.status = "failed-local";
    message.error = error.message;
  }

  fs.appendFileSync(OUTBOX_FILE, `${JSON.stringify(message)}\n`);
  return message;
};

const sendBookingEmails = async (booking, type = "confirmation") => {
  const when = `${booking.date} at ${booking.time}`;
  const title = type === "reminder" ? "HR meeting reminder" : "HR meeting confirmation";
  const lines = [
    `Meeting: ${when}`,
    `Name: ${booking.name}`,
    `Email: ${booking.email}`,
    `Reason: ${booking.reason}`,
  ];

  await queueEmail({
    to: booking.email,
    subject: title,
    lines: type === "reminder" ? [`Reminder: your HR meeting starts in about 10 minutes.`, ...lines] : [`Your HR meeting has been booked.`, ...lines],
  });
  await queueEmail({
    to: HR_EMAIL,
    subject: title,
    lines: type === "reminder" ? [`Reminder: an HR meeting starts in about 10 minutes.`, ...lines] : [`A new HR meeting has been booked.`, ...lines],
  });
};

const checkReminders = async () => {
  const data = readData();
  const now = Date.now();
  let changed = false;

  for (const booking of data.bookings) {
    if (booking.status === "canceled" || data.sentReminders.includes(booking.id)) {
      continue;
    }

    const startsAt = new Date(`${booking.date}T${booking.time}:00`).getTime();
    const minutesUntil = (startsAt - now) / 60000;

    if (minutesUntil <= 10 && minutesUntil > 0) {
      await sendBookingEmails(booking, "reminder");
      data.sentReminders.push(booking.id);
      changed = true;
    }
  }

  if (changed) {
    writeData(data);
  }
};

const handleApi = async (req, res, url) => {
  const data = readData();

  if (req.method === "GET" && url.pathname === "/api/availability") {
    sendJson(res, 200, { availability: getAvailability(data) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/bookings") {
    const body = await readJsonBody(req);
    const booking = {
      id: crypto.randomUUID(),
      name: normalize(body.name),
      email: normalize(body.email).toLowerCase(),
      reason: normalize(body.reason),
      date: normalize(body.date),
      time: normalize(body.time),
      status: "booked",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (!booking.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(booking.email) || !booking.reason) {
      sendJson(res, 400, { error: "Name, email, and reason are required." });
      return;
    }

    const slotError = validateOpenSlot(data, booking.date, booking.time);
    if (slotError) {
      sendJson(res, 409, { error: slotError });
      return;
    }

    data.bookings.push(booking);
    writeData(data);
    await sendBookingEmails(booking, "confirmation");
    sendJson(res, 201, { booking });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/admin/login") {
    const body = await readJsonBody(req);
    const supplied = Buffer.from(String(body.password || ""));
    const expected = Buffer.from(ADMIN_PASSWORD);
    const matches = supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);

    if (!matches) {
      sendJson(res, 401, { error: "Incorrect admin password." });
      return;
    }

    const token = createSession();
    const secureCookie = process.env.NODE_ENV === "production" ? "; Secure" : "";
    sendJson(res, 200, { ok: true }, {
      "Set-Cookie": `hr_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secureCookie}`,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/admin/logout") {
    const session = getSession(req);
    if (session) {
      sessions.delete(session.token);
    }
    sendJson(res, 200, { ok: true }, {
      "Set-Cookie": "hr_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/session") {
    sendJson(res, 200, { authenticated: Boolean(getSession(req)) });
    return;
  }

  if (url.pathname.startsWith("/api/admin")) {
    if (!requireAdmin(req, res)) {
      return;
    }
  }

  if (req.method === "GET" && url.pathname === "/api/admin/dashboard") {
    sendJson(res, 200, {
      bookings: data.bookings.filter((booking) => booking.status !== "canceled").sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
      blockedDates: data.blockedDates,
      blockedSlots: data.blockedSlots,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/admin/blocks") {
    const body = await readJsonBody(req);
    const date = normalize(body.date);
    const time = normalize(body.time);

    if (!isValidDate(date)) {
      sendJson(res, 400, { error: "Choose a valid date." });
      return;
    }

    if (body.type === "date") {
      if (!data.blockedDates.includes(date)) {
        data.blockedDates.push(date);
      }
    } else if (body.type === "slot" && isValidTime(time)) {
      if (!data.blockedSlots.some((slot) => slot.date === date && slot.time === time)) {
        data.blockedSlots.push({ date, time });
      }
    } else {
      sendJson(res, 400, { error: "Choose a valid blocked time slot." });
      return;
    }

    writeData(data);
    sendJson(res, 201, { ok: true });
    return;
  }

  if (req.method === "DELETE" && url.pathname === "/api/admin/blocks") {
    const body = await readJsonBody(req);
    const date = normalize(body.date);
    const time = normalize(body.time);

    if (body.type === "date") {
      data.blockedDates = data.blockedDates.filter((item) => item !== date);
    } else if (body.type === "slot") {
      data.blockedSlots = data.blockedSlots.filter((slot) => slot.date !== date || slot.time !== time);
    }

    writeData(data);
    sendJson(res, 200, { ok: true });
    return;
  }

  const bookingMatch = url.pathname.match(/^\/api\/admin\/bookings\/([^/]+)$/);
  if (bookingMatch && req.method === "PATCH") {
    const booking = data.bookings.find((item) => item.id === bookingMatch[1] && item.status !== "canceled");

    if (!booking) {
      sendJson(res, 404, { error: "Booking not found." });
      return;
    }

    const body = await readJsonBody(req);
    const date = normalize(body.date);
    const time = normalize(body.time);
    const reason = normalize(body.reason);
    const slotError = validateOpenSlot(data, date, time, booking.id);

    if (slotError) {
      sendJson(res, 409, { error: slotError });
      return;
    }

    booking.date = date;
    booking.time = time;
    booking.reason = reason || booking.reason;
    booking.updatedAt = new Date().toISOString();
    data.sentReminders = data.sentReminders.filter((id) => id !== booking.id);
    writeData(data);
    await sendBookingEmails(booking, "confirmation");
    sendJson(res, 200, { booking });
    return;
  }

  if (bookingMatch && req.method === "DELETE") {
    const booking = data.bookings.find((item) => item.id === bookingMatch[1] && item.status !== "canceled");

    if (!booking) {
      sendJson(res, 404, { error: "Booking not found." });
      return;
    }

    booking.status = "canceled";
    booking.updatedAt = new Date().toISOString();
    writeData(data);
    await queueEmail({
      to: booking.email,
      subject: "HR meeting canceled",
      lines: [`Your HR meeting on ${booking.date} at ${booking.time} has been canceled by HR.`],
    });
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { error: "Not found." });
};

const serveStatic = (req, res, url) => {
  if (url.pathname === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }

  const publicFile = PUBLIC_FILES.get(url.pathname);

  if (!publicFile) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return;
  }

  const filePath = path.join(__dirname, publicFile);
  const ext = path.extname(filePath);
  const contentType = ext === ".css" ? "text/css" : ext === ".js" ? "application/javascript" : "text/html";
  res.writeHead(200, {
    "Content-Type": `${contentType}; charset=utf-8`,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
  });
  fs.createReadStream(filePath).pipe(res);
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }

    serveStatic(req, res, url);
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Server error." });
  }
});

ensureData();
setInterval(() => {
  checkReminders().catch((error) => console.error("Reminder check failed:", error));
}, 60_000);
checkReminders().catch((error) => console.error("Reminder check failed:", error));

server.listen(PORT, HOST, () => {
  console.log(`HR Meeting Scheduler running at http://${HOST}:${PORT}`);
  console.log("Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM to send real email.");
});
