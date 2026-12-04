/*
 * LabOps dashboard — plain JavaScript, no build step.
 *
 * Every button calls a real backend endpoint. Permissions are always enforced
 * by the backend; the dashboard only hides actions a user clearly cannot use.
 *
 * Security notes
 *  - Scanner device secrets are shown once in a dialog and never stored
 *    (not in variables after the dialog closes, not in localStorage).
 *  - Access tokens are kept in memory only. The development staff ID is kept
 *    in sessionStorage so a page refresh does not log you out.
 *
 * Sections: 1 helpers · 2 API · 3 connection · 4 UI blocks · 5 pages · 6 navigation
 */

// =====================================================================
// 1. State and small helpers
// =====================================================================
const $ = (id) => document.getElementById(id);
const state = {
  page: "dashboard", params: {}, base: "", authMode: "dev", credential: "", user: null,
  connected: false, timer: null, pageToken: 0, loading: 0,
};
const pageMeta = {
  dashboard: ["Overview", "LABORATORY OPERATIONS", "Live inventory status, alerts and scanner connectivity."],
  live: ["Live scanning", "NFC SCANNERS", "Scans from every connected ESP32 scanner appear here automatically."],
  equipment: ["Equipment", "ASSET CATALOG", "Register, edit and look up equipment types."],
  assets: ["NFC assets", "ASSET IDENTIFICATION", "Physical items with NFC stickers, linked to equipment."],
  students: ["Students", "BORROWER RECORDS", "Register students and view their borrowing history."],
  borrowings: ["Borrowing", "CUSTODY MANAGEMENT", "Issue equipment to students and track active loans."],
  returns: ["Returns", "CUSTODY MANAGEMENT", "Receive returned equipment and record its condition."],
  maintenance: ["Maintenance", "SERVICE & REPAIR", "Report problems and track repairs until equipment is released."],
  audits: ["Inventory audits", "RECONCILIATION", "Physically verify equipment and review discrepancies."],
  reports: ["Reports", "INVENTORY INTELLIGENCE", "Inventory, borrowing, maintenance and scan reports with CSV export."],
  scanners: ["Scanners", "DEVICE MANAGEMENT", "Register ESP32 scanners and monitor their connection."],
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function dash(value) { return value === null || value === undefined || value === "" ? "—" : esc(value); }
function fmtDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return isNaN(d) ? esc(value) : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
function ago(value) {
  if (!value) return "never";
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  return fmtDate(value);
}
function label(value) { return String(value ?? "").replaceAll("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()); }
function badge(value, text) {
  const v = String(value || "unknown").toLowerCase();
  return `<span class="status ${esc(v)}">${esc(text ?? label(value || "Unknown"))}</span>`;
}
function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
function localInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function defaultDue(days = 7) { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(17, 0, 0, 0); return localInputValue(d); }
function isFaculty() { return state.user?.role === "FACULTY"; }
function showNotice(message, error = false) {
  const n = $("notice"); n.textContent = message; n.classList.toggle("error", error); n.classList.remove("hidden");
  clearTimeout(showNotice.t); if (!error) showNotice.t = setTimeout(() => n.classList.add("hidden"), 6000);
}
function clearNotice() { $("notice").classList.add("hidden"); }
function debounce(fn, ms = 350) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// =====================================================================
// 2. API client
// =====================================================================
class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }

function errorText(body, status) {
  const d = body && body.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d.length) {
    return d.map((e) => `${(e.loc || []).filter((x) => x !== "body").join(" › ")}: ${e.msg}`).join("; ");
  }
  if (status === 0) return "The backend could not be reached. Check that it is running.";
  return `Request failed (HTTP ${status})`;
}

async function api(path, { method = "GET", body, quiet = false } = {}) {
  const headers = { Accept: "application/json" };
  if (state.authMode === "dev") headers["X-Dev-User"] = state.credential;
  else headers.Authorization = `Bearer ${state.credential}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);   // request timeout
  if (!quiet) setLoading(+1);
  let response;
  try {
    response = await fetch(state.base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
  } catch (error) {
    throw new ApiError(error.name === "AbortError" ? "The backend did not respond in time." : errorText(null, 0), 0);
  } finally {
    clearTimeout(timeout); if (!quiet) setLoading(-1);
  }
  let data = null;
  try { data = await response.json(); } catch { /* empty body */ }
  if (!response.ok) throw new ApiError(errorText(data, response.status), response.status);
  return data;
}

function query(params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (Array.isArray(v)) v.forEach((x) => q.append(k, x));
    else if (v !== undefined && v !== null && v !== "") q.set(k, v);
  }
  const s = q.toString(); return s ? `?${s}` : "";
}

// Load every page of a list endpoint (arrays or {items, has_more}), capped.
async function fetchAll(path, params = {}, max = 1000) {
  const out = [];
  for (let offset = 0; offset < max; offset += 100) {
    const data = await api(path + query({ ...params, limit: 100, offset }));
    const items = Array.isArray(data) ? data : data.items;
    out.push(...items);
    const more = Array.isArray(data) ? items.length === 100 : data.has_more;
    if (!more) break;
  }
  return out;
}

async function studentNames(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  const map = {};
  for (let i = 0; i < unique.length; i += 100) {
    const rows = await api("/students" + query({ id: unique.slice(i, i + 100), limit: 100 }));
    rows.forEach((s) => { map[s.id] = s; });
  }
  return map;
}
function studentLabel(map, id) { const s = map[id]; return s ? `${esc(s.full_name)}<span class="subcell">${esc(s.college_id)}</span>` : `<small>${esc(id)}</small>`; }

function setLoading(delta) {
  state.loading = Math.max(0, state.loading + delta);
  $("loadingBar").classList.toggle("hidden", state.loading === 0);
}

// =====================================================================
// 3. Connection
// =====================================================================
function setConnected(connected) {
  state.connected = connected;
  $("modePill").textContent = connected ? "CONNECTED" : "OFFLINE";
  $("modePill").classList.toggle("live", connected);
  $("connectionPulse").classList.toggle("live", connected);
  $("connectionTitle").textContent = connected ? "Backend connected" : "Not connected";
  $("connectionText").textContent = connected ? `${state.user.full_name} · ${label(state.user.role)}` : "Connect to the backend";
  $("userBadge").textContent = connected ? (state.user.full_name || "?")[0].toUpperCase() : "?";
  $("userName").textContent = connected ? state.user.full_name : "";
}

async function connect(base, mode, credential, { silent = false } = {}) {
  state.base = base.replace(/\/$/, ""); state.authMode = mode; state.credential = credential;
  try {
    state.user = await api("/auth/me");
    setConnected(true);
    try { localStorage.setItem("labops.api", state.base); } catch { /* storage unavailable */ }
    try { if (mode === "dev") sessionStorage.setItem("labops.devUser", credential); else sessionStorage.removeItem("labops.devUser"); } catch { /* ignore */ }
    return true;
  } catch (error) {
    state.user = null; setConnected(false);
    if (!silent) throw error;
    return false;
  }
}

function openSettings() {
  $("apiUrl").value = state.base || defaultBase();
  $("authMode").value = state.authMode;
  $("apiCredential").value = state.authMode === "dev" ? state.credential : "";
  updateCredentialLabel();
  $("connectionMessage").textContent = "";
  $("settingsModal").classList.remove("hidden");
}
function updateCredentialLabel() {
  const dev = $("authMode").value === "dev";
  $("credentialLabel").textContent = dev ? "Staff ID" : "Access token";
  $("apiCredential").type = dev ? "text" : "password";
  $("apiCredential").placeholder = dev ? "DEV-FACULTY" : "Paste access token";
}
function defaultBase() {
  if (location.protocol.startsWith("http") && location.pathname.startsWith("/dashboard")) return location.origin;
  try { return localStorage.getItem("labops.api") || "http://127.0.0.1:8000"; } catch { return "http://127.0.0.1:8000"; }
}

// =====================================================================
// 4. Reusable UI blocks
// =====================================================================
/* field({label, name, type, required, value, options:[{value,label}], full, help, attrs}) */
function field(f) {
  const req = f.required === false ? "" : "required";
  const cls = `form-field${f.full ? " full" : ""}`;
  const help = f.help ? `<small class="help">${f.help}</small>` : "";
  if (f.type === "select") {
    const opts = (f.options || []).map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(f.value ?? "") ? "selected" : ""}>${esc(o.label)}</option>`).join("");
    const blank = f.placeholder === false ? "" : `<option value="">${esc(f.placeholder || "Select…")}</option>`;
    return `<label class="${cls}">${esc(f.label)}<select name="${f.name}" ${req} ${f.attrs || ""}>${blank}${opts}</select>${help}</label>`;
  }
  if (f.type === "textarea") {
    return `<label class="${cls}">${esc(f.label)}<textarea name="${f.name}" rows="${f.rows || 2}" ${req} ${f.attrs || ""}>${esc(f.value ?? "")}</textarea>${help}</label>`;
  }
  if (f.type === "checkbox") {
    return `<label class="form-check ${f.full ? "full" : ""}"><input type="checkbox" name="${f.name}" ${f.value ? "checked" : ""} ${f.attrs || ""}> ${esc(f.label)}${help}</label>`;
  }
  return `<label class="${cls}">${esc(f.label)}<input name="${f.name}" type="${f.type || "text"}" value="${esc(f.value ?? "")}" ${req} ${f.attrs || ""}>${help}</label>`;
}
function formCard(id, title, description, fields, button, extra = "") {
  return `<form class="card action-form" id="${id}" novalidate><div class="section-head"><h3>${title}</h3>${extra}</div>
    ${description ? `<p class="subcell">${description}</p>` : ""}<div class="form-grid">${fields}</div>
    <div class="form-actions"><button class="btn btn-primary" type="submit">${button}</button></div>
    <p class="form-result" aria-live="polite"></p></form>`;
}
function formData(form) {
  const data = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    data[el.name] = el.type === "checkbox" ? el.checked : (typeof el.value === "string" ? el.value.trim() : el.value);
  }
  return data;
}
/* Attach a submit handler with validation, loading state and messages.
   handler(data, form) may return a success message string. */
function bindForm(form, handler, { reset = true } = {}) {
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const result = form.querySelector(".form-result");
    const button = form.querySelector("button[type=submit]");
    result.classList.remove("error");
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const original = button.textContent;
    button.disabled = true; button.textContent = "Saving…"; result.textContent = "";
    try {
      const message = await handler(formData(form), form);
      result.textContent = typeof message === "string" ? message : "Saved.";
      if (reset) form.reset();
    } catch (error) {
      result.textContent = error.message; result.classList.add("error");
    } finally {
      button.disabled = false; button.textContent = original;
    }
  });
}
/* table({columns:[{label, render(row)}], rows, empty, csv:{name, columns:[[header, fn]]}, toolbar}) */
function table({ columns, rows, empty = "No records to display", csv, toolbar = "", foot = "" }) {
  const body = rows.length
    ? rows.map((r) => `<tr>${columns.map((c) => `<td>${c.render(r)}</td>`).join("")}</tr>`).join("")
    : `<tr><td colspan="${columns.length}"><div class="empty">${empty}</div></td></tr>`;
  const exportBtn = csv ? `<button class="btn btn-small" type="button" data-csv="${registerCsv(csv, rows)}">⬇ Export CSV</button>` : "";
  const bar = toolbar || exportBtn ? `<div class="table-toolbar">${toolbar}<span class="spacer"></span>${exportBtn}</div>` : "";
  return `<div class="card table-card">${bar}<div class="table-wrap"><table><thead><tr>${columns.map((c) => `<th>${c.label}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>
    <div class="table-foot"><span>${rows.length} record${rows.length === 1 ? "" : "s"}</span><span>${foot}</span></div></div>`;
}
const csvRegistry = [];
function registerCsv(csv, rows) { csvRegistry.push({ ...csv, rows }); return csvRegistry.length - 1; }
function downloadCsv(index) {
  const { name, columns, rows } = csvRegistry[index];
  const cell = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  const text = [columns.map((c) => cell(c[0])).join(","), ...rows.map((r) => columns.map((c) => cell(c[1](r))).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function openDialog(title, eyebrow, html) {
  $("dialogTitle").textContent = title; $("dialogEyebrow").textContent = eyebrow || "";
  $("dialogBody").innerHTML = html; $("dialog").classList.remove("hidden");
  return $("dialogBody");
}
function closeDialog() { $("dialog").classList.add("hidden"); $("dialogBody").innerHTML = ""; }

/* Confirmation before destructive operations. With reasonLabel, asks for text. */
function confirmAction({ title, message, confirm = "Confirm", danger = true, reasonLabel = "" }) {
  return new Promise((resolve) => {
    const body = openDialog(title, "PLEASE CONFIRM", `<p class="modal-copy">${message}</p>
      ${reasonLabel ? `<label class="form-field full">${esc(reasonLabel)}<textarea id="confirmReason" rows="2" required></textarea></label>` : ""}
      <div class="modal-actions"><button class="btn" id="confirmNo">Cancel</button><button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="confirmYes">${esc(confirm)}</button></div>`);
    body.querySelector("#confirmNo").onclick = () => { closeDialog(); resolve(null); };
    body.querySelector("#confirmYes").onclick = () => {
      const reason = reasonLabel ? body.querySelector("#confirmReason").value.trim() : true;
      if (reasonLabel && !reason) { body.querySelector("#confirmReason").reportValidity(); return; }
      closeDialog(); resolve(reason);
    };
  });
}

function kpi(title, value, sub, tone = "") {
  return `<div class="card kpi ${tone}"><div class="kpi-top"><span>${title}</span></div><div class="kpi-value">${value ?? 0}</div><div class="kpi-sub">${sub}</div></div>`;
}
function scannerState(s) {
  if (!s.enabled) return badge("revoked", "Revoked");
  if (s.online) return badge("online", "Online");
  if (!s.last_seen_at) return badge("never", "Never connected");
  return badge("offline", "Offline");
}
function authState(s) {
  if (!s.enabled) return badge("revoked", "Revoked");
  const errorIsRecent = s.last_error && (!s.last_seen_at || new Date(s.last_error_at) > new Date(s.last_seen_at));
  if (errorIsRecent) return badge("auth_error", s.last_error === "rate_limited" ? "Rate limited" : "Authentication failed");
  if (!s.last_seen_at) return badge("never", "Waiting for first login");
  return badge("authenticated", "Authenticated");
}
function scanResult(s) {
  return s.outcome === "ACCEPTED" ? badge("accepted", "Accepted") : badge("rejected", "Rejected");
}
const REASONS = { unknown_uid: "Tag not registered", ambiguous_uid: "Tag linked to more than one asset" };
function lastScanButton(target) { return `<button type="button" class="btn btn-small" data-last-scan="${target}">⌁ Use last scanned tag</button>`; }

/* Most recent scan from any scanner (for "use last scanned tag" helpers). */
async function lastScan(outcome) {
  const page = await api("/scans?limit=20");
  return page.items.find((s) => !outcome || s.outcome === outcome) || null;
}

function equipmentOptions(list, type) {
  return list.filter((e) => !type || e.tracking_type === type).map((e) => ({ value: e.id, label: `${e.name} (${e.category})` }));
}
function assetLabel(a, equipmentById) {
  const eq = equipmentById[a.equipment_id];
  return `${a.asset_code} · ${eq ? eq.name : "Equipment"}${a.nfc_tag_id ? " · " + a.nfc_tag_id : ""}`;
}
function byId(list) { return Object.fromEntries(list.map((x) => [x.id, x])); }

// =====================================================================
// 5. Pages
// =====================================================================
const content = () => $("pageContent");
function setRefreshNote(text) { $("refreshNote").textContent = text || ""; }
/* Repeating refresh for the current page only; skipped while the tab is hidden. */
function every(ms, fn) {
  clearInterval(state.timer);
  const token = state.pageToken;
  state.timer = setInterval(() => { if (!document.hidden && token === state.pageToken) fn().catch(() => {}); }, ms);
}

// ---------------------------------------------------------------- Overview
async function pageDashboard() {
  const load = async (quiet) => {
    const [o, scanners, scans, overdue] = await Promise.all([
      api("/reports/inventory/overview", { quiet }),
      api("/scanners", { quiet }).catch(() => ({ items: [] })),
      api("/scans?limit=6", { quiet }).catch(() => ({ items: [] })),
      api("/checkouts?status=BORROWED&overdue=true&limit=6", { quiet }),
    ]);
    const a = o.assets, al = o.alerts;
    const active = scanners.items.filter((s) => s.enabled);
    const online = active.filter((s) => s.online).length;
    const overdueCount = al.overdue_individual_checkouts + al.overdue_quantity_loans;
    const names = await studentNames(overdue.items.map((x) => x.student_id));
    content().innerHTML = `<div class="grid kpi-grid">
      ${kpi("Total equipment", o.total_catalog_items, `${o.individual_catalog_items} NFC-tracked · ${o.quantity_catalog_items} quantity`)}
      ${kpi("Registered NFC assets", a.total_physical_assets, "Physical items with tags")}
      ${kpi("Available assets", a.available, "Ready to issue", a.available ? "good" : "")}
      ${kpi("Borrowed assets", a.borrowed, `${al.active_quantity_loans} quantity loans active`)}
      ${kpi("Overdue items", overdueCount, "Past their due date", overdueCount ? "bad" : "")}
      ${kpi("Maintenance alerts", al.active_maintenance_requests, `${al.assets_on_maintenance_hold} on hold · ${al.open_missing_incidents} missing`, al.active_maintenance_requests ? "warn" : "")}
      ${kpi("Scanners online", `${online} / ${active.length}`, active.length ? "Active ESP32 scanners" : "No scanners registered", active.length && online < active.length ? "warn" : online ? "good" : "")}
      ${kpi("Under maintenance", a.maintenance, `${o.conditions.damaged} damaged · ${o.conditions.under_repair} under repair`)}
    </div>
    <div class="grid two-col">
      <div class="card section-card"><div class="section-head"><h3>Recent scans</h3><button class="text-link" data-go="live">Open live view →</button></div>
        ${scans.items.length ? `<div class="activity-list">${scans.items.map((s) => `<div class="activity"><div class="activity-mark ${s.outcome === "ACCEPTED" ? "ok" : "bad"}">${s.outcome === "ACCEPTED" ? "✓" : "!"}</div>
          <div><b>${s.equipment_name ? esc(s.equipment_name) + " · " + esc(s.asset_code) : esc(REASONS[s.reason] || "Rejected")}</b><small>${esc(s.uid)} · ${esc(s.scanner_name)}</small></div><time>${ago(s.received_at)}</time></div>`).join("")}</div>`
          : `<div class="empty">No scans yet. Scan an NFC sticker on a connected scanner.</div>`}
      </div>
      <div class="grid">
        <div class="card section-card"><div class="section-head"><h3>Scanner connectivity</h3><button class="text-link" data-go="scanners">Manage →</button></div>
          ${active.length ? active.map((s) => `<div class="scanner-row"><div><b>${esc(s.name)}</b><small>${dash(s.location)} · last contact ${ago(s.last_seen_at)}</small></div>${scannerState(s)}</div>`).join("")
            : `<div class="empty">No scanners registered yet.</div>`}
        </div>
        <div class="card section-card"><div class="section-head"><h3>Overdue items</h3><button class="text-link" data-go="borrowings">View loans →</button></div>
          ${overdue.items.length ? overdue.items.map((c) => `<div class="alert red"><div><b>${esc(c.asset_code || "Asset")} · ${esc(c.equipment_name || "")}</b><small>${names[c.student_id] ? esc(names[c.student_id].full_name) : "Student"} · due ${fmtDate(c.due_at)}</small></div></div>`).join("")
            : `<div class="empty">Nothing overdue.</div>`}
        </div>
      </div>
    </div>`;
    setRefreshNote(`Updated ${new Date().toLocaleTimeString()}`);
  };
  await load(false);
  every(15000, () => load(true));
}

// ------------------------------------------------------------ Live scanning
async function pageLive() {
  const live = { items: new Map(), maxId: null, scanner: state.params.scanner || "", scanners: [] };
  content().innerHTML = `<div class="live-top">
      <div class="card section-card latest" id="latestScan"><div class="empty">Waiting for scans…</div></div>
      <div class="card section-card"><div class="section-head"><h3>Scanners</h3><small id="liveClock"></small></div><div id="liveScanners"></div></div>
    </div>
    <div class="card table-card"><div class="table-toolbar"><label class="inline-field">Scanner <select id="liveFilter"><option value="">All scanners</option></select></label>
      <span class="spacer"></span><span class="live-dot"></span><small>Auto-refresh every 2 seconds</small></div>
      <div class="table-wrap"><table><thead><tr><th>Time</th><th>Scanner</th><th>NFC UID</th><th>Equipment</th><th>Asset code</th><th>Result</th><th>Reason</th><th></th></tr></thead><tbody id="liveRows"></tbody></table></div></div>`;

  const actionFor = (s) => {
    if (s.outcome === "REJECTED" && s.reason === "unknown_uid") return `<button class="btn btn-small" data-go="assets" data-go-uid="${esc(s.uid)}">Register tag</button>`;
    if (s.outcome !== "ACCEPTED") return "";
    if (s.availability_status === "AVAILABLE") return `<button class="btn btn-small" data-go="borrowings" data-go-asset="${esc(s.asset_id)}">Issue</button>`;
    if (s.availability_status === "BORROWED") return `<button class="btn btn-small" data-go="returns" data-go-asset="${esc(s.asset_id)}">Return</button>`;
    return badge(s.availability_status);
  };
  const renderRows = () => {
    const rows = [...live.items.values()].sort((a, b) => b.id - a.id).slice(0, 200);
    $("liveRows").innerHTML = rows.length ? rows.map((s) => `<tr class="${s.fresh ? "fresh" : ""}"><td>${fmtDate(s.received_at)}<span class="subcell">${ago(s.received_at)}</span></td>
      <td>${esc(s.scanner_name)}</td><td><code>${esc(s.uid)}</code></td><td>${dash(s.equipment_name)}</td><td>${dash(s.asset_code)}</td>
      <td>${scanResult(s)}</td><td>${s.reason ? esc(REASONS[s.reason] || s.reason) : "—"}</td><td>${actionFor(s)}</td></tr>`).join("")
      : `<tr><td colspan="8"><div class="empty">No scans yet. Hold an NFC sticker to a connected scanner.</div></td></tr>`;
    rows.forEach((r) => { r.fresh = false; });
    const latest = rows[0];
    $("latestScan").innerHTML = latest ? `<p class="eyebrow">MOST RECENT SCAN · ${esc(ago(latest.received_at)).toUpperCase()}</p>
      <div class="latest-main"><div><h2>${latest.equipment_name ? esc(latest.equipment_name) : esc(REASONS[latest.reason] || "Rejected scan")}</h2>
      <p>${latest.asset_code ? `Asset <b>${esc(latest.asset_code)}</b> · ` : ""}UID <code>${esc(latest.uid)}</code> · ${esc(latest.scanner_name)}</p>
      <p class="subcell">${fmtDate(latest.received_at)}${latest.availability_status ? " · currently " + esc(label(latest.availability_status)) : ""}</p></div>
      <div class="latest-side">${scanResult(latest)}${actionFor(latest)}</div></div>` : `<div class="empty">Waiting for scans…</div>`;
  };
  const renderScanners = () => {
    const list = live.scanners.filter((s) => s.enabled);
    $("liveScanners").innerHTML = list.length ? list.map((s) => `<div class="scanner-row"><div><b>${esc(s.name)}</b><small><code>${esc(s.id.slice(0, 8))}</code> · last scan ${ago(s.last_scan_at)}</small></div>${scannerState(s)}</div>`).join("")
      : `<div class="empty">No active scanners. Register one on the Scanners page.</div>`;
    const sel = $("liveFilter"), current = live.scanner;
    sel.innerHTML = `<option value="">All scanners</option>` + live.scanners.map((s) => `<option value="${esc(s.id)}" ${s.id === current ? "selected" : ""}>${esc(s.name)}</option>`).join("");
    $("liveClock").textContent = `checked ${new Date().toLocaleTimeString()}`;
  };
  const add = (items, fresh) => {
    for (const s of items) { if (!live.items.has(s.id)) { s.fresh = fresh; live.items.set(s.id, s); } live.maxId = Math.max(live.maxId ?? 0, s.id); }
  };
  const initial = async () => {
    live.items.clear(); live.maxId = null;
    const [page, scanners] = await Promise.all([api("/scans" + query({ limit: 50, scanner_id: live.scanner })), api("/scanners")]);
    live.scanners = scanners.items; add(page.items, false);
    if (live.maxId === null) live.maxId = 0;
    renderRows(); renderScanners();
  };
  let tick = 0, busy = false;
  const poll = async () => {
    if (busy) return; busy = true;
    try {
      const page = await api("/scans" + query({ after: live.maxId, limit: 100, scanner_id: live.scanner }), { quiet: true });
      if (page.items.length) { add(page.items, true); renderRows(); }
      if (++tick % 5 === 0 || page.items.length) { live.scanners = (await api("/scanners", { quiet: true })).items; renderScanners(); renderRows(); }
      setRefreshNote(`Live · ${new Date().toLocaleTimeString()}`);
    } catch (error) {
      setRefreshNote(`Connection problem: ${error.message}`);
    } finally { busy = false; }
  };
  $("liveFilter").onchange = async (e) => { live.scanner = e.target.value; await initial(); };
  await initial();
  every(2000, poll);
}

// ---------------------------------------------------------------- Equipment
async function pageEquipment() {
  const filters = { search: "", category: "", tracking_type: "" };
  const categories = (await api("/reports/inventory/categories")).categories.map((c) => c.category);
  content().innerHTML = `<div class="page-actions"><button class="btn btn-primary" id="newEquipment">＋ Register equipment</button></div>
    <div class="card filter-bar">
      <input class="search" id="eqSearch" placeholder="Search name, manufacturer or model…">
      <select id="eqCategory"><option value="">All categories</option>${categories.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
      <select id="eqTracking"><option value="">All tracking types</option><option value="INDIVIDUAL">NFC-tracked items</option><option value="QUANTITY">Quantity (bulk) items</option></select>
    </div><div id="eqTable"></div>`;
  const load = async () => {
    const rows = await fetchAll("/equipment", filters, 500);
    $("eqTable").innerHTML = table({
      rows, empty: "No equipment matches these filters.",
      columns: [
        { label: "Equipment", render: (e) => `<strong>${esc(e.name)}</strong><span class="subcell">${dash(e.description).slice(0, 80)}</span>` },
        { label: "Category", render: (e) => esc(e.category) },
        { label: "Tracking", render: (e) => e.tracking_type === "INDIVIDUAL" ? badge("individual", "NFC-tracked") : badge("quantity", "Quantity") },
        { label: "Make / model", render: (e) => `${dash(e.manufacturer)}<span class="subcell">${dash(e.model_number)}</span>` },
        { label: "Default location", render: (e) => esc(e.default_location) },
        { label: "", render: (e) => `<button class="btn btn-small" data-eq-view="${e.id}">View</button> <button class="btn btn-small" data-eq-edit="${e.id}">Edit</button>` },
      ],
      csv: { name: "equipment", columns: [["Name", (e) => e.name], ["Category", (e) => e.category], ["Tracking", (e) => e.tracking_type], ["Manufacturer", (e) => e.manufacturer], ["Model", (e) => e.model_number], ["Location", (e) => e.default_location], ["Price", (e) => e.purchase_price], ["ID", (e) => e.id]] },
    });
    $("eqTable").querySelectorAll("[data-eq-view]").forEach((b) => { b.onclick = () => equipmentDetails(rows.find((e) => e.id === b.dataset.eqView)); });
    $("eqTable").querySelectorAll("[data-eq-edit]").forEach((b) => { b.onclick = () => equipmentForm(rows.find((e) => e.id === b.dataset.eqEdit), load); });
  };
  $("eqSearch").oninput = debounce((e) => { filters.search = e.target.value.trim(); load().catch((err) => showNotice(err.message, true)); });
  $("eqCategory").onchange = (e) => { filters.category = e.target.value; load().catch((err) => showNotice(err.message, true)); };
  $("eqTracking").onchange = (e) => { filters.tracking_type = e.target.value; load().catch((err) => showNotice(err.message, true)); };
  $("newEquipment").onclick = () => equipmentForm(null, load);
  await load();
}

function equipmentForm(eq, reload) {
  const editing = Boolean(eq);
  const body = openDialog(editing ? `Edit ${eq.name}` : "Register equipment", "EQUIPMENT", `<form id="eqForm" novalidate><div class="form-grid">
    ${field({ label: "Equipment name", name: "name", value: eq?.name, attrs: 'maxlength="150"' })}
    ${field({ label: "Category", name: "category", value: eq?.category, attrs: 'maxlength="100"', help: "For example: Electronics, Optics, Glassware" })}
    ${field({ label: "Default location", name: "default_location", value: eq?.default_location, attrs: 'maxlength="150"' })}
    ${editing ? `<label class="form-field">Tracking type<input value="${eq.tracking_type === "INDIVIDUAL" ? "NFC-tracked (individual)" : "Quantity (bulk)"}" disabled></label>`
      : field({ label: "Tracking type", name: "tracking_type", type: "select", value: "INDIVIDUAL", placeholder: false, options: [{ value: "INDIVIDUAL", label: "NFC-tracked (one tag per item)" }, { value: "QUANTITY", label: "Quantity (counted in bulk)" }] })}
    ${field({ label: "Manufacturer", name: "manufacturer", value: eq?.manufacturer, required: false, attrs: 'maxlength="100"' })}
    ${field({ label: "Model number", name: "model_number", value: eq?.model_number, required: false, attrs: 'maxlength="100"' })}
    ${field({ label: "Purchase price", name: "purchase_price", type: "number", value: eq?.purchase_price, required: false, attrs: 'step="0.01" min="0"' })}
    ${field({ label: "Description", name: "description", type: "textarea", value: eq?.description, required: false, full: true, attrs: 'maxlength="4000"' })}
    </div><div class="form-actions"><button class="btn btn-primary" type="submit">${editing ? "Save changes" : "Register equipment"}</button></div><p class="form-result"></p></form>`);
  bindForm(body.querySelector("#eqForm"), async (d) => {
    const payload = { ...d, purchase_price: d.purchase_price === "" ? null : d.purchase_price };
    for (const k of ["manufacturer", "model_number", "description"]) if (!payload[k]) payload[k] = null;
    if (editing) { delete payload.tracking_type; await api(`/equipment/${eq.id}`, { method: "PATCH", body: payload }); }
    else await api("/equipment", { method: "POST", body: payload });
    closeDialog(); showNotice(editing ? "Equipment updated." : "Equipment registered."); await reload();
  }, { reset: false });
}

async function equipmentDetails(eq) {
  const body = openDialog(eq.name, "EQUIPMENT DETAILS", `<div class="empty">Loading…</div>`);
  const policy = await api(`/equipment/${eq.id}/loan-policy`).catch(() => null);
  let extra = "";
  if (eq.tracking_type === "INDIVIDUAL") {
    const assets = await fetchAll("/assets", { equipment_id: eq.id }, 500);
    extra = `<h3 class="dialog-section">NFC assets (${assets.length})</h3>` + table({
      rows: assets, empty: "No NFC assets registered for this equipment yet.",
      columns: [{ label: "Asset", render: (a) => `<strong>${esc(a.asset_code)}</strong>` }, { label: "UID", render: (a) => `<code>${dash(a.nfc_tag_id)}</code>` },
        { label: "Location", render: (a) => esc(a.location) }, { label: "Availability", render: (a) => badge(a.availability_status) }, { label: "Condition", render: (a) => badge(a.condition_status) }],
    });
  } else {
    const [stock, ledger] = await Promise.all([api(`/equipment/${eq.id}/stock`), api(`/equipment/${eq.id}/ledger?limit=100`)]);
    extra = `<h3 class="dialog-section">Stock on hand: <span class="big">${stock.quantity}</span></h3>
      <form id="stockForm" class="inline-form" novalidate>${field({ label: "Change (+ add / − remove)", name: "change", type: "number", attrs: 'step="1"' })}
      ${field({ label: "Reason", name: "reason", value: "Stock count correction", attrs: 'maxlength="4000"' })}
      <div class="form-actions"><button class="btn btn-primary" type="submit">Adjust stock</button></div><p class="form-result"></p></form>
      ${table({ rows: ledger.slice().reverse().slice(0, 15), empty: "No stock history.", columns: [{ label: "When", render: (l) => fmtDate(l.occurred_at) }, { label: "Kind", render: (l) => esc(label(l.kind)) }, { label: "Change", render: (l) => (l.change > 0 ? "+" : "") + l.change }, { label: "Balance", render: (l) => l.quantity }, { label: "Reason", render: (l) => esc(l.reason) }] })}`;
  }
  body.innerHTML = `<dl class="details">
      <dt>Category</dt><dd>${esc(eq.category)}</dd><dt>Tracking</dt><dd>${eq.tracking_type === "INDIVIDUAL" ? "NFC-tracked" : "Quantity"}</dd>
      <dt>Manufacturer</dt><dd>${dash(eq.manufacturer)}</dd><dt>Model</dt><dd>${dash(eq.model_number)}</dd>
      <dt>Default location</dt><dd>${esc(eq.default_location)}</dd><dt>Purchase price</dt><dd>${dash(eq.purchase_price)}</dd>
      <dt>Registered</dt><dd>${fmtDate(eq.created_at)}</dd><dt>Off-site loans</dt><dd>${policy ? (policy.allow_offsite ? "Allowed" : "Not allowed") : "—"}
        ${policy && isFaculty() ? ` <button class="btn btn-small" id="togglePolicy">${policy.allow_offsite ? "Disallow" : "Allow"}</button>` : ""}</dd>
      <dt>Description</dt><dd>${dash(eq.description)}</dd></dl>${extra}`;
  const toggle = body.querySelector("#togglePolicy");
  if (toggle) toggle.onclick = async () => {
    try { await api(`/equipment/${eq.id}/loan-policy`, { method: "POST", body: { allow_offsite: !policy.allow_offsite } }); await equipmentDetails(eq); }
    catch (error) { showNotice(error.message, true); }
  };
  const stockForm = body.querySelector("#stockForm");
  if (stockForm) bindForm(stockForm, async (d) => {
    const current = await api(`/equipment/${eq.id}/stock`);
    const change = Number(d.change);
    if (!Number.isInteger(change) || change === 0) throw new Error("Enter a whole number other than 0.");
    await api(`/equipment/${eq.id}/stock/adjustments`, { method: "POST", body: { expected_quantity: current.quantity, change, reason: d.reason, idempotency_key: newId() } });
    await equipmentDetails(eq); return "Stock updated.";
  });
}

// --------------------------------------------------------------- NFC assets
async function pageAssets() {
  const filters = { search: "", availability_status: "", condition_status: "", equipment_id: "" };
  const equipment = await fetchAll("/equipment", {}, 1000);
  const eqById = byId(equipment);
  content().innerHTML = `<div class="page-actions"><button class="btn btn-primary" id="newAsset">＋ Register NFC asset</button></div>
    <div class="card filter-bar">
      <input class="search" id="asSearch" placeholder="Search asset code, UID, serial or equipment…">
      <select id="asEquipment"><option value="">All equipment</option>${equipment.filter((e) => e.tracking_type === "INDIVIDUAL").map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("")}</select>
      <select id="asAvailability"><option value="">Any availability</option>${["AVAILABLE", "BORROWED", "RESERVED", "MAINTENANCE", "RETIRED"].map((s) => `<option value="${s}">${label(s)}</option>`).join("")}</select>
      <select id="asCondition"><option value="">Any condition</option>${["WORKING", "DAMAGED", "UNDER_REPAIR", "MISSING"].map((s) => `<option value="${s}">${label(s)}</option>`).join("")}</select>
    </div><div id="asTable"></div>`;
  const load = async () => {
    const rows = await fetchAll("/assets", filters, 1000);
    $("asTable").innerHTML = table({
      rows, empty: "No NFC assets match these filters.",
      columns: [
        { label: "Asset code", render: (a) => `<strong>${esc(a.asset_code)}</strong><span class="subcell">${dash(a.serial_number)}</span>` },
        { label: "Equipment", render: (a) => esc(eqById[a.equipment_id]?.name || a.equipment_id) },
        { label: "NFC UID", render: (a) => a.nfc_tag_id ? `<code>${esc(a.nfc_tag_id)}</code>` : badge("missing", "No tag") },
        { label: "Location", render: (a) => esc(a.location) },
        { label: "Availability", render: (a) => badge(a.availability_status) },
        { label: "Condition", render: (a) => badge(a.condition_status) + (a.maintenance_hold ? ` ${badge("maintenance", "Hold")}` : "") },
        { label: "", render: (a) => `<button class="btn btn-small" data-asset-edit="${a.id}">Edit</button>${a.availability_status === "AVAILABLE" ? ` <button class="btn btn-small" data-go="borrowings" data-go-asset="${a.id}">Issue</button>` : ""}` },
      ],
      csv: { name: "nfc-assets", columns: [["Asset code", (a) => a.asset_code], ["Equipment", (a) => eqById[a.equipment_id]?.name], ["NFC UID", (a) => a.nfc_tag_id], ["Serial", (a) => a.serial_number], ["Location", (a) => a.location], ["Availability", (a) => a.availability_status], ["Condition", (a) => a.condition_status], ["Maintenance hold", (a) => a.maintenance_hold], ["ID", (a) => a.id]] },
    });
    $("asTable").querySelectorAll("[data-asset-edit]").forEach((b) => { b.onclick = () => assetForm(rows.find((a) => a.id === b.dataset.assetEdit), equipment, load); });
  };
  $("asSearch").oninput = debounce((e) => { filters.search = e.target.value.trim(); load().catch((err) => showNotice(err.message, true)); });
  $("asEquipment").onchange = (e) => { filters.equipment_id = e.target.value; load().catch((err) => showNotice(err.message, true)); };
  $("asAvailability").onchange = (e) => { filters.availability_status = e.target.value; load().catch((err) => showNotice(err.message, true)); };
  $("asCondition").onchange = (e) => { filters.condition_status = e.target.value; load().catch((err) => showNotice(err.message, true)); };
  $("newAsset").onclick = () => assetForm(null, equipment, load);
  await load();
  if (state.params.uid) assetForm(null, equipment, load, state.params.uid);
}

function assetForm(asset, equipment, reload, presetUid = "") {
  const editing = Boolean(asset);
  const individual = equipment.filter((e) => e.tracking_type === "INDIVIDUAL");
  const body = openDialog(editing ? `Edit ${asset.asset_code}` : "Register NFC asset", "NFC ASSET", `<form id="assetForm" novalidate>
    ${!editing && !individual.length ? `<div class="notice error">Register an NFC-tracked equipment item first.</div>` : ""}
    <p class="modal-copy">${editing ? "Change the asset details or replace its NFC sticker UID." : "Tip: scan the new sticker on any connected scanner, then press “Use last scanned tag”."}</p>
    <div class="form-grid">
    ${editing ? `<label class="form-field">Equipment<input value="${esc(equipment.find((e) => e.id === asset.equipment_id)?.name || "")}" disabled></label>`
      : field({ label: "Equipment", name: "equipment_id", type: "select", options: equipmentOptions(individual) })}
    ${field({ label: "Asset code", name: "asset_code", value: asset?.asset_code, attrs: 'maxlength="50"', help: "Your label, e.g. OSC-001" })}
    <label class="form-field">NFC tag UID<div class="input-row"><input name="nfc_tag_id" value="${esc(asset?.nfc_tag_id || presetUid)}" maxlength="100" placeholder="e.g. 04A1B2C3D4E5F6">${lastScanButton("nfc_tag_id")}</div><small class="help">8, 14 or 20 hexadecimal characters as read by the scanner.</small></label>
    ${field({ label: "Serial number", name: "serial_number", value: asset?.serial_number, required: false, attrs: 'maxlength="100"' })}
    ${field({ label: "Location", name: "location", value: asset?.location, attrs: 'maxlength="150"' })}
    </div><div class="form-actions"><button class="btn btn-primary" type="submit">${editing ? "Save changes" : "Register NFC asset"}</button></div><p class="form-result"></p></form>`);
  const form = body.querySelector("#assetForm");
  if (!editing) form.elements.equipment_id.onchange = (e) => {
    const eq = equipment.find((x) => x.id === e.target.value);
    if (eq && !form.elements.location.value) form.elements.location.value = eq.default_location;
  };
  bindForm(form, async (d) => {
    const payload = { ...d, nfc_tag_id: d.nfc_tag_id ? d.nfc_tag_id.toUpperCase() : null, serial_number: d.serial_number || null };
    if (editing) { delete payload.equipment_id; await api(`/assets/${asset.id}`, { method: "PATCH", body: payload }); }
    else await api("/assets", { method: "POST", body: payload });
    closeDialog(); showNotice(editing ? "Asset updated." : "NFC asset registered. Its tag can now be scanned."); await reload();
  }, { reset: false });
}

// ----------------------------------------------------------------- Students
async function pageStudents() {
  content().innerHTML = `<div class="grid two-col">
    <div><div class="card filter-bar"><input class="search wide" id="stSearch" placeholder="Search by name or registration number…"></div><div id="stTable"></div></div>
    ${formCard("studentForm", "Register or find a student", "If the registration number already exists, the existing student is used.",
      field({ label: "Student full name", name: "student_name", attrs: 'maxlength="150"' }) + field({ label: "Registration number", name: "registration_number", attrs: 'maxlength="50"' }), "Save student")}
  </div>`;
  let search = "";
  const load = async () => {
    const rows = await api("/students" + query({ search, limit: 100 }));
    $("stTable").innerHTML = table({
      rows, empty: search ? "No students match this search." : "No students registered yet.",
      columns: [{ label: "Name", render: (s) => `<strong>${esc(s.full_name)}</strong>` }, { label: "Registration number", render: (s) => esc(s.college_id) },
        { label: "", render: (s) => `<button class="btn btn-small" data-history="${s.id}">Borrowing history</button>` }],
      csv: { name: "students", columns: [["Name", (s) => s.full_name], ["Registration number", (s) => s.college_id], ["ID", (s) => s.id]] },
    });
    $("stTable").querySelectorAll("[data-history]").forEach((b) => { b.onclick = () => studentHistory(rows.find((s) => s.id === b.dataset.history)); });
  };
  $("stSearch").oninput = debounce((e) => { search = e.target.value.trim(); load().catch((err) => showNotice(err.message, true)); });
  bindForm($("studentForm"), async (d) => {
    const r = await api("/students/resolve", { method: "POST", body: d });
    await load(); return r.created ? `Student ${r.student_name} registered.` : `Existing student found: ${r.student_name}.`;
  });
  await load();
}

async function studentHistory(student) {
  const body = openDialog(student.full_name, `STUDENT · ${student.college_id}`, `<div class="empty">Loading…</div>`);
  const [loans, qty] = await Promise.all([fetchAll("/checkouts", { student_id: student.id }, 500), fetchAll("/quantity-loans", { student_id: student.id }, 500)]);
  const loanStatus = (x) => x.status === "BORROWED" ? (x.is_currently_overdue ? badge("overdue", "Overdue") : badge("borrowed", "Borrowed")) : (x.was_returned_late ? badge("returned", "Returned late") : badge("returned", "Returned"));
  body.innerHTML = `<h3 class="dialog-section">NFC-tracked equipment</h3>` + table({
    rows: loans, empty: "No borrowing history.",
    columns: [{ label: "Equipment", render: (c) => `${dash(c.equipment_name)}<span class="subcell">${dash(c.asset_code)}</span>` }, { label: "Issued", render: (c) => fmtDate(c.checked_out_at) },
      { label: "Due", render: (c) => fmtDate(c.due_at) }, { label: "Returned", render: (c) => fmtDate(c.returned_at) }, { label: "Status", render: loanStatus }],
    csv: { name: `history-${student.college_id}`, columns: [["Equipment", (c) => c.equipment_name], ["Asset", (c) => c.asset_code], ["Issued", (c) => c.checked_out_at], ["Due", (c) => c.due_at], ["Returned", (c) => c.returned_at], ["Status", (c) => c.status]] },
  }) + `<h3 class="dialog-section">Quantity items</h3>` + table({
    rows: qty, empty: "No quantity loans.",
    columns: [{ label: "Equipment", render: (q) => esc(q.equipment_name) }, { label: "Qty", render: (q) => q.quantity }, { label: "Issued", render: (q) => fmtDate(q.checked_out_at) },
      { label: "Due", render: (q) => fmtDate(q.due_at) }, { label: "Status", render: (q) => q.returned_at ? badge("returned", "Returned") : (q.is_currently_overdue ? badge("overdue", "Overdue") : badge("borrowed", "Borrowed")) }],
  });
}

// ------------------------------------------------------------- Borrowing
async function pageBorrowings() {
  const [equipment, assets] = await Promise.all([fetchAll("/equipment", {}, 1000), fetchAll("/assets", { availability_status: "AVAILABLE" }, 1000)]);
  const eqById = byId(equipment);
  const available = assets.filter((a) => a.condition_status === "WORKING" && !a.maintenance_hold);
  const studentFields = field({ label: "Registration number", name: "registration_number", attrs: 'maxlength="50" list="studentList" autocomplete="off"', help: "Type to search existing students" }) +
    field({ label: "Student name", name: "student_name", attrs: 'maxlength="150"', help: "Filled automatically for existing students" });
  content().innerHTML = `<datalist id="studentList"></datalist>
    <div class="card action-form"><div class="section-head"><h3>Issue equipment</h3>
      <div class="segmented"><button type="button" class="active" data-mode="individual">NFC-tracked item</button><button type="button" data-mode="quantity">Quantity item</button></div></div>
    <form id="issueForm" novalidate><div class="form-grid">
      <label class="form-field">Available asset<div class="input-row"><select name="asset_id" required><option value="">Select…</option>${available.map((a) => `<option value="${a.id}" ${a.id === state.params.asset ? "selected" : ""}>${esc(assetLabel(a, eqById))}</option>`).join("")}</select>${lastScanButton("asset_id")}</div>
        <small class="help">${available.length} item(s) available. Scan a sticker and press “Use last scanned tag” to select it.</small></label>
      ${studentFields}
      ${field({ label: "Due date and time", name: "due_at", type: "datetime-local", value: defaultDue() })}
      ${field({ label: "Destination (if taken out of the lab)", name: "destination", required: false, attrs: 'maxlength="150"' })}
      ${field({ label: "Notes", name: "notes", type: "textarea", required: false, full: true, attrs: 'maxlength="1000"' })}
    </div><div class="form-actions"><button class="btn btn-primary" type="submit">Issue equipment</button></div><p class="form-result"></p></form>
    <form id="qtyForm" class="hidden" novalidate><div class="form-grid">
      ${field({ label: "Quantity item", name: "equipment_id", type: "select", options: equipmentOptions(equipment, "QUANTITY") })}
      ${field({ label: "Quantity", name: "quantity", type: "number", value: 1, attrs: 'min="1" step="1"' })}
      ${studentFields}
      ${field({ label: "Due date and time", name: "due_at", type: "datetime-local", value: defaultDue() })}
      ${field({ label: "Destination (if taken out of the lab)", name: "destination", required: false, attrs: 'maxlength="150"' })}
    </div><div class="form-actions"><button class="btn btn-primary" type="submit">Issue items</button></div><p class="form-result"></p></form></div>
    <div class="section-title"><h3>Active loans</h3><label class="inline-field"><input type="checkbox" id="overdueOnly"> Overdue only</label></div>
    <div id="activeLoans"></div><div id="activeQty"></div>
    <div class="section-title"><h3>Borrowing history</h3></div><div id="loanHistory"></div>`;

  // Student lookup: suggestions + auto-fill name for existing registration numbers.
  document.querySelectorAll("input[name=registration_number]").forEach((input) => {
    input.addEventListener("input", debounce(async () => {
      const v = input.value.trim(); if (v.length < 2) return;
      const rows = await api("/students" + query({ search: v, limit: 10 }), { quiet: true }).catch(() => []);
      $("studentList").innerHTML = rows.map((s) => `<option value="${esc(s.college_id)}">${esc(s.full_name)}</option>`).join("");
      const exact = rows.find((s) => s.college_id.toLowerCase() === v.toLowerCase());
      if (exact) input.form.elements.student_name.value = exact.full_name;
    }, 300));
  });
  document.querySelectorAll(".segmented button").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll(".segmented button").forEach((x) => x.classList.toggle("active", x === b));
      $("issueForm").classList.toggle("hidden", b.dataset.mode !== "individual");
      $("qtyForm").classList.toggle("hidden", b.dataset.mode !== "quantity");
    };
  });
  const dueIso = (value) => { const d = new Date(value); if (!value || isNaN(d)) throw new Error("Enter a valid due date."); if (d <= new Date()) throw new Error("The due date must be in the future."); return d.toISOString(); };
  const resolveStudent = (d) => api("/students/resolve", { method: "POST", body: { student_name: d.student_name, registration_number: d.registration_number } });

  bindForm($("issueForm"), async (d) => {
    const due = dueIso(d.due_at); const student = await resolveStudent(d);
    await api("/checkouts", { method: "POST", body: { asset_id: d.asset_id, student_id: student.student_id, due_at: due, destination: d.destination || null, notes: d.notes || null } });
    showNotice(`Issued to ${student.student_name}.`); state.params = {}; await pageBorrowings();
  });
  bindForm($("qtyForm"), async (d) => {
    const due = dueIso(d.due_at); const student = await resolveStudent(d);
    await api("/quantity-loans", { method: "POST", body: { idempotency_key: newId(), equipment_id: d.equipment_id, student_id: student.student_id, quantity: Number(d.quantity), due_at: due, destination: d.destination || null } });
    showNotice(`Issued ${d.quantity} item(s) to ${student.student_name}.`); await pageBorrowings();
  });

  const loadLoans = async () => {
    const overdue = $("overdueOnly").checked ? true : undefined;
    const [active, qty, history] = await Promise.all([
      fetchAll("/checkouts", { status: "BORROWED", overdue }, 1000), fetchAll("/quantity-loans", { status: "BORROWED", overdue }, 1000), api("/checkouts?limit=100"),
    ]);
    const names = await studentNames([...active, ...qty, ...history.items].map((x) => x.student_id));
    const due = (x) => `${fmtDate(x.due_at)}${x.is_currently_overdue ? ` ${badge("overdue", "Overdue")}` : ""}`;
    $("activeLoans").innerHTML = table({
      rows: active, empty: "No NFC-tracked items are on loan.",
      columns: [{ label: "Equipment", render: (c) => `<strong>${dash(c.equipment_name)}</strong><span class="subcell">${dash(c.asset_code)}</span>` },
        { label: "Student", render: (c) => studentLabel(names, c.student_id) }, { label: "Issued", render: (c) => fmtDate(c.checked_out_at) }, { label: "Due", render: due },
        { label: "", render: (c) => `<button class="btn btn-small" data-go="returns" data-go-checkout="${c.id}">Return</button>` }],
      csv: { name: "active-loans", columns: [["Equipment", (c) => c.equipment_name], ["Asset", (c) => c.asset_code], ["Student", (c) => names[c.student_id]?.full_name], ["Registration", (c) => names[c.student_id]?.college_id], ["Issued", (c) => c.checked_out_at], ["Due", (c) => c.due_at], ["Overdue", (c) => c.is_currently_overdue]] },
    });
    $("activeQty").innerHTML = qty.length ? table({
      rows: qty, columns: [{ label: "Quantity item", render: (q) => `<strong>${esc(q.equipment_name)}</strong>` }, { label: "Qty", render: (q) => q.quantity },
        { label: "Student", render: (q) => studentLabel(names, q.student_id) }, { label: "Due", render: due },
        { label: "", render: (q) => `<button class="btn btn-small" data-go="returns" data-go-loan="${q.id}">Return</button>` }],
    }) : "";
    $("loanHistory").innerHTML = table({
      rows: history.items, empty: "No borrowing history yet.", foot: "Latest 100 · full history in Reports",
      columns: [{ label: "Equipment", render: (c) => `${dash(c.equipment_name)}<span class="subcell">${dash(c.asset_code)}</span>` }, { label: "Student", render: (c) => studentLabel(names, c.student_id) },
        { label: "Issued", render: (c) => fmtDate(c.checked_out_at) }, { label: "Due", render: (c) => fmtDate(c.due_at) }, { label: "Returned", render: (c) => fmtDate(c.returned_at) },
        { label: "Status", render: (c) => c.status === "BORROWED" ? (c.is_currently_overdue ? badge("overdue", "Overdue") : badge("borrowed")) : badge("returned", c.was_returned_late ? "Returned late" : "Returned") }],
    });
  };
  $("overdueOnly").onchange = () => loadLoans().catch((e) => showNotice(e.message, true));
  await loadLoans();
}

// ---------------------------------------------------------------- Returns
async function pageReturns() {
  const [active, qty] = await Promise.all([fetchAll("/checkouts", { status: "BORROWED" }, 1000), fetchAll("/quantity-loans", { status: "BORROWED" }, 1000)]);
  const names = await studentNames([...active, ...qty].map((x) => x.student_id));
  const preselect = state.params.checkout || active.find((c) => c.asset_id === state.params.asset)?.id || "";
  content().innerHTML = `<div class="grid two-col">
    <form class="card action-form" id="returnForm" novalidate><div class="section-head"><h3>Return NFC-tracked equipment</h3></div>
      <p class="subcell">Choose the loan, or scan the item's sticker and press “Use last scanned tag”.</p>
      <div class="form-grid">
        <label class="form-field full">Active loan<div class="input-row"><select name="checkout_id" required><option value="">Select…</option>
          ${active.map((c) => `<option value="${c.id}" ${c.id === preselect ? "selected" : ""}>${esc(`${c.asset_code || "Asset"} · ${c.equipment_name || ""} · ${names[c.student_id]?.full_name || "Student"}${c.is_currently_overdue ? " · OVERDUE" : ""}`)}</option>`).join("")}
        </select>${lastScanButton("checkout_id")}</div></label>
        ${field({ label: "Returned condition", name: "condition_status", type: "select", value: "WORKING", placeholder: false, options: [{ value: "WORKING", label: "Working — ready to lend again" }, { value: "DAMAGED", label: "Damaged" }, { value: "UNDER_REPAIR", label: "Not working — needs repair" }] })}
        <div class="form-field"><span>&nbsp;</span><div class="info-box" id="conditionInfo">The item becomes available immediately.</div></div>
        ${field({ label: "Return notes", name: "notes", type: "textarea", required: false, full: true, attrs: 'maxlength="1000"', help: "Describe any damage or missing parts." })}
      </div><div class="form-actions"><button class="btn btn-primary" type="submit">Record return</button></div><p class="form-result"></p></form>
    ${formCard("qtyReturnForm", "Return quantity items", "Quantity items can only be returned complete and in working order. Report problems on the Maintenance page.",
      field({ label: "Active quantity loan", name: "loan_id", type: "select", full: true, value: state.params.loan, options: qty.map((q) => ({ value: q.id, label: `${q.quantity} × ${q.equipment_name} · ${names[q.student_id]?.full_name || "Student"}` })) }), "Record return")}
  </div><div class="section-title"><h3>Recently returned</h3></div><div id="recentReturns"></div>`;
  const form = $("returnForm");
  form.elements.condition_status.onchange = (e) => {
    $("conditionInfo").textContent = e.target.value === "WORKING" ? "The item becomes available immediately."
      : "A maintenance request is created automatically and the item is held until the repair is verified.";
    $("conditionInfo").classList.toggle("warn", e.target.value !== "WORKING");
  };
  bindForm(form, async (d) => {
    const r = await api(`/checkouts/${d.checkout_id}/return`, { method: "POST", body: { condition_status: d.condition_status, notes: d.notes || null } });
    state.params = {};
    showNotice(r.maintenance_request_id ? "Return recorded. The item was sent to maintenance." : `Return recorded${r.is_overdue ? " (returned late)" : ""}. The item is available again.`);
    await pageReturns();
  });
  bindForm($("qtyReturnForm"), async (d) => {
    await api(`/quantity-loans/${d.loan_id}/return`, { method: "POST", body: { idempotency_key: newId(), condition_status: "WORKING" } });
    state.params = {}; showNotice("Quantity return recorded."); await pageReturns();
  });
  const recent = await api("/checkouts?status=RETURNED&limit=15");
  const rnames = await studentNames(recent.items.map((x) => x.student_id));
  $("recentReturns").innerHTML = table({
    rows: recent.items.sort((a, b) => new Date(b.returned_at) - new Date(a.returned_at)), empty: "No returns yet.",
    columns: [{ label: "Equipment", render: (c) => `${dash(c.equipment_name)}<span class="subcell">${dash(c.asset_code)}</span>` }, { label: "Student", render: (c) => studentLabel(rnames, c.student_id) },
      { label: "Returned", render: (c) => fmtDate(c.returned_at) }, { label: "On time", render: (c) => c.was_returned_late ? badge("overdue", "Late") : badge("returned", "On time") }],
  });
}

// ------------------------------------------------------------- Maintenance
async function pageMaintenance() {
  const [equipment, assets, staff] = await Promise.all([fetchAll("/equipment", {}, 1000), fetchAll("/assets", {}, 1000), api("/staff")]);
  const eqById = byId(equipment), assetById = byId(assets), staffById = byId(staff);
  const reportable = assets.filter((a) => !["RETIRED"].includes(a.availability_status) && a.condition_status !== "MISSING");
  content().innerHTML = `${formCard("maintenanceForm", "Report a problem", "The item is placed on maintenance hold until the repair is verified by a second staff member.",
      field({ label: "Asset", name: "asset_id", type: "select", value: state.params.asset, options: reportable.map((a) => ({ value: a.id, label: assetLabel(a, eqById) })) }) +
      field({ label: "Issue type", name: "issue_type", type: "select", placeholder: false, options: [{ value: "DAMAGE", label: "Damage" }, { value: "MALFUNCTION", label: "Malfunction" }, { value: "INSPECTION", label: "Inspection / check" }] }) +
      field({ label: "Describe the problem", name: "issue_description", type: "textarea", full: true, rows: 3, attrs: 'maxlength="4000"' }), "Report problem")}
    <div class="card filter-bar"><label class="inline-field">Show <select id="mStatus">
      <option value="">All requests</option><option value="OPEN" selected>Open</option><option value="IN_PROGRESS">In progress</option>
      <option value="AWAITING_VERIFICATION">Awaiting verification</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></label>
      <small class="help">Workflow: Open → Assign → Start repair → Submit for verification → Verify (a different person) → released to service.</small></div>
    <div id="mTable"></div>`;
  bindForm($("maintenanceForm"), async (d) => { await api("/maintenance", { method: "POST", body: d }); state.params = {}; await load(); return "Problem reported. The item is now on maintenance hold."; });
  const me = state.user.id;
  const actions = (m) => {
    const b = [];
    if (m.status === "OPEN") b.push(`<button class="btn btn-small" data-m="assign" data-id="${m.id}">${m.assigned_to ? "Reassign" : "Assign"}</button>`);
    if (m.status === "OPEN" && m.assigned_to === me) b.push(`<button class="btn btn-small btn-primary" data-m="start" data-id="${m.id}">Start repair</button>`);
    if (m.status === "IN_PROGRESS" && m.assigned_to === me) b.push(`<button class="btn btn-small btn-primary" data-m="submit" data-id="${m.id}">Submit repair</button>`);
    if (m.status === "AWAITING_VERIFICATION" && m.repair_completed_by !== me) b.push(`<button class="btn btn-small btn-primary" data-m="verify" data-id="${m.id}">Verify</button>`);
    if (!["COMPLETED", "CANCELLED"].includes(m.status)) b.push(`<button class="btn btn-small" data-m="note" data-id="${m.id}">Add note</button>`, `<button class="btn btn-small btn-danger-text" data-m="cancel" data-id="${m.id}">Cancel</button>`);
    b.push(`<button class="btn btn-small" data-m="timeline" data-id="${m.id}">History</button>`);
    return b.join(" ");
  };
  let rows = [];
  const load = async () => {
    rows = await fetchAll("/maintenance", { status: $("mStatus").value }, 1000);
    $("mTable").innerHTML = table({
      rows, empty: "No maintenance requests in this view.",
      columns: [
        { label: "Asset", render: (m) => { const a = assetById[m.asset_id]; return `<strong>${esc(a?.asset_code || "Asset")}</strong><span class="subcell">${esc(eqById[a?.equipment_id]?.name || "")}</span>`; } },
        { label: "Problem", render: (m) => `<b>${esc(label(m.issue_type))}</b><span class="subcell wrap">${esc(m.issue_description)}</span>` },
        { label: "Reported", render: (m) => fmtDate(m.reported_at) },
        { label: "Assigned to", render: (m) => m.assigned_to ? esc(staffById[m.assigned_to]?.full_name || "Staff member") : "—" },
        { label: "Status", render: (m) => badge(m.status) },
        { label: "Actions", render: actions },
      ],
    });
    $("mTable").querySelectorAll("[data-m]").forEach((btn) => { btn.onclick = () => maintenanceAction(btn.dataset.m, rows.find((m) => m.id === btn.dataset.id), staff, load); });
  };
  $("mStatus").onchange = () => load().catch((e) => showNotice(e.message, true));
  await load();
}

async function maintenanceAction(kind, m, staff, reload) {
  const post = (path, body) => api(`/maintenance/${m.id}/${path}`, { method: "POST", body });
  const run = async (fn, message) => { try { await fn(); showNotice(message); await reload(); } catch (e) { showNotice(e.message, true); } };
  if (kind === "timeline") {
    const body = openDialog("Maintenance history", "MAINTENANCE", `<div class="empty">Loading…</div>`);
    const events = await fetchAll(`/maintenance/${m.id}/events`, {}, 500);
    const staffById = byId(staff);
    body.innerHTML = `<div class="timeline">${events.map((e) => `<div class="activity"><div class="activity-mark">•</div><div><b>${esc(label(e.event_type))}${e.to_status ? " → " + esc(label(e.to_status)) : ""}</b>
      <small>${esc(staffById[e.actor_id]?.full_name || "Staff")}${e.note ? " · " + esc(e.note) : ""}</small></div><time>${fmtDate(e.occurred_at)}</time></div>`).join("") || `<div class="empty">No events.</div>`}</div>`;
    return;
  }
  if (kind === "start") return run(() => post("start", { expected_version: m.version }), "Repair started.");
  if (kind === "cancel") {
    const reason = await confirmAction({ title: "Cancel maintenance request", message: "The request will be closed. The item stays on hold until it is inspected again.", confirm: "Cancel request", reasonLabel: "Reason for cancelling" });
    if (reason) return run(() => post("cancel", { expected_version: m.version, reason }), "Maintenance request cancelled.");
    return;
  }
  const forms = {
    assign: ["Assign repairer", field({ label: "Staff member", name: "assignee_id", type: "select", full: true, options: staff.map((s) => ({ value: s.id, label: `${s.full_name} (${label(s.role)})` })) }), "Assign",
      (d) => post("assign", { assignee_id: d.assignee_id, expected_version: m.version }), "Repairer assigned."],
    submit: ["Submit repair for verification", field({ label: "What was done?", name: "repair_notes", type: "textarea", full: true, rows: 3, attrs: 'maxlength="5000"' }), "Submit",
      (d) => post("submit", { expected_version: m.version, repair_notes: d.repair_notes }), "Repair submitted. Another staff member must verify it."],
    verify: ["Verify repair", field({ label: "Result", name: "outcome", type: "select", full: true, placeholder: false, options: [{ value: "PASS", label: "Pass — release the item to service" }, { value: "FAIL", label: "Fail — send back for more repair" }] }) +
      field({ label: "Verification notes", name: "notes", type: "textarea", full: true, attrs: 'maxlength="5000"' }), "Save verification",
      (d) => post("verify", { expected_version: m.version, outcome: d.outcome, notes: d.notes }), "Verification saved."],
    note: ["Add note", field({ label: "Note", name: "note", type: "textarea", full: true, rows: 3, attrs: 'maxlength="5000"' }), "Add note",
      (d) => post("notes", { expected_version: m.version, note: d.note }), "Note added."],
  };
  const [title, fields, button, action, message] = forms[kind];
  const body = openDialog(title, "MAINTENANCE", `<form id="mForm" novalidate><div class="form-grid">${fields}</div><div class="form-actions"><button class="btn btn-primary" type="submit">${button}</button></div><p class="form-result"></p></form>`);
  bindForm(body.querySelector("#mForm"), async (d) => { await action(d); closeDialog(); showNotice(message); await reload(); }, { reset: false });
}

// ---------------------------------------------------------- Inventory audits
async function pageAudits() {
  if (state.params.audit) return auditDetail(state.params.audit);
  content().innerHTML = `${formCard("auditForm", "Start an inventory audit", "Takes a snapshot of all NFC-tracked items. Then scan every item you can find; anything not scanned becomes a discrepancy.",
      field({ label: "Audit name", name: "name", attrs: 'maxlength="150"', value: `Audit ${new Date().toLocaleDateString()}` }) + field({ label: "Location", name: "location", attrs: 'maxlength="150"' }) +
      field({ label: "Notes", name: "notes", type: "textarea", required: false, full: true, attrs: 'maxlength="4000"' }), "Start audit")}<div id="auditTable"></div>`;
  bindForm($("auditForm"), async (d) => {
    const audit = await api("/inventory-audits", { method: "POST", body: { ...d, notes: d.notes || null } });
    navigate("audits", { audit: audit.id });
  });
  const rows = await fetchAll("/inventory-audits", {}, 500);
  $("auditTable").innerHTML = table({
    rows, empty: "No audits yet.",
    columns: [{ label: "Audit", render: (a) => `<strong>${esc(a.name)}</strong>` }, { label: "Location", render: (a) => esc(a.location) }, { label: "Started", render: (a) => fmtDate(a.started_at) },
      { label: "Completed", render: (a) => fmtDate(a.completed_at || a.cancelled_at) }, { label: "Status", render: (a) => badge(a.status) },
      { label: "", render: (a) => `<button class="btn btn-small" data-go="audits" data-go-audit="${a.id}">Open</button>` }],
  });
}

async function auditDetail(id) {
  const [audit, report] = await Promise.all([api(`/inventory-audits/${id}`), api(`/inventory-audits/${id}/report?limit=100`)]);
  const open = audit.status === "IN_PROGRESS";
  content().innerHTML = `<div class="page-actions"><button class="btn" data-go="audits">← All audits</button>
      ${open ? `<button class="btn btn-danger-text" id="cancelAudit">Cancel audit</button><button class="btn btn-primary" id="finalizeAudit">Finalize audit</button>` : ""}</div>
    <div class="card section-card"><div class="section-head"><h3>${esc(audit.name)} · ${esc(audit.location)}</h3>${badge(audit.status)}</div>
      <div class="grid kpi-grid">${kpi("Expected items", report.expected_count, "In the snapshot")}${kpi("Verified", report.verified_count, "Found and scanned", "good")}
      ${kpi("Scans recorded", report.scan_count, `${report.duplicate_count} duplicate`)}${kpi("Discrepancies", report.finding_count, report.preview ? "Preview — not final yet" : "Final", report.finding_count ? "warn" : "")}</div></div>
    ${open ? `<form class="card action-form" id="auditScanForm" novalidate><div class="section-head"><h3>Record verification</h3>
        <label class="inline-field"><input type="checkbox" id="autoRecord"> Record scans from scanners automatically</label></div>
      <div class="form-grid"><label class="form-field">NFC tag UID<div class="input-row"><input name="nfc_tag_id" required maxlength="100" placeholder="Scan or type the UID">${lastScanButton("audit_uid")}</div></label>
      ${field({ label: "Where was it found?", name: "observed_location", value: audit.location, attrs: 'maxlength="150"' })}</div>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Record</button></div><p class="form-result"></p><div id="autoLog" class="subcell"></div></form>` : ""}
    <div class="section-title"><h3>Discrepancies</h3></div><div id="findings"></div>
    <div class="section-title"><h3>Recorded scans</h3></div><div id="auditScans"></div>`;
  $("findings").innerHTML = table({
    rows: report.findings, empty: "No discrepancies.",
    columns: [{ label: "Type", render: (f) => badge(f.discrepancy_type) }, { label: "Description", render: (f) => `<span class="wrap">${esc(f.description)}</span>` }],
    csv: { name: `audit-discrepancies-${audit.name}`, columns: [["Type", (f) => f.discrepancy_type], ["Description", (f) => f.description], ["Asset", (f) => f.asset_id]] },
  });
  const scans = await fetchAll(`/inventory-audits/${id}/scans`, {}, 1000);
  $("auditScans").innerHTML = table({
    rows: scans.reverse(), empty: "Nothing scanned yet.",
    columns: [{ label: "Time", render: (s) => fmtDate(s.scanned_at) }, { label: "UID", render: (s) => `<code>${esc(s.nfc_tag_id)}</code>` }, { label: "Found at", render: (s) => esc(s.observed_location) }, { label: "Result", render: (s) => badge(s.result) }],
  });
  if (!open) return;
  const record = (uid, location, key) => api(`/inventory-audits/${id}/scans`, { method: "POST", body: { idempotency_key: key || newId(), nfc_tag_id: uid, observed_location: location } });
  bindForm($("auditScanForm"), async (d) => { const r = await record(d.nfc_tag_id.toUpperCase(), d.observed_location); setTimeout(() => auditDetail(id), 600); return `Recorded: ${label(r.result)}`; }, { reset: false });
  $("cancelAudit").onclick = async () => {
    const reason = await confirmAction({ title: "Cancel this audit", message: "The audit will be closed without reconciliation.", confirm: "Cancel audit", reasonLabel: "Reason" });
    if (reason) { try { const fresh = await api(`/inventory-audits/${id}`); await api(`/inventory-audits/${id}/cancel`, { method: "POST", body: { expected_version: fresh.version, reason } }); showNotice("Audit cancelled."); await auditDetail(id); } catch (e) { showNotice(e.message, true); } }
  };
  $("finalizeAudit").onclick = async () => {
    const ok = await confirmAction({ title: "Finalize audit", message: `${report.expected_count - report.verified_count} item(s) have not been verified and will be recorded as discrepancies. This cannot be undone.`, confirm: "Finalize", danger: false });
    // Re-read the version: every recorded scan advances it.
    if (ok) { try { const fresh = await api(`/inventory-audits/${id}`); await api(`/inventory-audits/${id}/finalize`, { method: "POST", body: { expected_version: fresh.version, notes: null } }); showNotice("Audit finalized."); await auditDetail(id); } catch (e) { showNotice(e.message, true); } }
  };
  // Optional: record every new scanner scan into this audit. The scanner's
  // scan_id is reused as the idempotency key, so nothing is recorded twice.
  let after = null, busy = false;
  $("autoRecord").onchange = async (e) => {
    if (!e.target.checked) { clearInterval(state.timer); $("autoLog").textContent = ""; return; }
    after = (await api("/scans?limit=1")).items[0]?.id ?? 0;
    $("autoLog").textContent = "Listening for scans… hold each sticker to a scanner.";
    every(2000, async () => {
      if (busy) return; busy = true;
      try {
        const page = await api("/scans" + query({ after, limit: 100 }), { quiet: true });
        for (const s of page.items.sort((a, b) => a.id - b.id)) {
          after = Math.max(after, s.id);
          const r = await record(s.uid, $("auditScanForm").elements.observed_location.value || audit.location, s.scan_id);
          $("autoLog").textContent = `${new Date().toLocaleTimeString()} · ${s.uid}: ${label(r.result)}`;
        }
      } finally { busy = false; }
    });
  };
}

// ------------------------------------------------------------------ Reports
async function pageReports() {
  const tab = state.params.tab || "inventory";
  const tabs = [["inventory", "Inventory"], ["borrowing", "Borrowing"], ["maintenance", "Maintenance"], ["missing", "Missing items"], ["scans", "Scan history"]];
  content().innerHTML = `<div class="tabs">${tabs.map(([k, l]) => `<button class="${k === tab ? "active" : ""}" data-go="reports" data-go-tab="${k}">${l}</button>`).join("")}</div><div id="reportBody"></div>`;
  const out = $("reportBody");
  if (tab === "inventory") {
    const [o, cats, stock] = await Promise.all([api("/reports/inventory/overview"), api("/reports/inventory/categories"), fetchAll("/reports/inventory/stock", {}, 1000)]);
    const rows = (pairs) => pairs.map(([n, v]) => `<div class="bar-row"><span>${n}</span><div class="bar"><i style="width:${o.assets.total_physical_assets ? Math.round((v / o.assets.total_physical_assets) * 100) : 0}%"></i></div><b>${v}</b></div>`).join("");
    out.innerHTML = `<div class="grid report-grid">
      <div class="card report-tile"><h3>Availability</h3>${rows([["Available", o.assets.available], ["Borrowed", o.assets.borrowed], ["Reserved", o.assets.reserved], ["Maintenance", o.assets.maintenance], ["Retired", o.assets.retired]])}</div>
      <div class="card report-tile"><h3>Condition</h3>${rows([["Working", o.conditions.working], ["Damaged", o.conditions.damaged], ["Under repair", o.conditions.under_repair], ["Missing", o.conditions.missing]])}</div>
      <div class="card report-tile"><h3>Quantity stock</h3><div class="bar-row"><span>Catalog items</span><span></span><b>${o.quantity_stock.catalog_items}</b></div><div class="bar-row"><span>Units on hand</span><span></span><b>${o.quantity_stock.on_hand_units}</b></div><div class="bar-row"><span>Units on loan</span><span></span><b>${o.quantity_stock.active_loaned_units}</b></div><p>As of ${fmtDate(o.as_of)}</p></div></div>
      <div class="section-title"><h3>By category</h3></div>` + table({
      rows: cats.categories, empty: "No categories.",
      columns: [{ label: "Category", render: (c) => `<strong>${esc(c.category)}</strong>` }, { label: "Catalog items", render: (c) => c.catalog_items }, { label: "NFC assets", render: (c) => c.total_physical_assets },
        { label: "Available", render: (c) => c.available_assets }, { label: "Borrowed", render: (c) => c.borrowed_assets }, { label: "Maintenance", render: (c) => c.maintenance_assets }, { label: "Damaged", render: (c) => c.damaged_assets }],
      csv: { name: "inventory-by-category", columns: [["Category", (c) => c.category], ["Catalog items", (c) => c.catalog_items], ["NFC assets", (c) => c.total_physical_assets], ["Available", (c) => c.available_assets], ["Borrowed", (c) => c.borrowed_assets], ["Maintenance", (c) => c.maintenance_assets], ["Retired", (c) => c.retired_assets], ["Working", (c) => c.working_assets], ["Damaged", (c) => c.damaged_assets]] },
    }) + `<div class="section-title"><h3>Quantity stock</h3></div>` + table({
      rows: stock, empty: "No quantity-tracked items.",
      columns: [{ label: "Item", render: (s) => `<strong>${esc(s.name)}</strong><span class="subcell">${esc(s.category)}</span>` }, { label: "On hand", render: (s) => s.on_hand_quantity }, { label: "On loan", render: (s) => s.active_loaned_quantity }, { label: "Overdue loans", render: (s) => s.overdue_loan_count }],
      csv: { name: "quantity-stock", columns: [["Item", (s) => s.name], ["Category", (s) => s.category], ["On hand", (s) => s.on_hand_quantity], ["On loan", (s) => s.active_loaned_quantity], ["Total", (s) => s.accounted_quantity], ["Overdue loans", (s) => s.overdue_loan_count]] },
    });
  } else if (tab === "borrowing") {
    const f = state.params;
    out.innerHTML = `<form class="card filter-bar" id="borrowFilter"><label class="inline-field">Status <select name="status"><option value="">All</option><option value="BORROWED" ${f.status === "BORROWED" ? "selected" : ""}>On loan</option><option value="RETURNED" ${f.status === "RETURNED" ? "selected" : ""}>Returned</option></select></label>
      <label class="inline-field"><input type="checkbox" name="overdue" ${f.overdue ? "checked" : ""}> Overdue only</label>
      <label class="inline-field">From <input type="date" name="from" value="${esc(f.from || "")}"></label><label class="inline-field">To <input type="date" name="to" value="${esc(f.to || "")}"></label>
      <button class="btn btn-small" type="submit">Apply</button></form><div id="borrowTable"></div>`;
    $("borrowFilter").onsubmit = (e) => { e.preventDefault(); const d = formData(e.target); navigate("reports", { tab, status: d.status, overdue: d.overdue ? "1" : "", from: d.from, to: d.to }); };
    const params = { status: f.status, overdue: f.overdue ? true : undefined,
      checked_out_from: f.from ? new Date(f.from + "T00:00:00").toISOString() : undefined,
      checked_out_before: f.to ? new Date(f.to + "T23:59:59").toISOString() : undefined };
    const [loans, qty] = await Promise.all([fetchAll("/checkouts", params, 2000), fetchAll("/quantity-loans", { status: f.status, overdue: params.overdue }, 2000)]);
    const names = await studentNames([...loans, ...qty].map((x) => x.student_id));
    $("borrowTable").innerHTML = table({
      rows: loans, empty: "No loans match these filters.",
      columns: [{ label: "Equipment", render: (c) => `${dash(c.equipment_name)}<span class="subcell">${dash(c.asset_code)}</span>` }, { label: "Student", render: (c) => studentLabel(names, c.student_id) },
        { label: "Issued", render: (c) => fmtDate(c.checked_out_at) }, { label: "Due", render: (c) => fmtDate(c.due_at) }, { label: "Returned", render: (c) => fmtDate(c.returned_at) },
        { label: "Status", render: (c) => c.status === "BORROWED" ? (c.is_currently_overdue ? badge("overdue", "Overdue") : badge("borrowed")) : badge("returned", c.was_returned_late ? "Returned late" : "Returned") }],
      csv: { name: "borrowing-report", columns: [["Equipment", (c) => c.equipment_name], ["Asset", (c) => c.asset_code], ["Student", (c) => names[c.student_id]?.full_name], ["Registration", (c) => names[c.student_id]?.college_id], ["Issued", (c) => c.checked_out_at], ["Due", (c) => c.due_at], ["Returned", (c) => c.returned_at], ["Status", (c) => c.status], ["Overdue now", (c) => c.is_currently_overdue], ["Returned late", (c) => c.was_returned_late]] },
    }) + `<div class="section-title"><h3>Quantity loans</h3></div>` + table({
      rows: qty, empty: "No quantity loans.",
      columns: [{ label: "Item", render: (q) => esc(q.equipment_name) }, { label: "Qty", render: (q) => q.quantity }, { label: "Student", render: (q) => studentLabel(names, q.student_id) }, { label: "Issued", render: (q) => fmtDate(q.checked_out_at) }, { label: "Due", render: (q) => fmtDate(q.due_at) }, { label: "Returned", render: (q) => fmtDate(q.returned_at) }],
      csv: { name: "quantity-loans", columns: [["Item", (q) => q.equipment_name], ["Quantity", (q) => q.quantity], ["Student", (q) => names[q.student_id]?.full_name], ["Issued", (q) => q.checked_out_at], ["Due", (q) => q.due_at], ["Returned", (q) => q.returned_at], ["Destination", (q) => q.destination]] },
    });
  } else if (tab === "maintenance") {
    const status = state.params.status || "ACTIVE";
    const page = await api("/reports/inventory/maintenance" + query({ status, limit: 100 }));
    out.innerHTML = `<div class="grid kpi-grid">${kpi("Open", page.open_count, "Waiting for a repairer")}${kpi("In progress", page.in_progress_count, "Being repaired")}${kpi("Awaiting verification", page.awaiting_verification_count, "Needs a second check")}${kpi("Active total", page.total_active_count, "All active requests")}</div>
      <div class="card filter-bar"><label class="inline-field">Status <select id="mrStatus">${["ACTIVE", "OPEN", "IN_PROGRESS", "AWAITING_VERIFICATION", "COMPLETED", "CANCELLED", "ALL"].map((s) => `<option ${s === status ? "selected" : ""} value="${s}">${label(s)}</option>`).join("")}</select></label></div>` + table({
      rows: page.items, empty: "No requests.", foot: page.has_more ? `Showing first 100 of ${page.total}` : "",
      columns: [{ label: "Item", render: (m) => `<strong>${esc(m.asset_code)}</strong><span class="subcell">${esc(m.equipment_name)}</span>` }, { label: "Issue", render: (m) => esc(label(m.issue_type)) }, { label: "Reported", render: (m) => `${fmtDate(m.reported_at)}<span class="subcell">by ${esc(m.reported_by_name)}</span>` },
        { label: "Assigned", render: (m) => dash(m.assigned_to_name) }, { label: "Days open", render: (m) => m.days_open }, { label: "Status", render: (m) => badge(m.status) }],
      csv: { name: "maintenance-report", columns: [["Asset", (m) => m.asset_code], ["Equipment", (m) => m.equipment_name], ["Category", (m) => m.category], ["Issue type", (m) => m.issue_type], ["Description", (m) => m.issue_description], ["Status", (m) => m.status], ["Reported", (m) => m.reported_at], ["Reported by", (m) => m.reported_by_name], ["Assigned to", (m) => m.assigned_to_name], ["Days open", (m) => m.days_open]] },
    });
    $("mrStatus").onchange = (e) => navigate("reports", { tab, status: e.target.value });
  } else if (tab === "missing") {
    const page = await api("/reports/inventory/missing?status=ALL&limit=100");
    out.innerHTML = `<div class="grid kpi-grid">${kpi("Open incidents", page.open_incident_count, "Still missing", page.open_incident_count ? "bad" : "")}${kpi("Reconciled", page.reconciled_incident_count, "Found or written off")}</div>` + table({
      rows: page.items, empty: "No missing-item incidents.",
      columns: [{ label: "Item", render: (m) => `<strong>${esc(m.asset_code)}</strong><span class="subcell">${esc(m.equipment_name)}</span>` }, { label: "Reported", render: (m) => fmtDate(m.reported_at) }, { label: "Reason", render: (m) => `<span class="wrap">${esc(m.report_reason)}</span>` }, { label: "Days missing", render: (m) => m.days_missing }, { label: "Status", render: (m) => badge(m.incident_status) }],
      csv: { name: "missing-items", columns: [["Asset", (m) => m.asset_code], ["Equipment", (m) => m.equipment_name], ["Reported", (m) => m.reported_at], ["Reason", (m) => m.report_reason], ["Days missing", (m) => m.days_missing], ["Status", (m) => m.incident_status], ["Reconciled", (m) => m.reconciled_at]] },
    });
  } else {
    const scanners = (await api("/scanners")).items;
    const scanner = state.params.scanner || "";
    out.innerHTML = `<div class="card filter-bar"><label class="inline-field">Scanner <select id="shScanner"><option value="">All scanners</option>${scanners.map((s) => `<option value="${s.id}" ${s.id === scanner ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label></div><div id="scanHistory"></div><div class="page-actions"><button class="btn" id="olderScans">Load older scans</button></div>`;
    $("shScanner").onchange = (e) => navigate("reports", { tab, scanner: e.target.value });
    const all = [];
    const draw = () => {
      $("scanHistory").innerHTML = table({
        rows: all, empty: "No scans recorded.",
        columns: [{ label: "Time", render: (s) => fmtDate(s.received_at) }, { label: "Scanner", render: (s) => esc(s.scanner_name) }, { label: "UID", render: (s) => `<code>${esc(s.uid)}</code>` }, { label: "Equipment", render: (s) => `${dash(s.equipment_name)}<span class="subcell">${dash(s.asset_code)}</span>` }, { label: "Result", render: scanResult }, { label: "Reason", render: (s) => s.reason ? esc(REASONS[s.reason]) : "—" }],
        csv: { name: "scan-history", columns: [["Time", (s) => s.received_at], ["Scanner", (s) => s.scanner_name], ["Scanner ID", (s) => s.scanner_id], ["Sequence", (s) => s.sequence], ["UID", (s) => s.uid], ["Equipment", (s) => s.equipment_name], ["Asset", (s) => s.asset_code], ["Result", (s) => s.outcome], ["Reason", (s) => s.reason]] },
      });
    };
    const more = async () => {
      const before = all.length ? all[all.length - 1].id : undefined;
      const page = await api("/scans" + query({ scanner_id: scanner, before, limit: 100 }));
      all.push(...page.items); draw();
      $("olderScans").classList.toggle("hidden", !page.has_more);
    };
    $("olderScans").onclick = () => more().catch((e) => showNotice(e.message, true));
    await more();
  }
}

// ----------------------------------------------------------------- Scanners
async function pageScanners() {
  content().innerHTML = `<div id="scannerTable"></div>
  <div class="grid two-col section-gap">
    <div>${formCard("scannerForm", "Register a new ESP32 scanner", "A unique device ID and secret are generated. The secret is shown <b>only once</b>.",
      field({ label: "Scanner name", name: "name", full: true, attrs: 'maxlength="100"', help: "e.g. Front desk reader" }) +
      field({ label: "Location", name: "location", required: false, full: true, attrs: 'maxlength="150"' }) +
      field({ label: "Notes", name: "notes", type: "textarea", required: false, full: true, attrs: 'maxlength="500"' }), "Register scanner")}</div>
      <div class="card section-card help-card"><h3>Setting up a scanner</h3><ol>
        <li>Register the scanner here and copy the two lines shown.</li>
        <li>Paste them into <code>scanner_config.local.h</code> with your Wi-Fi name, password and this computer's IP address.</li>
        <li>Upload the sketch. The scanner shows <i>Scanning enabled</i> when the backend is reachable.</li>
        <li>It appears <b>Online</b> here within a few seconds.</li></ol>
        <p class="subcell">Lost secret? Use <b>Replace secret</b> (faculty only) and update the device.</p></div>
  </div>`;
  bindForm($("scannerForm"), async (d) => {
    const result = await api("/scanners", { method: "POST", body: { name: d.name, location: d.location || null, notes: d.notes || null } });
    showCredential(result, "registered"); await load(); return "Scanner registered.";
  });
  const load = async (quiet = false) => {
    const data = await api("/scanners", { quiet });
    const rows = data.items;
    $("scannerTable").innerHTML = table({
      rows, empty: "No scanners registered yet.", foot: `Online = contact within ${data.online_seconds}s · refreshes every 5s`,
      columns: [
        { label: "Scanner", render: (s) => `<strong>${esc(s.name)}</strong><span class="subcell">${dash(s.location)}</span><span class="subcell"><code>${esc(s.id)}</code></span>` },
        { label: "Connection", render: (s) => `${scannerState(s)}<span class="subcell">last contact ${ago(s.last_seen_at)}</span>` },
        { label: "Authentication", render: (s) => `${authState(s)}${s.last_error_at && s.enabled ? `<span class="subcell">last error ${ago(s.last_error_at)}</span>` : ""}` },
        { label: "Last scan", render: (s) => `${ago(s.last_scan_at)}<span class="subcell">sequence ${s.last_sequence}</span>` },
        { label: "", render: (s) => s.enabled ? `<button class="btn btn-small" data-sc="edit" data-id="${s.id}">Edit</button>${isFaculty() ? ` <button class="btn btn-small" data-sc="rotate" data-id="${s.id}">Replace secret</button> <button class="btn btn-small btn-danger-text" data-sc="revoke" data-id="${s.id}">Revoke</button>` : ""}` : `<span class="subcell">Revoked ${fmtDate(s.revoked_at)}</span>` },
      ],
    });
    $("scannerTable").querySelectorAll("[data-sc]").forEach((b) => { b.onclick = () => scannerAction(b.dataset.sc, rows.find((s) => s.id === b.dataset.id), load); });
    setRefreshNote(`Updated ${new Date().toLocaleTimeString()}`);
  };
  await load();
  every(5000, () => load(true));
}

async function scannerAction(kind, s, reload) {
  if (kind === "edit") {
    const body = openDialog(`Edit ${s.name}`, "SCANNER", `<form id="scEdit" novalidate><div class="form-grid">
      ${field({ label: "Scanner name", name: "name", value: s.name, full: true, attrs: 'maxlength="100"' })}
      ${field({ label: "Location", name: "location", value: s.location, required: false, full: true, attrs: 'maxlength="150"' })}
      ${field({ label: "Notes", name: "notes", type: "textarea", value: s.notes, required: false, full: true, attrs: 'maxlength="500"' })}
      </div><div class="form-actions"><button class="btn btn-primary" type="submit">Save</button></div><p class="form-result"></p></form>`);
    bindForm(body.querySelector("#scEdit"), async (d) => {
      await api(`/scanners/${s.id}`, { method: "PATCH", body: { name: d.name, location: d.location || null, notes: d.notes || null } });
      closeDialog(); showNotice("Scanner updated."); await reload();
    }, { reset: false });
  } else if (kind === "revoke") {
    const ok = await confirmAction({ title: `Revoke ${s.name}?`, message: "The scanner stops working immediately and can never be re-enabled. Its scan history is kept. To use the device again, register it as a new scanner.", confirm: "Revoke scanner" });
    if (!ok) return;
    try { await api(`/scanners/${s.id}/revoke`, { method: "POST" }); showNotice("Scanner revoked."); await reload(); } catch (e) { showNotice(e.message, true); }
  } else if (kind === "rotate") {
    const ok = await confirmAction({ title: `Replace secret for ${s.name}?`, message: "The current secret stops working immediately. The scanner will be offline until you upload the new secret to it.", confirm: "Replace secret" });
    if (!ok) return;
    try { const r = await api(`/scanners/${s.id}/rotate-secret`, { method: "POST" }); showCredential(r, "rotated"); await reload(); } catch (e) { showNotice(e.message, true); }
  }
}

/* One-time secret display. Nothing here is saved; closing the dialog discards it. */
function showCredential(result, action) {
  const body = openDialog(action === "rotated" ? "New scanner secret" : "Scanner registered", "SHOWN ONLY ONCE", `
    <div class="security-note strong">Copy these values now. The secret cannot be shown again. Do not share it or put it in Git.</div>
    <label class="form-field full">Scanner ID<div class="input-row"><input readonly value="${esc(result.scanner.id)}"><button class="btn btn-small" data-copy="0">Copy</button></div></label>
    <label class="form-field full">Device secret<div class="input-row"><input readonly value="${esc(result.device_secret)}"><button class="btn btn-small" data-copy="1">Copy</button></div></label>
    <label class="form-field full">Lines for <code>scanner_config.local.h</code><textarea readonly rows="3" class="mono">${esc(result.firmware_config)}</textarea>
      <button class="btn btn-small" data-copy="2">Copy lines</button></label>
    <div class="modal-actions"><button class="btn btn-primary" id="credDone">I have saved it</button></div>`);
  const values = [result.scanner.id, result.device_secret, result.firmware_config];
  body.querySelectorAll("[data-copy]").forEach((b) => {
    b.onclick = async (e) => { e.preventDefault(); try { await navigator.clipboard.writeText(values[b.dataset.copy]); b.textContent = "Copied"; } catch { b.textContent = "Select and copy manually"; } };
  });
  body.querySelector("#credDone").onclick = closeDialog;
}

// =====================================================================
// 6. Navigation, global events and start-up
// =====================================================================
const pages = { dashboard: pageDashboard, live: pageLive, equipment: pageEquipment, assets: pageAssets, students: pageStudents, borrowings: pageBorrowings,
  returns: pageReturns, maintenance: pageMaintenance, audits: pageAudits, reports: pageReports, scanners: pageScanners };

function navigate(page, params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  const hash = `#${page}${q ? "?" + q : ""}`;
  if (location.hash === hash) render(); else location.hash = hash;
}
function readHash() {
  const [page, q] = location.hash.slice(1).split("?");
  state.page = pages[page] ? page : "dashboard";
  state.params = Object.fromEntries(new URLSearchParams(q || ""));
}
async function render() {
  readHash();
  clearInterval(state.timer); state.pageToken += 1; setRefreshNote(""); clearNotice();
  const [title, eyebrow, description] = pageMeta[state.page];
  $("pageCrumb").textContent = title; $("pageTitle").textContent = title; $("pageEyebrow").textContent = eyebrow; $("pageDescription").textContent = description;
  document.querySelectorAll(".nav-item[data-page]").forEach((b) => b.classList.toggle("active", b.dataset.page === state.page));
  csvRegistry.length = 0;
  if (!state.connected) {
    content().innerHTML = `<div class="card empty big-empty"><b>Not connected</b><p>Connect to the inventory backend to start.</p><button class="btn btn-primary" id="connectNow">Connect</button></div>`;
    $("connectNow").onclick = openSettings; return;
  }
  content().innerHTML = `<div class="card empty">Loading…</div>`;
  const token = state.pageToken;
  try { await pages[state.page](); }
  catch (error) {
    if (token !== state.pageToken) return;
    if (error.status === 401 || error.status === 403 && error.message.includes("Application access")) { setConnected(false); openSettings(); }
    showNotice(error.message, true);
    content().innerHTML = `<div class="card empty"><b>Unable to load this section</b><p>${esc(error.message)}</p><button class="btn" id="retryPage">Try again</button></div>`;
    $("retryPage").onclick = render;
  }
}

// One delegated click handler for navigation links, CSV export and "use last scanned tag".
document.addEventListener("click", async (event) => {
  const go = event.target.closest("[data-go]");
  if (go) {
    event.preventDefault(); closeDialog();
    const params = {};
    for (const [k, v] of Object.entries(go.dataset)) if (k.startsWith("go") && k !== "go") params[k.slice(2).toLowerCase()] = v;
    $("sidebar").classList.remove("open");
    navigate(go.dataset.go, params); return;
  }
  const csv = event.target.closest("[data-csv]");
  if (csv) { downloadCsv(Number(csv.dataset.csv)); return; }
  const last = event.target.closest("[data-last-scan]");
  if (last) {
    event.preventDefault();
    const form = last.closest("form"), target = last.dataset.lastScan;
    try {
      const scan = await lastScan(target === "nfc_tag_id" ? "REJECTED" : target === "audit_uid" ? null : "ACCEPTED");
      if (!scan) throw new Error(target === "nfc_tag_id" ? "No unregistered tag scanned recently. Scan the new sticker first." : "No recent scan found. Scan the sticker first.");
      if (target === "nfc_tag_id" || target === "audit_uid") { form.elements.nfc_tag_id.value = scan.uid; return; }
      const select = form.elements[target];
      const option = target === "asset_id" ? [...select.options].find((o) => o.value === scan.asset_id)
        : [...select.options].find((o) => o.textContent.startsWith(scan.asset_code + " "));
      if (!option) throw new Error(`${scan.asset_code || scan.uid} is not in this list (current state: ${label(scan.availability_status || "unknown")}).`);
      select.value = option.value;
    } catch (error) { showNotice(error.message, true); }
  }
});
document.querySelectorAll(".nav-item[data-page]").forEach((b) => { b.onclick = () => { $("sidebar").classList.remove("open"); navigate(b.dataset.page); }; });
document.querySelectorAll("[data-close]").forEach((b) => { b.onclick = () => (b.dataset.close === "dialog" ? closeDialog() : $(b.dataset.close).classList.add("hidden")); });
["settingsModal", "dialog"].forEach((id) => $(id).addEventListener("click", (e) => { if (e.target.id === id) (id === "dialog" ? closeDialog() : $(id).classList.add("hidden")); }));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeDialog(); $("settingsModal").classList.add("hidden"); } });
$("openSettings").onclick = openSettings;
$("authMode").onchange = updateCredentialLabel;
$("refreshBtn").onclick = render;
$("mobileMenu").onclick = () => $("sidebar").classList.toggle("open");
$("connectBtn").onclick = async () => {
  const base = $("apiUrl").value.trim(), credential = $("apiCredential").value.trim();
  if (!/^https?:\/\/[^\s]+$/i.test(base) || !credential) { $("connectionMessage").textContent = "Enter the backend address and your sign-in."; return; }
  $("connectionMessage").textContent = "Checking backend and staff access…";
  try {
    const ready = await fetch(base.replace(/\/$/, "") + "/health/ready").then((r) => r.json()).catch(() => null);
    await connect(base, $("authMode").value, credential);
    $("settingsModal").classList.add("hidden");
    showNotice(ready?.status === "ready" ? `Signed in as ${state.user.full_name}.` : "Signed in, but the backend reports it is not fully ready (database or scanner service).", ready?.status !== "ready");
    render();
  } catch (error) { $("connectionMessage").textContent = error.message; }
};
window.addEventListener("hashchange", render);

(async function start() {
  state.base = defaultBase();
  let saved = "";
  try { saved = sessionStorage.getItem("labops.devUser") || ""; } catch { /* ignore */ }
  if (saved) await connect(state.base, "dev", saved, { silent: true });
  render();
  if (!state.connected) openSettings();
})();
