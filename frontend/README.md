# LabOps dashboard

Plain HTML, CSS and JavaScript. No npm, no build step.

## Open it

The backend serves the dashboard itself. With the backend running:

```
http://127.0.0.1:8000/dashboard/
```

Open it **on the same computer as the backend** when using development sign-in
(development sign-in is accepted only from this computer). Enter a staff ID such as
`DEV-FACULTY` and press **Connect and verify**. The backend address is filled in
automatically.

Alternative (separate static server, needs CORS):

```powershell
cd frontend
py -m http.server 5500
```

then set `CORS_ALLOWED_ORIGINS=http://localhost:5500` in `.env`, restart the
backend, and open `http://localhost:5500`.

## Sections

| Section | What staff can do |
|---|---|
| Overview | Totals, available/borrowed/overdue, maintenance alerts, scanners online, recent scans (auto-refresh 15 s) |
| Live scanning | Every scan from every scanner, accepted/rejected with reason, one-click Issue / Return / Register tag (auto-refresh 2 s) |
| Equipment | Register, edit, view details, search and filter; quantity items: stock and stock adjustments; off-site policy |
| NFC assets | Register tags ("Use last scanned tag" fills the UID), edit, filter by availability/condition/equipment |
| Students | Register/find students, search, borrowing history |
| Borrowing | Issue NFC-tracked or quantity items with due date; active loans, overdue filter, history |
| Returns | Return with condition and notes; damaged/not-working items go to maintenance automatically |
| Maintenance | Report, assign, start, submit, verify (second person), cancel, notes, history |
| Inventory audits | Create, record verifications (manually or automatically from scanners), discrepancies, finalize/cancel |
| Reports | Inventory, borrowing, maintenance, missing items, scan history; CSV export |
| Scanners | Register ESP32 scanners (secret shown once), edit, replace secret, revoke; online and authentication status |

Destructive actions (revoke, replace secret, cancel request/audit, finalize audit)
ask for confirmation. Permissions are enforced by the backend; the dashboard hides
revoke/replace secret for lab assistants.

## Security

- Scanner secrets are shown once in a dialog and are not kept anywhere in the
  browser (not in variables after closing, not in localStorage/sessionStorage).
- Access tokens are kept in memory only. The development staff ID is kept in
  sessionStorage so a refresh does not sign you out; closing the tab clears it.
- The backend address is remembered in localStorage (not a secret).

## Files

- `index.html` – layout and dialogs
- `style.css` – original LabOps design plus v2 components
- `script.js` – all logic, in sections: helpers, API client, connection, UI blocks,
  pages, navigation
