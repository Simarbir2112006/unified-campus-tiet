import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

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
        >
          <span className="brand-mark">U</span>

          <span className="brand-text">
            <strong>UNI CAMPUS</strong>
            <small>Your Digital Campus Companion</small>
          </span>
        </NavLink>


        {/* DESKTOP NAVIGATION */}
        <nav className={`nav-links ${menuOpen ? "open" : ""}`}>

          <NavLink
            to="/"
            end
            onClick={closeMenu}
          >
            Home
          </NavLink>

          <NavLink
            to="/lost-found"
            onClick={closeMenu}
          >
            Lost &amp; Found
          </NavLink>

          <NavLink
            to="/societies"
            onClick={closeMenu}
          >
            Societies
          </NavLink>

          <NavLink
            to="/campus-map"
            onClick={closeMenu}
          >
            Campus Map
          </NavLink>

          <NavLink
            to="/professors"
            onClick={closeMenu}
          >
            Professors
          </NavLink>

          <NavLink
            to="/calendar"
            onClick={closeMenu}
          >
            Calendar
          </NavLink>

          <NavLink
            to="/campus-info"
            onClick={closeMenu}
          >
            Campus Info
          </NavLink>

          {/* MOBILE ONLY USER BAR */}
          {user && (
            <div className="mobile-user-row">
              <div className="mobile-user-details">
                <span className="mobile-user-name">{user.full_name}</span>
                <span className="mobile-user-role">
                  {user.is_developer ? "🧪 Developer" : user.email}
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


        {/* AUTH USER BADGE & LOGOUT */}
        {user ? (
          <div className="nav-auth-section">
            <div className="nav-user-chip" title={`Signed in as ${user.email}`}>
              <div className="nav-avatar">
                {user.full_name ? user.full_name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="nav-user-text">
                <span className="nav-user-name">{user.full_name}</span>
                {user.is_developer ? (
                  <span className="nav-dev-badge">Dev</span>
                ) : (
                  <span className="nav-email-tag">{user.email}</span>
                )}
              </div>
            </div>

            <button
              type="button"
              className="nav-logout-btn"
              onClick={handleLogout}
              title="Logout from campus portal"
            >
              Logout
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
