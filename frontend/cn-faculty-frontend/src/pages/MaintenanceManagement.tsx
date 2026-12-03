import { useMemo, useState, type FormEvent } from "react";
import { Plus, Wrench, Search } from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import {
  useInventory,
  type MaintenancePriority,
  type MaintenanceStatus,
} from "../context/InventoryContext";

export default function MaintenanceManagement() {
  const {
    equipment,
    maintenanceRequests,
    addMaintenanceRequest,
    updateMaintenanceStatus,
  } = useInventory();

  const [show, setShow] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    itemId: "",
    priority: "Medium" as MaintenancePriority,
    issue: "",
  });

  const activeRequests = maintenanceRequests.filter(
    (x) => x.status !== "Completed"
  );

  const rows = useMemo(
    () =>
      maintenanceRequests.filter((x) =>
        (x.id + x.item + x.issue + x.priority + x.status)
          .toLowerCase()
          .includes(q.toLowerCase())
      ),
    [maintenanceRequests, q]
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    try {
      addMaintenanceRequest(form);
      setSuccess("Maintenance request created successfully.");
      setForm({ itemId: "", priority: "Medium", issue: "" });
      setShow(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create maintenance request."
      );
    }
  }

  function changeStatus(id: string, status: MaintenanceStatus) {
    try {
      updateMaintenanceStatus(id, status);
      setError("");
      setSuccess("Maintenance status updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update status.");
    }
  }

  const pending = maintenanceRequests.filter(
    (x) => x.status === "Pending"
  ).length;

  const inProgress = maintenanceRequests.filter(
    (x) => x.status === "In Progress"
  ).length;

  const completed = maintenanceRequests.filter(
    (x) => x.status === "Completed"
  ).length;

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">EQUIPMENT CARE</p>
          <h1>Maintenance Management</h1>
          <p className="muted">
            Track faults, repairs and equipment service history.
          </p>
        </div>

        <button
          className="primary-btn"
          onClick={() => {
            setShow(!show);
            setError("");
            setSuccess("");
          }}
        >
          <Plus size={17} /> New maintenance request
        </button>
      </div>

      {error && (
        <div className="panel" style={{ color: "#dc2626" }}>{error}</div>
      )}

      {success && (
        <div className="panel" style={{ color: "#15803d" }}>{success}</div>
      )}

      {show && (
        <form className="panel inline-form" onSubmit={handleSubmit}>
          <h3>New maintenance request</h3>

          <div className="form-grid">
            <label className="field">
              Equipment
              <select
                required
                value={form.itemId}
                onChange={(e) =>
                  setForm({ ...form, itemId: e.target.value })
                }
              >
                <option value="">Select equipment</option>
                {equipment.map((item) => {
                  const unavailable =
                    item.status === "Maintenance" ||
                    maintenanceRequests.some(
                      (x) =>
                        x.itemId === item.id && x.status !== "Completed"
                    ) ||
                    item.status === "Borrowed";

                  return (
                    <option
                      key={item.id}
                      value={item.id}
                      disabled={unavailable}
                    >
                      {item.name} {unavailable ? "(Unavailable)" : ""}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="field">
              Priority
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as MaintenancePriority,
                  })
                }
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Critical</option>
              </select>
            </label>

            <label className="field full">
              Issue description
              <textarea
                rows={3}
                required
                value={form.issue}
                onChange={(e) =>
                  setForm({ ...form, issue: e.target.value })
                }
                placeholder="Describe the fault or service required..."
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button type="submit" className="primary-btn">
              Create request
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShow(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="stats-grid compact-stats">
        <div className="mini-stat">
          <span>Open requests</span>
          <b>{activeRequests.length}</b>
        </div>
        <div className="mini-stat">
          <span>Pending</span>
          <b>{pending}</b>
        </div>
        <div className="mini-stat">
          <span>In progress</span>
          <b>{inProgress}</b>
        </div>
        <div className="mini-stat">
          <span>Completed</span>
          <b>{completed}</b>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Maintenance requests</h3>
            <p className="muted">
              Current equipment service queue
            </p>
          </div>

          <label className="search-box compact-search">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search requests..."
            />
          </label>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Equipment</th>
                <th>Issue</th>
                <th>Reported</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Update status</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <td className="code">{x.id}</td>
                  <td><b>{x.item}</b></td>
                  <td>{x.issue}</td>
                  <td>{x.reported}</td>
                  <td><StatusBadge status={x.priority} /></td>
                  <td><StatusBadge status={x.status} /></td>
                  <td>
                    <select
                      value={x.status}
                      disabled={x.status === "Completed"}
                      onChange={(e) =>
                        changeStatus(
                          x.id,
                          e.target.value as MaintenanceStatus
                        )
                      }
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {rows.length === 0 && (
            <div className="empty-state">
              No maintenance requests found.
            </div>
          )}
        </div>

        <div className="table-foot">
          Showing {rows.length} of {maintenanceRequests.length} requests
        </div>
      </div>

      <div className="panel info-panel">
        <Wrench size={19} />
        <div>
          <b>Maintenance workflow</b>
          <p className="muted">
            Requests move through Pending, In Progress and Completed.
            Equipment is restored to Available after all active maintenance
            requests are completed, provided it has no active loan.
          </p>
        </div>
      </div>
    </div>
  );
}

