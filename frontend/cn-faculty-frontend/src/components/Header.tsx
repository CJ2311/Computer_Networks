import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Menu, Search, User, Settings, ChevronDown } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import LogoutButton from "./LogoutButton";

export default function Header({ onMenu }: { onMenu: () => void }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [search, setSearch] = useState("");

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = search.trim();

    if (value) {
      navigate(`/inventory?search=${encodeURIComponent(value)}`);
      setProfileOpen(false);
      setNotificationsOpen(false);
    }
  }

  const closeMenus = () => {
    setProfileOpen(false);
    setNotificationsOpen(false);
  };

  return (
    <header className="topbar">
      <button
        className="icon-btn menu-btn"
        onClick={onMenu}
        aria-label="Open navigation"
      >
        <Menu />
      </button>

      <div className="crumb">
        Faculty Portal <span>/</span> <b>Inventory Management</b>
      </div>

      <div className="top-actions">
        <form className="top-search" onSubmit={handleSearch}>
          <Search size={16} />
          <input
            placeholder="Search inventory..."
            aria-label="Search inventory"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" onClick={() => setSearch("")}>
              Clear
            </button>
          )}
        </form>

        <div style={{ position: "relative" }}>
          <button
            className="icon-btn notification"
            aria-label="Notifications"
            onClick={() => {
              setNotificationsOpen(!notificationsOpen);
              setProfileOpen(false);
            }}
          >
            <Bell size={19} />
            <i />
          </button>

          {notificationsOpen && (
            <div style={menuStyle}>
              <b>Notifications</b>
              <p style={mutedStyle}>
                You are viewing demo notifications.
              </p>
              <hr />
              <p>Equipment inventory dashboard is ready.</p>
              <p>Remember to review pending maintenance records.</p>
              <button style={linkStyle} onClick={closeMenus}>
                Close
              </button>
            </div>
          )}
        </div>

        <div style={{ position: "relative" }}>
          <button
            type="button"
            className="profile"
            onClick={() => {
              setProfileOpen(!profileOpen);
              setNotificationsOpen(false);
            }}
            aria-expanded={profileOpen}
            style={{
              border: "none",
              background: "transparent",
              cursor: "pointer",
              textAlign: "left",
              font: "inherit",
              color: "inherit",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div className="avatar">FA</div>
            <div>
              <b>{user?.full_name || "Faculty Admin"}</b>
              <small>{user?.email || "Administrator"}</small>
            </div>
            <ChevronDown size={15} />
          </button>

          {profileOpen && (
            <div style={menuStyle}>
              <b>Account</b>
              <p style={mutedStyle}>
                {user?.email || "faculty@example.com"}
              </p>
              <hr />
              <button
                style={menuItemStyle}
                onClick={() => {
                  closeMenus();
                  navigate("/");
                }}
              >
                <User size={16} /> Faculty Dashboard
              </button>
              <button
                style={menuItemStyle}
                onClick={() => {
                  closeMenus();
                  navigate("/settings");
                }}
              >
                <Settings size={16} /> Settings
              </button>
              <hr />
              <LogoutButton />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

const menuStyle = {
  position: "absolute" as const,
  top: "calc(100% + 12px)",
  right: 0,
  width: "260px",
  padding: "16px",
  background: "#ffffff",
  color: "#1f2937",
  border: "1px solid #e5e7eb",
  borderRadius: "10px",
  boxShadow: "0 8px 25px rgba(0,0,0,0.12)",
  zIndex: 1000,
};

const mutedStyle = {
  color: "#6b7280",
  fontSize: "12px",
  margin: "6px 0",
};

const menuItemStyle = {
  display: "flex",
  alignItems: "center",
  gap: "9px",
  width: "100%",
  padding: "10px 0",
  border: "none",
  background: "transparent",
  cursor: "pointer",
  textAlign: "left" as const,
  color: "#374151",
};

const linkStyle = {
  border: "none",
  background: "transparent",
  color: "#2563eb",
  cursor: "pointer",
  padding: "8px 0",
  fontWeight: 600,
};
