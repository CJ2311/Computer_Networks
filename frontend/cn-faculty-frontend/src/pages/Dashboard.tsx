import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  CheckCircle2,
  Package,
  RadioTower,
  Wrench,
} from "lucide-react";

import { Link } from "react-router-dom";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import { useInventory } from "../context/InventoryContext";

export default function Dashboard() {
  const { equipment, loans, maintenanceRequests } = useInventory();

  const today = new Date();
  const todayISO = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  // Calculate quantities rather than counting equipment records.
  const total = equipment.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const maintenance = equipment
    .filter((item) => item.status === "Maintenance")
    .reduce((sum, item) => sum + item.quantity, 0);

  const borrowed = equipment.reduce((sum, item) => {
    if (item.status === "Maintenance") return sum;

    const activeQuantity = loans
      .filter(
        (loan) =>
          loan.itemId === item.id &&
          loan.status !== "Returned"
      )
      .reduce((quantity, loan) => quantity + loan.quantity, 0);

    return sum + Math.min(activeQuantity, item.quantity);
  }, 0);

  const available = Math.max(0, total - borrowed - maintenance);

  const percentage = (value: number) =>
    total === 0 ? 0 : Math.round((value / total) * 100);

  const availablePercent = percentage(available);
  const borrowedPercent = percentage(borrowed);
  const maintenancePercent = Math.max(
    0,
    100 - availablePercent - borrowedPercent
  );

  const chartStyle = {
    background:
      total === 0
        ? "#e5e7eb"
        : `conic-gradient(
          #16a34a 0% ${availablePercent}%,
          #8b5cf6 ${availablePercent}% ${availablePercent + borrowedPercent}%,
          #f59e0b ${availablePercent + borrowedPercent}% 100%
        )`,
  };

  const recentLoans = loans.slice(0, 3);

  const activeMaintenance = maintenanceRequests.filter(
    (request) => request.status !== "Completed"
  );

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Dashboard</h1>
          <p className="muted">
            Welcome back. Here's what's happening in your lab today.
          </p>
        </div>

        <div className="date-chip">
          <CalendarClock size={16} />
          {today.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </div>
      </div>

      <section className="stats-grid">
        <StatCard
          title="Total equipment"
          value={String(total)}
          note="Total registered units"
          icon={Boxes}
        />

        <StatCard
          title="Available items"
          value={String(available)}
          note="Units ready for issue"
          icon={CheckCircle2}
          tone="green"
        />

        <StatCard
          title="Currently borrowed"
          value={String(borrowed)}
          note="Units with students"
          icon={Package}
          tone="purple"
        />

        <StatCard
          title="Needs attention"
          value={String(maintenance)}
          note="Units under maintenance"
          icon={AlertTriangle}
          tone="orange"
        />
      </section>

      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-heading">
            <div>
              <h3>Inventory overview</h3>
              <p className="muted">Live equipment quantity distribution</p>
            </div>
            <span className="subtle-tag">Live demo data</span>
          </div>

          <div className="inventory-visual">
            <div className="donut" style={chartStyle}>
              <div>
                <strong>{total}</strong>
                <small>Total units</small>
              </div>
            </div>

            <div className="legend">
              <p>
                <i className="dot green-dot" /> Available
                <b>{available} · {availablePercent}%</b>
              </p>
              <p>
                <i className="dot purple-dot" /> Borrowed
                <b>{borrowed} · {borrowedPercent}%</b>
              </p>
              <p>
                <i className="dot orange-dot" /> Maintenance
                <b>{maintenance} · {maintenancePercent}%</b>
              </p>
            </div>
          </div>
        </article>

        <article className="panel">
          <div className="panel-heading">
            <div>
              <h3>Quick actions</h3>
              <p className="muted">Common faculty operations</p>
            </div>
          </div>

          <div className="quick-grid">
            <Link to="/register" className="quick-action">
              <Package size={19} />
              <span>
                <b>Register equipment</b>
                <small>Add a new asset</small>
              </span>
              <ArrowUpRight size={16} />
            </Link>

            <Link to="/borrowing" className="quick-action">
              <Activity />
              <span>
                <b>Issue / return</b>
                <small>Manage transactions</small>
              </span>
              <ArrowUpRight size={16} />
            </Link>

            <Link to="/maintenance" className="quick-action">
              <Wrench />
              <span>
                <b>Log maintenance</b>
                <small>Track a repair</small>
              </span>
              <ArrowUpRight size={16} />
            </Link>

            <Link to="/rfid" className="quick-action">
              <RadioTower />
              <span>
                <b>View scanner</b>
                <small>Check scan activity</small>
              </span>
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </article>
      </section>

      <section className="lower-grid">
        <article className="panel">
          <div className="panel-heading">
            <div>
              <h3>Recent borrowing activity</h3>
              <p className="muted">Latest transactions</p>
            </div>
            <Link className="text-link" to="/borrowing">
              View all
            </Link>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Equipment / Borrower</th>
                  <th>Due date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {recentLoans.length === 0 ? (
                  <tr>
                    <td colSpan={3}>No borrowing transactions yet.</td>
                  </tr>
                ) : (
                  recentLoans.map((loan) => {
                    const displayStatus =
                      loan.status !== "Returned" &&
                      /^\d{4}-\d{2}-\d{2}$/.test(loan.due) &&
                      loan.due < todayISO
                        ? "Overdue"
                        : loan.status;

                    return (
                      <tr key={loan.id}>
                        <td>
                          <b>{loan.item}</b>
                          <small className="table-sub">
                            {loan.borrower} · {loan.roll}
                          </small>
                        </td>
                        <td>{loan.due}</td>
                        <td>
                          <StatusBadge status={displayStatus} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel">
          <div className="panel-heading">
            <div>
              <h3>Attention required</h3>
              <p className="muted">Active maintenance requests</p>
            </div>
            <AlertTriangle size={18} className="warning-icon" />
          </div>

          {activeMaintenance.length === 0 ? (
            <p className="muted">No active maintenance requests.</p>
          ) : (
            activeMaintenance.slice(0, 4).map((request) => (
              <div className="alert-row" key={request.id}>
                <div className="alert-icon">
                  <Wrench size={17} />
                </div>
                <div>
                  <b>{request.item}</b>
                  <small>{request.issue}</small>
                </div>
                <StatusBadge status={request.status} />
              </div>
            ))
          )}

          <div className="scanner-mini">
            <div className="scanner-symbol">
              <RadioTower size={18} />
            </div>
            <div>
              <b>RFID scanner</b>
              <small>Sample scanner activity</small>
            </div>
            <span className="live-pill">
              <i /> Demo
            </span>
          </div>
        </article>
      </section>
    </div>
  );
}