# CN Inventory — Faculty Frontend

React + TypeScript + Vite frontend prototype for the Computer Networks Inventory Management System.

## Scope

Single Faculty Portal with:
- Dashboard
- Equipment Inventory
- Equipment Registration
- Borrowing & Returns
- Maintenance Management
- RFID Scanner Monitoring

## Setup

Requirements: Node.js (LTS) and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

On Windows PowerShell, copy the environment file with:

```powershell
Copy-Item .env.example .env
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

## Build

```bash
npm run build
npm run preview
```

## Important integration notes

- Current screens use illustrative mock data in `src/data/mockData.ts`.
- Form validation and sample filtering are frontend-only; records are not persisted.
- Issue/return actions are placeholders until the exact FastAPI endpoints and request schemas are confirmed.
- RFID monitoring requires a backend scanner-events endpoint and a defined polling or WebSocket contract.
- Do not assume endpoint names or authentication behavior. Confirm them in the backend OpenAPI documentation.
- Never put secrets in `VITE_*` environment variables; Vite exposes them to browser code.
- Backend authorization must enforce every protected operation. Frontend visibility is not a security boundary.

## API base URL

`.env.example` includes a local development URL:

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8000
```

This is only an example. The current prototype does not yet call the API.
