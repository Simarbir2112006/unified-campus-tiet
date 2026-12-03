import { Link } from "react-router-dom";
import { APP_NAME, DISCLAIMER, LOGO_SRC } from "../brand";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">

        {/* BRAND */}
        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            <img className="footer-logo-mark brand-logo" src={LOGO_SRC} alt="" />

            <span>
              <strong>{APP_NAME}</strong>
              <small>Your Digital Campus Companion</small>
            </span>
          </Link>

          <p>
            A unified digital platform designed to make
            campus life simpler, smarter and more connected.
          </p>
        </div>


        {/* CAMPUS */}
        <div className="footer-column">
          <h3>Campus</h3>

          <Link to="/map">Campus Map</Link>
          <Link to="/campus-info">Campus Info</Link>
          <Link to="/faculty">Professors</Link>
          <Link to="/calendar">Academic Calendar</Link>
        </div>


        {/* COMMUNITY */}
        <div className="footer-column">
          <h3>Community</h3>

          <Link to="/societies">Societies</Link>
          <Link to="/lost-found">Lost &amp; Found</Link>
        </div>


        {/* PROJECT */}
        <div className="footer-column">
          <h3>{APP_NAME}</h3>

          <p>
            Your digital companion for everyday
            university life.
          </p>

          <span className="footer-status">
            ● Campus Portal
          </span>
        </div>

      </div>


      <div className="container footer-bottom">

        <span>
          © {new Date().getFullYear()} {APP_NAME}
        </span>

        <span>{DISCLAIMER}</span>

      </div>
    </footer>
  );
}

export default Footer;