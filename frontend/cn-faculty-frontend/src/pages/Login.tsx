import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

export default function Login() {
  const { login } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [collegeId, setCollegeId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSubmitting(true);

    try {
      await login(collegeId);

      const destination = location.state?.from?.pathname || "/";

      navigate(destination, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to authenticate."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">

        <div className="login-logo">CN</div>

        <h1>Faculty Portal</h1>

        <p className="login-subtitle">
          Computer Networks Inventory Management System
        </p>

        <p style={{ color: "#2563eb", fontWeight: 600, margin: "12px 0" }}>
          Backend Development Mode
        </p>

        <form onSubmit={handleSubmit}>

          <label htmlFor="collegeId">College ID</label>

          <input
            id="collegeId"
            type="text"
            placeholder="Enter your College ID"
            value={collegeId}
            onChange={(e) => setCollegeId(e.target.value)}
            autoComplete="username"
            required
          />

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button
            className="login-button"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>

        </form>

        <p className="login-footer">
          Development authentication connected to the backend.
        </p>

      </section>
    </main>
  );
}