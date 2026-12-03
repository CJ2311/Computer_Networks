import { useMemo, useState, type FormEvent } from "react";
import { Download, Plus, Search, Trash2, Pencil, X, Save } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { useInventory } from "../context/InventoryContext";
import type { Equipment } from "../data/mockData";

export default function EquipmentInventory() {
  const { equipment, deleteEquipment, updateEquipment } = useInventory();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get("search") || "");
  const [status, setStatus] = useState("All");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    category: "",
    rfid: "",
    location: "",
    quantity: "1",
  });

  const rows = useMemo(() => {
    return equipment.filter((x) => {
      const matchesSearch = (
        x.name + x.id + x.category + x.rfid + x.location
      ).toLowerCase().includes(q.toLowerCase());

      const matchesStatus = status === "All" || x.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [equipment, q, status]);

  function updateSearch(value: string) {
    setQ(value);
    if (value.trim()) {
      setSearchParams({ search: value });
    } else {
      setSearchParams({});
    }
  }

  function beginEdit(item: Equipment) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      rfid: item.rfid,
      location: item.location,
      quantity: String(item.quantity),
    });
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingId) return;

    const quantity = Number(form.quantity);

    if (!form.name.trim() || !form.category.trim() ||
        !form.rfid.trim() || !form.location.trim()) {
      window.alert("Please complete all equipment fields.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      window.alert("Quantity must be a positive whole number.");
      return;
    }

    const duplicate = equipment.some(
      (item) =>
        item.id !== editingId &&
        item.rfid.toLowerCase() === form.rfid.trim().toLowerCase()
    );

    if (duplicate) {
      window.alert("This RFID UID is already registered.");
      return;
    }

    updateEquipment(editingId, {
      name: form.name.trim(),
      category: form.category.trim(),
      rfid: form.rfid.trim(),
      location: form.location.trim(),
      quantity,
    });

    setEditingId(null);
    window.alert("Equipment updated successfully.");
  }

  function exportCSV() {
    const headings = [
      "Asset ID", "Equipment", "Category", "RFID UID",
      "Location", "Quantity", "Status",
    ];

    const records = rows.map((x) => [
      x.id, x.name, x.category, x.rfid, x.location, x.quantity, x.status,
    ]);

    const csv = [headings, ...records]
      .map((row) =>
        row.map((value) =>
          `"${String(value).replace(/"/g, '""')}"`
        ).join(",")
      )
      .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "inventory-demo.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function removeItem(id: string, name: string) {
    if (window.confirm(`Delete "${name}" from the demo inventory?`)) {
      deleteEquipment(id);
      if (editingId === id) setEditingId(null);
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">ASSET MANAGEMENT</p>
          <h1>Equipment Inventory</h1>
          <p className="muted">
            View and manage equipment registered in the laboratory.
          </p>
        </div>
        <Link className="primary-btn" to="/register">
          <Plus size={17} /> Add equipment
        </Link>
      </div>

      {editingId && (
        <div className="panel inline-form">
          <div className="panel-heading">
            <div>
              <h3>Edit equipment</h3>
              <p className="muted">Asset ID: {editingId}</p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setEditingId(null)}
              aria-label="Close edit form"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={saveEdit}>
            <div className="form-grid">
              <label className="field">
                Equipment name
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>

              <label className="field">
                Category
                <input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </label>

              <label className="field">
                RFID UID
                <input
                  required
                  value={form.rfid}
                  onChange={(e) => setForm({ ...form, rfid: e.target.value })}
                />
              </label>

              <label className="field">
                Location
                <input
                  required
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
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
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button type="submit" className="primary-btn">
                <Save size={16} /> Save changes
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setEditingId(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <div className="toolbar">
          <label className="search-box">
            <Search size={17} />
            <input
              value={q}
              onChange={(e) => updateSearch(e.target.value)}
              placeholder="Search by name, ID, category or RFID..."
            />
          </label>

          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>All</option>
            <option>Available</option>
            <option>Borrowed</option>
            <option>Maintenance</option>
          </select>

          <button className="secondary-btn" onClick={exportCSV}>
            <Download size={16} /> Export CSV
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Asset ID</th>
                <th>Equipment</th>
                <th>Category</th>
                <th>RFID UID</th>
                <th>Location</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <td className="code">{x.id}</td>
                  <td><b>{x.name}</b></td>
                  <td>{x.category}</td>
                  <td className="code">{x.rfid}</td>
                  <td>{x.location}</td>
                  <td>{x.quantity}</td>
                  <td><StatusBadge status={x.status} /></td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit equipment"
                        aria-label={`Edit ${x.name}`}
                        onClick={() => beginEdit(x)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        className="icon-btn"
                        title="Delete equipment"
                        aria-label={`Delete ${x.name}`}
                        onClick={() => removeItem(x.id, x.name)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {rows.length === 0 && (
            <div className="empty-state">
              No equipment matches your search.
            </div>
          )}
        </div>

        <div className="table-foot">
          Showing {rows.length} of {equipment.length} records
        </div>
      </div>
    </div>
  );
}
