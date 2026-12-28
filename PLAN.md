# Hotel CRM – Plan and Roadmap

Written for: the hotel owner/manager deciding what to build and in what order.

## 1. What a hotel CRM is for

A hotel CRM is one place where front desk, sales, housekeeping, and management see the same
guests, bookings, rates and staff. It answers five daily questions:

| Question | Where it's answered |
|---|---|
| What is our occupancy and revenue today? | Dashboard |
| What price is each room on our website and OTAs? | Rooms & Prices + Channels |
| Who is arriving / leaving / staying? | Reservations |
| Who are our repeat guests and what do they like? | Guests |
| Who is working, in what role, and what is left to do? | Employees + Tasks |

## 2. Modules and the role that uses each

| Module | Main users | Status in this build |
|---|---|---|
| Dashboard (occupancy, arrivals, departures, revenue) | Owner, manager | Done (basic) |
| Rooms & Prices (rate per room, rate history, room status) | Manager, revenue | Done |
| Channels (website / OTA push via webhook or manual log) | Manager | Done (manual + webhook) |
| Reservations (booking, double-booking check, check-in/out) | Front desk, sales | Done |
| Guests (profile, contact, notes) | Front desk, sales | Done (basic) |
| Employees (roles, contact, active/inactive) | Owner, HR, manager | Done (basic) |
| Tasks (housekeeping, maintenance, follow-ups) | Manager, housekeeping | Done (basic) |
| Login and per-role permissions | Everyone | **Not yet – next priority** |
| Payments, invoices, accounts | Accounts | Not yet |
| Shift rota, attendance, leave | HR, manager | Not yet |
| Reports (export to Excel/PDF) | Owner | Not yet |

## 3. How rate changes reach your hotel website

Your website and OTAs (Booking.com, Expedia, etc.) each have their own way to receive prices.
The CRM supports two routes today:

1. **Manual (default).** Staff change the rate in the CRM. The change is logged in Price History
   and the "Website" channel shows it, so staff copy it into the site's admin panel.
2. **Webhook.** Add a channel of type `webhook` with the URL of an endpoint you control. The CRM POSTs
   `{ roomNumber, roomType, oldRate, newRate, changedAt }` on every change. Your website or a
   channel manager then applies it.

For a fully automatic sync, the right long-term option is a **channel manager** (for example
SiteMinder, Cloudbeds, or Hotelogix), which already connects to the OTAs. The CRM then sends rates
to the channel manager. Ask your website developer which system your site runs on before
building a direct integration, because each one has a different API.

## 4. Suggested build order

**Phase 1 – now (working locally):** dashboard, rooms and rates, bookings, guests, staff, tasks,
channels. Use it for a week with the front desk to see what is missing.

**Phase 2 – make it safe to use on a network (1–2 weeks):**
- Login with a password per person, hashed (scrypt/bcrypt).
- Roles enforced on the server: `admin`, `manager`, `front_desk`, `housekeeping`, `sales`, `accounts`.
  For example, only `manager`/`admin` can change rates, and housekeeping can only update room status.
- Move data from `data.json` to a real database (SQLite or PostgreSQL) with daily backups.
- HTTPS if the CRM is reachable from outside the hotel.

**Phase 3 – operations:**
- Calendar / room-plan view (drag a booking to another room).
- Check-in and check-out flow with ID capture and folio (charges).
- Housekeeping board: staff see their own rooms on a phone.
- Shift rota, attendance and leave for employees.

**Phase 4 – money and growth:**
- Invoices, payments, taxes (GST), payroll export for accounts.
- Channel manager or OTA connection for automatic rate and availability sync.
- Guest messages (WhatsApp/SMS/email) for confirmation, pre-arrival and review requests.
- Reports: occupancy, ADR (average daily rate), RevPAR, source of booking, staff performance.

## 5. Security and data rules to set before going live

- Give every employee their own login. Never share one admin password.
- Log every rate change and who made it (Price History already records this).
- Deactivate staff who leave instead of deleting them, so history stays intact (already done).
- Store guest ID documents only if you need them, and protect them.
- Back up `data.json` (or the database) every day to another drive or cloud folder.

## 6. How to run it today

```
cd "c:\Users\ui\hotel crm"
node server.js
```

Then open http://127.0.0.1:3000 in a browser. The server listens only on this computer by default.
To allow other devices in the hotel to use it, set `HOST=0.0.0.0` only after Phase 2 (login) is in place.

Data is stored in `data.json` next to `server.js`. A fresh `data.json` is created automatically with
sample rooms (101, 102, 201, 202, 301) and one admin employee. Edit or delete the sample data from the
dashboard. Delete `data.json` to reset everything.

## 7. Decisions needed from you

1. Which website builder or channel manager does your hotel website use? (Decides how automatic rate push will work.)
2. How many staff will use it at the same time, and from which devices?
3. Do you need the CRM to run on a single computer in the hotel, or on the internet (cloud)?
4. Which OTAs do you list on today?
