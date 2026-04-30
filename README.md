# HR Meeting Scheduler

A secure HR meeting booking app for employees and staff.

## Features

- Public booking form for name, email, and meeting reason
- Calendar view that only shows open HR time slots
- Double-booking prevention
- Admin login protected by the password `Imagineyou`
- Admin dashboard for viewing, editing, and canceling bookings
- HR controls for blocking full dates or specific time slots
- Confirmation emails for HR and the requester
- 10-minute reminder emails for HR and the requester
- Local JSON persistence in `data/schedule.json`

## Run Locally

```powershell
node server.js
```

Then open:

```text
http://localhost:4173
```

## Admin Access

Open the Admin section and use:

```text
Imagineyou
```

For production, set a stronger value with:

```powershell
$env:ADMIN_PASSWORD="your-secure-password"
node server.js
```

## Email Setup

The app is wired to send confirmation and reminder emails to:

- `bobiallor@imlcs.org`
- the employee or staff member who booked the meeting

Set SMTP environment variables before starting the server:

```powershell
$env:SMTP_HOST="smtp.example.com"
$env:SMTP_PORT="465"
$env:SMTP_SECURE="true"
$env:SMTP_USER="smtp-user"
$env:SMTP_PASS="smtp-password"
$env:SMTP_FROM="bobiallor@imlcs.org"
node server.js
```

If SMTP is not configured, email messages are written to `data/email-outbox.jsonl` so the workflow can still be tested locally.

## Make It Shareable

The `file:///.../index.html` link only works on your computer. To share this with employees, deploy the full Node app to a host and share the HTTPS URL the host gives you.

Fastest hosted path:

1. Create a Render account at `render.com`.
2. Upload this project to a GitHub repository.
3. In Render, create a new Blueprint or Web Service from the repo.
4. Use the included `render.yaml`.
5. Set these secret environment variables in Render:
   - `ADMIN_PASSWORD`
   - `SMTP_HOST`
   - `SMTP_PORT`
   - `SMTP_SECURE`
   - `SMTP_USER`
   - `SMTP_PASS`
   - `SMTP_FROM`
6. Deploy, then share the Render HTTPS URL.

The included Render config mounts persistent storage at `/var/data` so bookings and blocked slots survive restarts.

## Production Notes

- Run behind HTTPS so the admin session cookie is protected in transit.
- Keep SMTP credentials and admin password in environment variables.
- Back up `data/schedule.json` or replace JSON persistence with a database for multi-admin production use.
