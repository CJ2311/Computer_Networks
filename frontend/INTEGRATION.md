# Frontend ↔ API integration

Every control calls a documented endpoint (see `docs/backend/API.md` and `/docs`).

| Page | Endpoints |
|---|---|
| Connection | `GET /health/ready`, `GET /auth/me` |
| Overview | `GET /reports/inventory/overview`, `GET /scanners`, `GET /scans`, `GET /checkouts?status=BORROWED&overdue=true` |
| Live scanning | `GET /scans?after=<last id>` every 2 s, `GET /scanners` |
| Equipment | `GET/POST /equipment` (`search`, `category`, `tracking_type`), `PATCH /equipment/{id}`, `GET /equipment/{id}/stock`, `POST /equipment/{id}/stock/adjustments`, `GET /equipment/{id}/ledger`, `GET/POST /equipment/{id}/loan-policy`, `GET /reports/inventory/categories` |
| NFC assets | `GET/POST /assets`, `PATCH /assets/{id}` |
| Students | `GET /students?search=`, `POST /students/resolve`, `GET /checkouts?student_id=`, `GET /quantity-loans?student_id=` |
| Borrowing | `POST /students/resolve`, `POST /checkouts`, `POST /quantity-loans`, `GET /checkouts`, `GET /quantity-loans`, `GET /students?id=` |
| Returns | `POST /checkouts/{id}/return`, `POST /quantity-loans/{id}/return` |
| Maintenance | `GET/POST /maintenance`, `POST /maintenance/{id}/assign|start|submit|verify|cancel|notes`, `GET /maintenance/{id}/events`, `GET /staff` |
| Audits | `GET/POST /inventory-audits`, `GET /inventory-audits/{id}`, `POST .../scans`, `GET .../scans`, `GET .../report`, `POST .../finalize`, `POST .../cancel` |
| Reports | `GET /reports/inventory/*`, `GET /checkouts`, `GET /quantity-loans`, `GET /scans?before=` |
| Scanners | `GET/POST /scanners`, `PATCH /scanners/{id}`, `POST /scanners/{id}/revoke`, `POST /scanners/{id}/rotate-secret` |

Retry keys: quantity loans/returns, stock adjustments and audit scans send a new
UUID `idempotency_key`. Automatic audit recording reuses the scanner's `scan_id`
as the key, so a scan is never recorded twice. Versioned operations (maintenance,
audit finalize/cancel) send the current `expected_version`; audits re-read it just
before finalizing.
