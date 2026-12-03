import { useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, PackagePlus, RotateCcw } from "lucide-react";
import { useInventory } from "../context/InventoryContext";

export default function EquipmentRegistration() {
  const { equipment, addEquipment } = useInventory();
  const navigate = useNavigate();

  const emptyForm = {
    name: "",
    category: "Microcontroller",
    rfid: "",
    location: "",
    quantity: "1",
    description: "",
  };

  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const change = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
    setSaved(false);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const rfid = form.rfid.trim().toUpperCase();

    if (equipment.some((item) => item.rfid.toUpperCase() === rfid)) {
      setError("This RFID UID is already registered.");
      return;
    }

    const quantity = Number(form.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("Quantity must be a whole number greater than zero.");
      return;
    }

    addEquipment({
      name: form.name.trim(),
      category: form.category,
      rfid,
      location: form.location.trim(),
      quantity,
    });

    setSaved(true);
    setForm(emptyForm);
  };

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">ASSET MANAGEMENT</p>
          <h1>Equipment Registration</h1>
          <p className="muted">
            Register a new piece of laboratory equipment.
          </p>
        </div>
      </div>

      <div className="form-layout">
        <form className="panel form-panel" onSubmit={submit}>
          <div className="panel-heading">
            <div>
              <h3><PackagePlus size={19} /> Equipment information</h3>
              <p className="muted">Fields marked * are required.</p>
            </div>
          </div>

          <div className="form-grid">
            <label className="field full">
              Equipment name *
              <input required name="name" value={form.name} onChange={change}
                placeholder="e.g. ESP32 Development Board" />
            </label>

            <label className="field">
              Category *
              <select name="category" value={form.category} onChange={change}>
                <option>Microcontroller</option>
                <option>Sensors</option>
                <option>Test Equipment</option>
                <option>Displays</option>
                <option>Accessories</option>
                <option>Other</option>
              </select>
            </label>

            <label className="field">
              RFID UID *
              <input required name="rfid" value={form.rfid} onChange={change}
                placeholder="e.g. A3:B2:91:10" />
            </label>

            <label className="field">
              Storage location *
              <input required name="location" value={form.location} onChange={change}
                placeholder="e.g. Rack A / Shelf 1" />
            </label>

            <label className="field">
              Quantity *
              <input required min="1" step="1" type="number" name="quantity"
                value={form.quantity} onChange={change} />
            </label>

            <label className="field full">
              Description / notes
              <textarea name="description" rows={4} value={form.description}
                onChange={change} placeholder="Enter specifications or notes..." />
            </label>
          </div>

          {error && <div className="login-error" role="alert">{error}</div>}

          {saved && (
            <div className="success-message">
              <CheckCircle2 size={18} />
              Equipment registered successfully and saved locally!
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="secondary-btn"
              onClick={() => { setForm(emptyForm); setError(""); setSaved(false); }}>
              <RotateCcw size={16} /> Reset
            </button>

            <button className="primary-btn" type="submit">
              <PackagePlus size={17} /> Register equipment
            </button>
          </div>

          {saved && (
            <button type="button" className="text-link"
              onClick={() => navigate("/inventory")}>
              View updated inventory →
            </button>
          )}
        </form>

        <aside className="panel tip-panel">
          <h3>Before registering</h3>
          <ul>
            <li>Confirm the equipment name and category.</li>
            <li>Enter the correct RFID tag UID.</li>
            <li>Ensure the UID is not already assigned.</li>
            <li>Choose a clear physical storage location.</li>
          </ul>
          <p className="muted">
            Demo records are saved in this browser. They are not sent to the backend.
          </p>
        </aside>
      </div>
    </div>
  );
}
