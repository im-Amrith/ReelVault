import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Bell, Home, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings } from "lucide-react";
import { useStore } from "../store";
import { Logo } from "./ui";

const LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/search", label: "Discover", icon: Search },
  { to: "/reminders", label: "Reminders", icon: Bell, badge: true },
  { to: "/settings", label: "Settings", icon: Settings },
];

const COLLAPSE_KEY = "rv.sidebarCollapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function Layout() {
  const { user, pendingReminders, setAddReelOpen } = useStore();
  const [collapsed, setCollapsed] = useState(readCollapsed);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* storage unavailable: the choice just won't persist */
    }
  }, [collapsed]);
  const count = pendingReminders.length;
  const badge = count > 0 ? <span className="badge">{count > 99 ? "99+" : count}</span> : null;

  const links = LINKS.map(({ to, label, icon: Icon, end, badge: hasBadge }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
    >
      <Icon size={20} />
      <span className="nav-label">{label}</span>
      {hasBadge && badge}
    </NavLink>
  ));

  return (
    <div className={`shell${collapsed ? " collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand-row">
          <div className="brand">
            <Logo size={30} />
            <span className="brand-name">Reel <span>Vault</span></span>
          </div>
          <button
            className="collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        </div>
        <button
          className="btn btn-primary btn-block"
          onClick={() => setAddReelOpen(true)}
          title={collapsed ? "Save a reel" : undefined}
        >
          <Plus size={18} /> <span className="new-label">Save a reel</span>
        </button>
        <nav className="nav">{links}</nav>
        <div className="sidebar-foot">
          <div className="user-chip" title={collapsed ? user?.displayName ?? "" : undefined}>
            {user?.photoURL ? (
              <img className="avatar" src={user.photoURL} alt="" />
            ) : (
              <span className="avatar" />
            )}
            <div className="meta">
              <div className="name">{user?.displayName || "You"}</div>
              <div className="email">{user?.email}</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <div className="mobile-top">
          <div className="brand" style={{ padding: 0 }}>
            <Logo size={34} />
            <span className="brand-name">Reel <span>Vault</span></span>
          </div>
          <button className="icon-btn on" onClick={() => setAddReelOpen(true)} aria-label="Save a reel">
            <Plus size={20} />
          </button>
        </div>
        <Outlet />
      </main>

      <nav className="mobile-nav">{links}</nav>
    </div>
  );
}
