const state = {
  availability: [],
  selectedDate: "",
  selectedTime: "",
  monthCursor: new Date(),
  admin: null,
};

const defaultSlots = [
  "09:00",
  "10:00",
  "11:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
];

const els = {
  calendar: document.querySelector("[data-calendar]"),
  monthLabel: document.querySelector("[data-month-label]"),
  prevMonth: document.querySelector("[data-prev-month]"),
  nextMonth: document.querySelector("[data-next-month]"),
  slotList: document.querySelector("[data-slot-list]"),
  selectedDateLabel: document.querySelector("[data-selected-date-label]"),
  selectedDateInput: document.querySelector("[data-selected-date]"),
  selectedTimeInput: document.querySelector("[data-selected-time]"),
  bookingForm: document.querySelector("[data-booking-form]"),
  bookingMessage: document.querySelector("[data-booking-message]"),
  confirmation: document.querySelector("[data-confirmation]"),
  confirmationCopy: document.querySelector("[data-confirmation-copy]"),
  openSlotCount: document.querySelector("[data-open-slot-count]"),
  adminLogin: document.querySelector("[data-admin-login]"),
  adminLoginMessage: document.querySelector("[data-admin-login-message]"),
  adminDashboard: document.querySelector("[data-admin-dashboard]"),
  adminLogout: document.querySelector("[data-admin-logout]"),
  adminBookings: document.querySelector("[data-admin-bookings]"),
  bookingRowTemplate: document.querySelector("[data-booking-row-template]"),
  blockDateForm: document.querySelector("[data-block-date-form]"),
  blockSlotForm: document.querySelector("[data-block-slot-form]"),
  blockTimeSelect: document.querySelector("[data-block-time-select]"),
  blockList: document.querySelector("[data-block-list]"),
  adminMessage: document.querySelector("[data-admin-message]"),
};

const api = async (path, options = {}) => {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "same-origin",
    ...options,
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || "Something went wrong.");
  }

  return payload;
};

const toIsoDate = (date) => {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
};

const formatDate = (dateString) => {
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
};

const formatTime = (time) => {
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

const getAvailabilityForDate = (date) => {
  return state.availability.find((item) => item.date === date);
};

const setMessage = (element, message, type = "") => {
  element.textContent = message;
  element.classList.toggle("is-error", type === "error");
  element.classList.toggle("is-success", type === "success");
};

const renderCalendar = () => {
  const year = state.monthCursor.getFullYear();
  const month = state.monthCursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const availableMap = new Map(state.availability.map((item) => [item.date, item.slots]));

  els.monthLabel.textContent = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(firstDay);
  els.calendar.innerHTML = "";

  for (let index = 0; index < firstDay.getDay(); index += 1) {
    const empty = document.createElement("button");
    empty.className = "day is-empty";
    empty.type = "button";
    empty.disabled = true;
    els.calendar.append(empty);
  }

  for (let day = 1; day <= lastDay.getDate(); day += 1) {
    const date = new Date(year, month, day);
    const dateString = toIsoDate(date);
    const slots = availableMap.get(dateString) || [];
    const button = document.createElement("button");
    button.className = "day";
    button.type = "button";
    button.disabled = slots.length === 0;
    button.classList.toggle("is-selected", state.selectedDate === dateString);
    button.innerHTML = `<span>${day}</span><small>${slots.length ? `${slots.length} open` : "Closed"}</small>`;
    button.addEventListener("click", () => {
      state.selectedDate = dateString;
      state.selectedTime = "";
      renderCalendar();
      renderSlots();
    });
    els.calendar.append(button);
  }
};

const renderSlots = () => {
  const day = getAvailabilityForDate(state.selectedDate);
  els.selectedDateInput.value = state.selectedDate;
  els.selectedTimeInput.value = state.selectedTime;
  els.selectedDateLabel.textContent = state.selectedDate
    ? formatDate(state.selectedDate)
    : "No date selected";
  els.slotList.innerHTML = "";

  if (!state.selectedDate) {
    els.slotList.innerHTML = `<p class="empty-state">Select a date with availability to see open times.</p>`;
    setMessage(els.bookingMessage, "Please select a date and time to continue.");
    return;
  }

  if (!day || day.slots.length === 0) {
    els.slotList.innerHTML = `<p class="empty-state">No open time slots for this date.</p>`;
    setMessage(els.bookingMessage, "Please select another date.", "error");
    return;
  }

  day.slots.forEach((slot) => {
    const button = document.createElement("button");
    button.className = "slot-button";
    button.type = "button";
    button.textContent = formatTime(slot);
    button.classList.toggle("is-selected", state.selectedTime === slot);
    button.addEventListener("click", () => {
      state.selectedTime = slot;
      els.selectedTimeInput.value = slot;
      renderSlots();
      setMessage(els.bookingMessage, `Selected ${formatDate(state.selectedDate)} at ${formatTime(slot)}.`, "success");
    });
    els.slotList.append(button);
  });
};

const refreshAvailability = async () => {
  state.availability = (await api("/api/availability")).availability;
  const openCount = state.availability.reduce((sum, item) => sum + item.slots.length, 0);
  els.openSlotCount.textContent = `${openCount} open slots`;

  if (state.selectedDate && !getAvailabilityForDate(state.selectedDate)?.slots.includes(state.selectedTime)) {
    state.selectedTime = "";
  }

  renderCalendar();
  renderSlots();
};

const renderBlockTimeOptions = () => {
  els.blockTimeSelect.innerHTML = defaultSlots
    .map((slot) => `<option value="${slot}">${formatTime(slot)}</option>`)
    .join("");
};

const renderAdmin = () => {
  if (!state.admin) {
    return;
  }

  els.adminBookings.innerHTML = "";

  if (state.admin.bookings.length === 0) {
    els.adminBookings.innerHTML = `<tr><td colspan="6">No bookings yet.</td></tr>`;
  }

  state.admin.bookings.forEach((booking) => {
    const row = els.bookingRowTemplate.content.firstElementChild.cloneNode(true);
    row.querySelector("[data-cell-name]").textContent = booking.name;
    row.querySelector("[data-cell-email]").textContent = booking.email;
    row.querySelector("[data-edit-date]").value = booking.date;
    row.querySelector("[data-edit-time]").innerHTML = defaultSlots
      .map((slot) => `<option value="${slot}" ${slot === booking.time ? "selected" : ""}>${formatTime(slot)}</option>`)
      .join("");
    row.querySelector("[data-edit-reason]").value = booking.reason;
    row.querySelector("[data-save-booking]").addEventListener("click", async () => {
      try {
        const updated = {
          date: row.querySelector("[data-edit-date]").value,
          time: row.querySelector("[data-edit-time]").value,
          reason: row.querySelector("[data-edit-reason]").value.trim(),
        };
        await api(`/api/admin/bookings/${booking.id}`, {
          method: "PATCH",
          body: JSON.stringify(updated),
        });
        setMessage(els.adminMessage, "Booking updated.", "success");
        await refreshAdmin();
        await refreshAvailability();
      } catch (error) {
        setMessage(els.adminMessage, error.message, "error");
      }
    });
    row.querySelector("[data-cancel-booking]").addEventListener("click", async () => {
      if (!confirm("Cancel this booking?")) {
        return;
      }
      try {
        await api(`/api/admin/bookings/${booking.id}`, { method: "DELETE" });
        setMessage(els.adminMessage, "Booking canceled.", "success");
        await refreshAdmin();
        await refreshAvailability();
      } catch (error) {
        setMessage(els.adminMessage, error.message, "error");
      }
    });
    els.adminBookings.append(row);
  });

  const blocks = [
    ...state.admin.blockedDates.map((date) => ({ type: "date", label: `${formatDate(date)} - full day`, date })),
    ...state.admin.blockedSlots.map((block) => ({
      type: "slot",
      label: `${formatDate(block.date)} at ${formatTime(block.time)}`,
      date: block.date,
      time: block.time,
    })),
  ].sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`));

  els.blockList.innerHTML = "";

  if (blocks.length === 0) {
    els.blockList.innerHTML = `<li>No blocked dates or time slots.</li>`;
  }

  blocks.forEach((block) => {
    const item = document.createElement("li");
    const remove = document.createElement("button");
    remove.className = "button small secondary";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", async () => {
      try {
        await api("/api/admin/blocks", {
          method: "DELETE",
          body: JSON.stringify(block),
        });
        setMessage(els.adminMessage, "Block removed.", "success");
        await refreshAdmin();
        await refreshAvailability();
      } catch (error) {
        setMessage(els.adminMessage, error.message, "error");
      }
    });
    item.append(block.label, remove);
    els.blockList.append(item);
  });
};

const refreshAdmin = async () => {
  state.admin = await api("/api/admin/dashboard");
  els.adminDashboard.hidden = false;
  els.adminLogin.hidden = true;
  renderAdmin();
};

els.prevMonth.addEventListener("click", () => {
  state.monthCursor = new Date(state.monthCursor.getFullYear(), state.monthCursor.getMonth() - 1, 1);
  renderCalendar();
});

els.nextMonth.addEventListener("click", () => {
  state.monthCursor = new Date(state.monthCursor.getFullYear(), state.monthCursor.getMonth() + 1, 1);
  renderCalendar();
});

els.bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(els.bookingForm);
  const payload = Object.fromEntries(formData.entries());

  if (!payload.date || !payload.time) {
    setMessage(els.bookingMessage, "Select an available date and time first.", "error");
    return;
  }

  try {
    const result = await api("/api/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    els.confirmation.hidden = false;
    els.confirmationCopy.textContent = `${payload.name}, your HR meeting is set for ${formatDate(payload.date)} at ${formatTime(payload.time)}. Confirmation emails are queued for you and HR.`;
    els.bookingForm.reset();
    state.selectedDate = result.booking.date;
    state.selectedTime = "";
    await refreshAvailability();
    if (state.admin) {
      await refreshAdmin();
    }
    els.confirmation.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    setMessage(els.bookingMessage, error.message, "error");
    await refreshAvailability();
  }
});

els.adminLogin.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = new FormData(els.adminLogin).get("password");

  try {
    await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    });
    els.adminLogin.reset();
    setMessage(els.adminLoginMessage, "Admin dashboard unlocked.", "success");
    await refreshAdmin();
  } catch (error) {
    setMessage(els.adminLoginMessage, error.message, "error");
  }
});

els.adminLogout.addEventListener("click", async () => {
  await api("/api/admin/logout", { method: "POST" });
  state.admin = null;
  els.adminDashboard.hidden = true;
  els.adminLogin.hidden = false;
  setMessage(els.adminLoginMessage, "Dashboard locked.");
});

els.blockDateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const date = new FormData(els.blockDateForm).get("date");

  try {
    await api("/api/admin/blocks", {
      method: "POST",
      body: JSON.stringify({ type: "date", date }),
    });
    els.blockDateForm.reset();
    setMessage(els.adminMessage, "Blocked date added.", "success");
    await refreshAdmin();
    await refreshAvailability();
  } catch (error) {
    setMessage(els.adminMessage, error.message, "error");
  }
});

els.blockSlotForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(els.blockSlotForm);

  try {
    await api("/api/admin/blocks", {
      method: "POST",
      body: JSON.stringify({
        type: "slot",
        date: formData.get("date"),
        time: formData.get("time"),
      }),
    });
    els.blockSlotForm.reset();
    setMessage(els.adminMessage, "Blocked time slot added.", "success");
    await refreshAdmin();
    await refreshAvailability();
  } catch (error) {
    setMessage(els.adminMessage, error.message, "error");
  }
});

renderBlockTimeOptions();
refreshAvailability();
api("/api/admin/session")
  .then((session) => {
    if (session.authenticated) {
      return refreshAdmin();
    }
    els.adminDashboard.hidden = true;
    els.adminLogin.hidden = false;
    return null;
  })
  .catch(() => {
    els.adminDashboard.hidden = true;
    els.adminLogin.hidden = false;
  });
