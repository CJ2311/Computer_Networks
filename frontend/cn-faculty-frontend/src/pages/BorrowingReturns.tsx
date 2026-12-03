import { useMemo, useState, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, Search } from "lucide-react";
import StatusBadge from "../components/StatusBadge";
import { useInventory } from "../context/InventoryContext";

export default function BorrowingReturns() {
  const {
    equipment,
    loans,
    issueEquipment,
    returnEquipment,
  } = useInventory();

  const [q, setQ] = useState("");
  const [showIssue, setShowIssue] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    itemId: "",
    borrower: "",
    roll: "",
    quantity: "1",
    due: "",
  });

  const activeLoans = loans.filter((x) => x.status !== "Returned");

  const rows = useMemo(
    () =>
      loans.filter((x) =>
        (x.item + x.borrower + x.roll + x.id)
          .toLowerCase()
          .includes(q.toLowerCase())
      ),
    [loans, q]
  );

  function availableQuantity(itemId: string) {
    const item = equipment.find((x) => x.id === itemId);
    if (!item) return 0;

    const borrowed = activeLoans
      .filter((x) => x.itemId === itemId)
      .reduce((sum, x) => sum + x.quantity, 0);

    return Math.max(0, item.quantity - borrowed);
  }

  function handleIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    try {
      issueEquipment({
        ...form,
        quantity: Number(form.quantity),
      });

      setSuccess("Equipment issued successfully.");
      setForm({
        itemId: "",
        borrower: "",
        roll: "",
        quantity: "1",
        due: "",
      });
      setShowIssue(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to issue equipment.");
    }
  }

  function handleReturn(id: string) {
    if (!window.confirm("Confirm that this equipment has been returned?")) {
      return;
    }

    try {
      returnEquipment(id);
      setSuccess("Equipment return recorded successfully.");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record return.");
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const overdueCount = activeLoans.filter((x) => x.due < today).length;

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">TRANSACTION MANAGEMENT</p>
          <h1>Borrowing & Returns</h1>
          <p className="muted">
            Issue equipment to students and record returned items.
          </p>
        </div>
        <button
          className="primary-btn"
          onClick={() => {
            setShowIssue(!showIssue);
            setError("");
            setSuccess("");
          }}
        >
          <ArrowUpRight size={17} /> Issue equipment
        </button>
      </div>

      {error && <div className="panel" style={{ color: "#dc2626" }}>{error}</div>}
      {success && <div className="panel" style={{ color: "#15803d" }}>{success}</div>}

      {showIssue && (
        <form className="panel inline-form" onSubmit={handleIssue}>
          <h3>New borrowing transaction</h3>

          <div className="form-grid">
            <label className="field">
              Equipment
              <select
                required
                value={form.itemId}
                onChange={(e) => setForm({ ...form, itemId: e.target.value })}
              >
                <option value="">Select equipment</option>
                {equipment.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={availableQuantity(item.id) < 1}
                  >
                    {item.name} — {availableQuantity(item.id)} available
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              Student name
              <input
                required
                value={form.borrower}
                onChange={(e) => setForm({ ...form, borrower: e.target.value })}
                placeholder="Enter student name"
              />
            </label>

            <label className="field">
              Roll number
              <input
                required
                value={form.roll}
                onChange={(e) => setForm({ ...form, roll: e.target.value })}
                placeholder="e.g. 23CS001"
              />
            </label>

            <label className="field">
              Quantity
              <input
                type="number"
                min="1"
                step="1"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </label>

            <label className="field">
              Due date
              <input
                type="date"
                required
                min={today}
                value={form.due}
                onChange={(e) => setForm({ ...form, due: e.target.value })}
              />
            </label>
          </div>

          {form.itemId && (
            <p className="muted">
              Available quantity: {availableQuantity(form.itemId)}
            </p>
          )}

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button className="primary-btn" type="submit">
              Confirm issue
            </button>
            <button
              className="secondary-btn"
              type="button"
              onClick={() => setShowIssue(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="stats-grid compact-stats">
        <div className="mini-stat">
          <span>Active loans</span>
          <b>{activeLoans.length}</b>
        </div>
        <div className="mini-stat">
          <span>Overdue</span>
          <b className="danger-text">{overdueCount}</b>
        </div>
        <div className="mini-stat">
          <span>Completed returns</span>
          <b>{loans.filter((x) => x.status === "Returned").length}</b>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Borrowing records</h3>
            <p className="muted">All issue and return transactions</p>
          </div>
          <label className="search-box compact-search">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search transactions..."
            />
          </label>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Equipment</th>
                <th>Borrower</th>
                <th>Roll number</th>
                <th>Quantity</th>
                <th>Issued</th>
                <th>Due date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const overdue = x.status !== "Returned" && x.due < today;
                const displayStatus = overdue ? "Overdue" : x.status;

                return (
                  <tr key={x.id}>
                    <td className="code">{x.id}</td>
                    <td><b>{x.item}</b></td>
                    <td>{x.borrower}</td>
                    <td>{x.roll}</td>
                    <td>{x.quantity}</td>
                    <td>{x.issued}</td>
                    <td>{x.due}</td>
                    <td><StatusBadge status={displayStatus} /></td>
                    <td>
                      {x.status !== "Returned" ? (
                        <button
                          className="secondary-btn"
                          onClick={() => handleReturn(x.id)}
                        >
                          <ArrowDownLeft size={15} /> Return
                        </button>
                      ) : (
                        <span className="muted">Returned {x.returned || ""}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {rows.length === 0 && (
            <div className="empty-state">No transactions found.</div>
          )}
        </div>
      </div>
    </div>
  );
}
