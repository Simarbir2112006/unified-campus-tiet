import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NotificationBell from "./NotificationBell";
import { APP_NAME, LOGO_SRC } from "../brand";

function roleLabel(role) {
  if (!role) return "Student";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const handleLogout = () => {
    closeMenu();
    logout();
  };

  return (
    <header className="site-header">
      <div className="container navbar">

        {/* LOGO */}
        <NavLink
          to="/"
          className="brand"
          onClick={closeMenu}
          title={APP_NAME}
        >
          <img className="brand-mark brand-logo" src={LOGO_SRC} alt="" />

          <span className="brand-text">
            <strong>{APP_NAME}</strong>
            <small>Your Digital Campus Companion</small>
          </span>
        </NavLink>


        {/* DESKTOP NAVIGATION */}
        <nav className={`nav-links ${menuOpen ? "open" : ""}`} aria-label="Main Navigation">

          <NavLink
            to="/"
            end
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Home
          </NavLink>

          <NavLink
            to="/lost-found"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Lost &amp; Found
          </NavLink>

          <NavLink
            to="/societies"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Societies
          </NavLink>

          <NavLink
            to="/map"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Campus Map
          </NavLink>

          <NavLink
            to="/faculty"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Professors
          </NavLink>

          <NavLink
            to="/schedule"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Timetable
          </NavLink>

          <NavLink
            to="/calendar"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Calendar
          </NavLink>

          <NavLink
            to="/campus-info"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Campus Info
          </NavLink>

          {user && (
            <NavLink
              to="/appointments"
              onClick={closeMenu}
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              My Appointments
            </NavLink>
          )}

          {user && user.role === "faculty" && (
            <NavLink
              to="/requests"
              onClick={closeMenu}
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              Requests
            </NavLink>
          )}

          {user && user.role === "admin" && (
            <NavLink
              to="/admin"
              onClick={closeMenu}
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              Admin
            </NavLink>
          )}

          {/* MOBILE ONLY USER BAR */}
          {user && (
            <div className="mobile-user-row">
              <div className="mobile-user-avatar">
                {user.full_name ? user.full_name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="mobile-user-details">
                <span className="mobile-user-name">{user.full_name}</span>
                <span className="mobile-user-role">
                  <span className={`mobile-role-tag ${user.role}`}>
                    {roleLabel(user.role)}
                  </span>
                  {" · "}
                  {user.email}
                </span>
              </div>
              <button
                type="button"
                className="mobile-logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          )}

        </nav>


        {/* AUTH USER PROFILE CHIP & LOGOUT */}
        {user ? (
          <div className="nav-auth-section">
            <NotificationBell />
            <div className="nav-user-chip" title={`Logged in as ${user.email}`}>
              <div className="nav-avatar">
                {user.full_name ? user.full_name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="nav-user-text">
                <span className="nav-user-name">{user.full_name}</span>
                <span className={`nav-role-badge ${user.role}`}>
                  {roleLabel(user.role)}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="nav-logout-btn"
              onClick={handleLogout}
              title="Logout from campus portal"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        ) : null}


        {/* MOBILE MENU TOGGLE */}
        <button
          className={`menu-toggle ${menuOpen ? "active" : ""}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

      </div>
    </header>
  );
}

export default Navbar;
