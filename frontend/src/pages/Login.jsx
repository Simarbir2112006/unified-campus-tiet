import { useState } from "react";
import { useAuth } from "../context/AuthContext";

function Login() {
  const { login, register, loginAsDeveloper, developerCredentials } = useAuth();

  const [activeTab, setActiveTab] = useState("login"); // "login" | "register"
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Sign In state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register state
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const isThaparEmail = (email) => {
    if (!email) return false;
    const clean = email.trim().toLowerCase();
    const parts = clean.split("@");
    return parts.length === 2 && Boolean(parts[0]) && parts[1] === "thapar.edu";
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const emailClean = loginEmail.trim().toLowerCase();
    if (!emailClean) {
      setError("Please enter your email address.");
      return;
    }

    if (!isThaparEmail(emailClean)) {
      setError("Only official @thapar.edu email addresses are permitted to log in.");
      return;
    }

    if (!loginPassword) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      await login(emailClean, loginPassword);
    } catch (err) {
      setError(err.message || "Failed to log in. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const nameClean = regFullName.trim();
    const emailClean = regEmail.trim().toLowerCase();

    if (!nameClean || nameClean.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }

    if (!isThaparEmail(emailClean)) {
      setError("Registration is restricted to official @thapar.edu email addresses only.");
      return;
    }

    if (!regPassword || regPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await register(nameClean, emailClean, regPassword);
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDeveloperLogin = async () => {
    setError("");
    setSuccessMsg("");
    setLoginEmail(developerCredentials.email);
    setLoginPassword(developerCredentials.password);
    setLoading(true);
    try {
      await loginAsDeveloper();
    } catch (err) {
      setError(err.message || "Developer login failed. Check backend connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-backdrop-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      <div className="auth-card-container">
        {/* BRAND HEADER */}
        <div className="auth-header">
          <div className="auth-brand-logo">
            <span className="brand-mark">U</span>
          </div>
          <h1>UNI CAMPUS</h1>
          <p className="auth-subtitle">Thapar Institute of Engineering &amp; Technology</p>
          <span className="badge auth-badge">
            <span className="badge-dot">●</span> OFFICIAL CAMPUS PORTAL
          </span>
        </div>

        {/* TAB CONTROLS */}
        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            className={`auth-tab ${activeTab === "login" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("login");
              setError("");
              setSuccessMsg("");
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab ${activeTab === "register" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("register");
              setError("");
              setSuccessMsg("");
            }}
          >
            Create Account
          </button>
        </div>

        {/* FEEDBACK BANNERS */}
        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            <span className="alert-icon">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="auth-alert auth-alert-success" role="alert">
            <span className="alert-icon">✓</span>
            <span>{successMsg}</span>
          </div>
        )}

        {/* SIGN IN FORM */}
        {activeTab === "login" && (
          <form className="auth-form" onSubmit={handleLoginSubmit}>
            <div className="form-group">
              <label htmlFor="login-email">Official Thapar Email</label>
              <div className="input-wrapper">
                <span className="input-icon">✉</span>
                <input
                  id="login-email"
                  type="email"
                  className="auth-input"
                  placeholder="rollnumber@thapar.edu"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
              <small className="field-hint">Must end with @thapar.edu</small>
            </div>

            <div className="form-group">
              <div className="label-row">
                <label htmlFor="login-password">Password</label>
                <button
                  type="button"
                  className="toggle-password-btn"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                >
                  {showLoginPassword ? "Hide" : "Show"}
                </button>
              </div>
              <div className="input-wrapper">
                <span className="input-icon">🔒</span>
                <input
                  id="login-password"
                  type={showLoginPassword ? "text" : "password"}
                  className="auth-input"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="primary-btn auth-submit-btn"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In to Campus System"}
            </button>

            {/* DEVELOPER TEST CREDENTIALS BOX */}
            <div className="dev-credentials-box">
              <div className="dev-box-header">
                <span className="dev-badge">🧪 Developer Testing Mode</span>
                <span className="dev-note">Instant test access</span>
              </div>
              <p className="dev-creds-text">
                Email: <strong>{developerCredentials.email}</strong>
                <br />
                Password: <strong>{developerCredentials.password}</strong>
              </p>
              <button
                type="button"
                className="dev-quick-btn"
                onClick={handleQuickDeveloperLogin}
                disabled={loading}
              >
                ⚡ Auto-Fill &amp; Login as Developer
              </button>
            </div>

            <div className="auth-footer-switch">
              <span>Don&apos;t have an account? </span>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setActiveTab("register");
                  setError("");
                }}
              >
                Create Account
              </button>
            </div>
          </form>
        )}

        {/* CREATE ACCOUNT FORM */}
        {activeTab === "register" && (
          <form className="auth-form" onSubmit={handleRegisterSubmit}>
            <div className="form-group">
              <label htmlFor="reg-fullname">Full Name</label>
              <div className="input-wrapper">
                <span className="input-icon">👤</span>
                <input
                  id="reg-fullname"
                  type="text"
                  className="auth-input"
                  placeholder="e.g. Gurkirat Singh"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reg-email">Official Thapar Email</label>
              <div className="input-wrapper">
                <span className="input-icon">✉</span>
                <input
                  id="reg-email"
                  type="email"
                  className="auth-input"
                  placeholder="student_be23@thapar.edu"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
                {regEmail && (
                  <span
                    className={`domain-indicator ${
                      isThaparEmail(regEmail) ? "valid" : "invalid"
                    }`}
                    title={
                      isThaparEmail(regEmail)
                        ? "Valid @thapar.edu email"
                        : "Must end with @thapar.edu"
                    }
                  >
                    {isThaparEmail(regEmail) ? "✓ @thapar.edu" : "✗ Needs @thapar.edu"}
                  </span>
                )}
              </div>
              <small className="field-hint">
                Only students and faculty with @thapar.edu email accounts can register.
              </small>
            </div>

            <div className="form-group">
              <div className="label-row">
                <label htmlFor="reg-password">Password</label>
                <button
                  type="button"
                  className="toggle-password-btn"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                >
                  {showRegPassword ? "Hide" : "Show"}
                </button>
              </div>
              <div className="input-wrapper">
                <span className="input-icon">🔒</span>
                <input
                  id="reg-password"
                  type={showRegPassword ? "text" : "password"}
                  className="auth-input"
                  placeholder="At least 6 characters"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reg-confirm-password">Confirm Password</label>
              <div className="input-wrapper">
                <span className="input-icon">🔒</span>
                <input
                  id="reg-confirm-password"
                  type={showRegPassword ? "text" : "password"}
                  className="auth-input"
                  placeholder="Re-enter your password"
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="primary-btn auth-submit-btn"
              disabled={loading}
            >
              {loading ? "Creating account..." : "Create Account & Enter System"}
            </button>

            <div className="auth-footer-switch">
              <span>Already have an account? </span>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setActiveTab("login");
                  setError("");
                }}
              >
                Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default Login;
