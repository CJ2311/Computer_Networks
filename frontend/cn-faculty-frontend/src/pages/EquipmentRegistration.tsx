import { useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, PackagePlus, RotateCcw } from "lucide-react";
import { useInventory } from "../context/InventoryContext";
import { equipmentAPI, assetAPI } from "../services/api";

export default function EquipmentRegistration() {
  const { refreshEquipment } = useInventory();
  const navigate = useNavigate();

  const emptyForm = {
    name: "",
    category: "Microcontroller",
    trackingType: "INDIVIDUAL" as "INDIVIDUAL" | "QUANTITY",
    rfid: "",
    location: "",
    quantity: "1",
    description: "",
  };

  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const change = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
    setSaved(false);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSaved(false);

    const quantity = Number(form.quantity);
    const rfid = form.rfid.trim().toUpperCase();

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("Quantity must be a whole number greater than zero.");
      return;
    }

    if (form.trackingType === "INDIVIDUAL" && quantity !== 1) {
      setError(
        "Individual tracking currently registers one physical asset at a time. Set quantity to 1."
      );
      return;
    }

    if (form.trackingType === "INDIVIDUAL" && !rfid) {
      setError("Enter the RFID/NFC UID for this individual asset.");
      return;
    }

    setSubmitting(true);

    let equipmentCreated = false;

    try {
      // Step 1: Create the equipment record in PostgreSQL.
      const createdEquipment = await equipmentAPI.create({
        name: form.name.trim(),
        category: form.category,
        tracking_type: form.trackingType,
        default_location: form.location.trim(),
        description: form.description.trim() || undefined,
      });

      equipmentCreated = true;

      // Step 2: Register an individual physical asset,
      // or initialize stock for quantity-tracked equipment.
      if (form.trackingType === "INDIVIDUAL") {
        await assetAPI.create({
          equipment_id: createdEquipment.id,
          asset_code: `AST-${Date.now()}`,
          nfc_tag_id: rfid,
          location: form.location.trim(),
        });
      } else {
        const currentStock = await equipmentAPI.getStock(
          createdEquipment.id
        );

        if (quantity > 0) {
          await equipmentAPI.adjustStock(createdEquipment.id, {
            expected_quantity: currentStock.quantity,
            change: quantity,
            reason: "Initial stock registration",
          });
        }
      }

      // Step 3: Refresh the inventory from PostgreSQL.
      await refreshEquipment();

      setSaved(true);
      setForm(emptyForm);
    } catch (err) {
      console.error("Equipment registration failed:", err);

      if (equipmentCreated) {
        setError(
          "The equipment record was created, but its asset or stock registration failed. Please check the backend before trying again to avoid duplicate equipment."
        );

        await refreshEquipment();
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to register equipment. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">ASSET MANAGEMENT</p>
          <h1>Equipment Registration</h1>
          <p className="muted">
            Register new laboratory equipment in the inventory database.
          </p>
        </div>
      </div>

      <div className="form-layout">
        <form className="panel form-panel" onSubmit={submit}>
          <div className="panel-heading">
            <div>
              <h3>
                <PackagePlus size={19} /> Equipment information
              </h3>
              <p className="muted">Fields marked * are required.</p>
            </div>
          </div>

          <div className="form-grid">
            <label className="field full">
              Equipment name *
              <input
                required
                name="name"
                value={form.name}
                onChange={change}
                placeholder="e.g. ESP32 Development Board"
              />
            </label>

            <label className="field">
              Category *
              <select
                name="category"
                value={form.category}
                onChange={change}
              >
                <option>Microcontroller</option>
                <option>Sensors</option>
                <option>Test Equipment</option>
                <option>Displays</option>
                <option>Accessories</option>
                <option>Other</option>
              </select>
            </label>

            <label className="field">
              Tracking type *
              <select
                name="trackingType"
                value={form.trackingType}
                onChange={change}
              >
                <option value="INDIVIDUAL">Individual (RFID/NFC)</option>
                <option value="QUANTITY">Quantity based</option>
              </select>
            </label>

            {form.trackingType === "INDIVIDUAL" && (
              <label className="field full">
                RFID / NFC UID *
                <input
                  required
                  name="rfid"
                  value={form.rfid}
                  onChange={change}
                  placeholder="e.g. A3:B2:91:10"
                />
              </label>
            )}

            <label className="field">
              Storage location *
              <input
                required
                name="location"
                value={form.location}
                onChange={change}
                placeholder="e.g. Rack A / Shelf 1"
              />
            </label>

            <label className="field">
              {form.trackingType === "INDIVIDUAL"
                ? "Quantity"
                : "Initial stock quantity"} *
              <input
                required
                min="1"
                step="1"
                type="number"
                name="quantity"
                value={form.quantity}
                onChange={change}
                disabled={form.trackingType === "INDIVIDUAL"}
              />
              {form.trackingType === "INDIVIDUAL" && (
                <small className="muted">
                  Individual registration currently creates one asset at a time.
                </small>
              )}
            </label>

            <label className="field full">
              Description / notes
              <textarea
                name="description"
                rows={4}
                value={form.description}
                onChange={change}
                placeholder="Enter specifications or notes..."
              />
            </label>
          </div>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          {saved && (
            <div className="success-message">
              <CheckCircle2 size={18} />
              Equipment successfully registered in the database!
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="secondary-btn"
              disabled={submitting}
              onClick={() => {
                setForm(emptyForm);
                setError("");
                setSaved(false);
              }}
            >
              <RotateCcw size={16} /> Reset
            </button>

            <button
              className="primary-btn"
              type="submit"
              disabled={submitting}
            >
              <PackagePlus size={17} />
              {submitting ? "Registering..." : "Register equipment"}
            </button>
          </div>

          {saved && (
            <button
              type="button"
              className="text-link"
              onClick={() => navigate("/inventory")}
            >
              View updated inventory →
            </button>
          )}
        </form>

        <aside className="panel tip-panel">
          <h3>Before registering</h3>

          <ul>
            <li>Confirm the equipment name and category.</li>
            <li>
              Select individual tracking for equipment with unique RFID/NFC
              tags.
            </li>
            <li>
              Select quantity-based tracking for equipment managed by stock.
            </li>
            <li>Choose a clear physical storage location.</li>
          </ul>

          <p className="muted">
            Equipment, assets and stock are now registered through the backend
            and stored in PostgreSQL.
          </p>
        </aside>
      </div>
    </div>
  );
}