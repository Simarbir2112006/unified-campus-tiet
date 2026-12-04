import { useState, useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import { APP_NAME, DISCLAIMER, LOGO_SRC } from "../brand";
import { PASSWORD_MIN, isFacultyFormatEmail, isValidFullName } from "../utils/authValidation";

// Simple client-side sanitizer to prevent XSS / malicious injection before sending
function sanitizeInput(str) {
  if (!str) return "";
  return str.replace(/<[^>]*>/g, "").replaceAll("\0", "").trim();
}

function calculatePasswordStrength(pass) {
  if (!pass) return { score: 0, label: "", color: "" };
  let score = 0;
  if (pass.length >= 6) score += 1;
  if (pass.length >= 10) score += 1;
  if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score += 1;
  if (/[0-9]/.test(pass)) score += 1;
  if (/[^A-Za-z0-9]/.test(pass)) score += 1;

  if (score <= 2) return { score: 1, label: "Weak", color: "#ef4444" };
  if (score <= 3) return { score: 2, label: "Fair", color: "#f59e0b" };
  if (score <= 4) return { score: 3, label: "Good", color: "#3b82f6" };
  return { score: 4, label: "Strong", color: "#10b981" };
}

function Login() {
  const { login, register } = useAuth();

  const [activeTab, setActiveTab] = useState("login"); // "login" | "register"
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Sign In state
  const [loginRole, setLoginRole] = useState("student"); // "student" | "faculty"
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
    const pattern = /^[a-zA-Z0-9_.+-]+@thapar\.edu$/;
    return pattern.test(clean);
  };

  const passwordStrength = useMemo(
    () => calculatePasswordStrength(regPassword),
    [regPassword]
  );

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const emailClean = sanitizeInput(loginEmail).toLowerCase();
    const pass = loginPassword.trim();

    // Prevent malicious payload injection
    if (/[<>'";]|--|\/\*/.test(emailClean)) {
      setError("Invalid characters detected in email.");
      return;
    }

    if (!emailClean) {
      setError("Please enter your official Thapar email.");
      return;
    }

    if (!isThaparEmail(emailClean)) {
      setError("Only official @thapar.edu email accounts are permitted to log in.");
      return;
    }

    if (!pass) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      await login(emailClean, pass, loginRole);
    } catch (err) {
      setError(err.message || "Authentication failed. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const nameClean = sanitizeInput(regFullName);
    const emailClean = sanitizeInput(regEmail).toLowerCase();
    const pass = regPassword.trim();

    // Injection protection
    if (/[<>'";]|--|\/\*/.test(emailClean) || /[<>{}[\];/\\]/.test(nameClean)) {
      setError("Potentially unsafe characters detected. Please check your inputs.");
      return;
    }

    if (!isValidFullName(nameClean)) {
      setError("Please enter your full name: letters, spaces, apostrophes, dots and hyphens (2-70 characters).");
      return;
    }

    if (!isThaparEmail(emailClean)) {
      setError("Registration is restricted to official @thapar.edu emails only.");
      return;
    }

    if (isFacultyFormatEmail(emailClean)) {
      setError("Faculty accounts are created by an admin.");
      return;
    }

    if (pass.length < PASSWORD_MIN) {
      setError(`Password must be at least ${PASSWORD_MIN} characters long.`);
      return;
    }

    if (pass.length > 128) {
      setError("Password cannot exceed 128 characters.");
      return;
    }

    if (pass !== regConfirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    setLoading(true);
    try {
      await register(nameClean, emailClean, pass);
    } catch (err) {
      setError(err.message || "Account creation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* GLOWING AMBIENT BACKGROUND ORBS */}
      <div className="auth-backdrop-shapes" aria-hidden="true">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
      </div>

      <div className="auth-card-container">
        {/* BRAND HEADER */}
        <header className="auth-header">
          <div className="auth-brand-logo">
            <img className="brand-mark brand-logo" src={LOGO_SRC} alt="" />
          </div>
          <h1>{APP_NAME}</h1>
          <p className="auth-subtitle">Thapar Institute of Engineering &amp; Technology</p>
          <div className="auth-badge-wrapper">
            <span className="badge auth-badge">
              <span className="badge-pulse-dot"></span>
              THAPAR CAMPUS PORTAL
            </span>
          </div>
        </header>

        {/* TAB SWITCHER */}
        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "login"}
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
            role="tab"
            aria-selected={activeTab === "register"}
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

        {/* FEEDBACK NOTICES */}
        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            <svg
              className="alert-svg-icon"
              viewBox="0 0 20 20"
              fill="currentColor"
              width="18"
              height="18"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
                clipRule="evenodd"
              />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="auth-alert auth-alert-success" role="alert">
            <svg
              className="alert-svg-icon"
              viewBox="0 0 20 20"
              fill="currentColor"
              width="18"
              height="18"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM13.78 8.22a.75.75 0 00-1.06-1.06L9 10.94l-1.72-1.72a.75.75 0 10-1.06 1.06l2.25 2.25a.75.75 0 001.06 0l4.25-4.25z"
                clipRule="evenodd"
              />
            </svg>
            <span>{successMsg}</span>
          </div>
        )}

        {/* SIGN IN FORM */}
        {activeTab === "login" && (
          <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
            <div className="role-selector-group">
              <span className="role-selector-label">Select Login Portal</span>
              <div className="role-selector" role="radiogroup" aria-label="Login account type">
                <button
                  type="button"
                  role="radio"
                  aria-checked={loginRole === "student"}
                  className={`role-option ${loginRole === "student" ? "active" : ""}`}
                  onClick={() => {
                    setLoginRole("student");
                    setError("");
                  }}
                >
                  <span className="role-icon" aria-hidden="true"></span>
                  <span>Student Login</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={loginRole === "faculty"}
                  className={`role-option ${loginRole === "faculty" ? "active" : ""}`}
                  onClick={() => {
                    setLoginRole("faculty");
                    setError("");
                  }}
                >
                  <span className="role-icon" aria-hidden="true"></span>
                  <span>Faculty Login</span>
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-email">
                {loginRole === "faculty" ? "Official Faculty Thapar Email" : "Official Student Thapar Email"}
              </label>
              <div className="input-wrapper">
                {!loginEmail && (
                  <svg
                    className="input-svg-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M2.5 5.5A2 2 0 014.5 3.5h11a2 2 0 012 2v9a2 2 0 01-2 2h-11a2 2 0 01-2-2v-9z" />
                    <path d="M3 6l7 5 7-5" />
                  </svg>
                )}
                <input
                  id="login-email"
                  type="email"
                  className={`auth-input ${!loginEmail ? "with-icon" : ""}`}
                  placeholder=""
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  autoComplete="username"
                  maxLength={100}
                  required
                />
              </div>
              <small className="field-hint">
                <span className="hint-shield">🛡️</span> Only authorized @thapar.edu emails can sign in
              </small>
            </div>

            <div className="form-group">
              <div className="label-row">
                <label htmlFor="login-password">Password</label>
                <button
                  type="button"
                  className="toggle-password-btn"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  aria-label={showLoginPassword ? "Hide password" : "Show password"}
                >
                  {showLoginPassword ? "Hide" : "Show"}
                </button>
              </div>
              <div className="input-wrapper">
                {!loginPassword && (
                  <svg
                    className="input-svg-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <rect x="4" y="8.5" width="12" height="9" rx="2" />
                    <path d="M7 8.5V6a3 3 0 116 0v2.5" />
                  </svg>
                )}
                <input
                  id="login-password"
                  type={showLoginPassword ? "text" : "password"}
                  className={`auth-input ${!loginPassword ? "with-icon" : ""}`}
                  placeholder=""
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
              {loading ? (
                <span className="btn-loading-flex">
                  <span className="btn-spinner"></span> Signing in...
                </span>
              ) : (
                `Sign In as ${loginRole === "faculty" ? "Faculty" : "Student"}`
              )}
            </button>

            <div className="auth-footer-switch">
              <span>New student or faculty? </span>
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
          <form className="auth-form" onSubmit={handleRegisterSubmit} noValidate>

            <div className="form-group">
              <label htmlFor="reg-fullname">Full Name</label>
              <div className="input-wrapper">
                {!regFullName && (
                  <svg
                    className="input-svg-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M10 10a4 4 0 100-8 4 4 0 000 8z" />
                    <path d="M3 18v-1a6 6 0 0112 0v1" />
                  </svg>
                )}
                <input
                  id="reg-fullname"
                  type="text"
                  className={`auth-input ${!regFullName ? "with-icon" : ""}`}
                  placeholder=""
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  autoComplete="name"
                  maxLength={70}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reg-email">Official Thapar Email</label>
              <div className="input-wrapper">
                {!regEmail && (
                  <svg
                    className="input-svg-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M2.5 5.5A2 2 0 014.5 3.5h11a2 2 0 012 2v9a2 2 0 01-2 2h-11a2 2 0 01-2-2v-9z" />
                    <path d="M3 6l7 5 7-5" />
                  </svg>
                )}
                <input
                  id="reg-email"
                  type="email"
                  className={`auth-input ${!regEmail ? "with-icon" : ""}`}
                  placeholder=""
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  autoComplete="email"
                  maxLength={100}
                  required
                />
                {regEmail && (
                  <span
                    className={`domain-indicator ${
                      isThaparEmail(regEmail) ? "valid" : "invalid"
                    }`}
                  >
                    {isThaparEmail(regEmail) ? " @thapar.edu" : "Needs @thapar.edu"}
                  </span>
                )}
              </div>
              <small className="field-hint">
                Strictly enforced: only valid @thapar.edu addresses are accepted.
              </small>
            </div>

            <div className="form-group">
              <div className="label-row">
                <label htmlFor="reg-password">Password</label>
                <button
                  type="button"
                  className="toggle-password-btn"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  aria-label={showRegPassword ? "Hide password" : "Show password"}
                >
                  {showRegPassword ? "Hide" : "Show"}
                </button>
              </div>
              <div className="input-wrapper">
                {!regPassword && (
                  <svg
                    className="input-svg-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <rect x="4" y="8.5" width="12" height="9" rx="2" />
                    <path d="M7 8.5V6a3 3 0 116 0v2.5" />
                  </svg>
                )}
                <input
                  id="reg-password"
                  type={showRegPassword ? "text" : "password"}
                  className={`auth-input ${!regPassword ? "with-icon" : ""}`}
                  placeholder=""
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  autoComplete="new-password"
                  maxLength={128}
                  aria-describedby="reg-password-min"
                  required
                />
              </div>

              {/* Shown while typing, not only after submit */}
              <small id="reg-password-min" className="field-hint" aria-live="polite">
                {regPassword && regPassword.trim().length < PASSWORD_MIN ? (
                  <span className="field-hint-error">
                    <svg viewBox="0 0 20 20" fill="currentColor" width="13" height="13" aria-hidden="true">
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Too short: at least {PASSWORD_MIN} characters ({PASSWORD_MIN - regPassword.trim().length} more)
                  </span>
                ) : (
                  `At least ${PASSWORD_MIN} characters.`
                )}
              </small>

              {/* LIVE PASSWORD STRENGTH METER */}
              {regPassword && (
                <div className="password-meter-container">
                  <div className="password-meter-bar">
                    <div
                      className="password-meter-fill"
                      style={{
                        width: `${(passwordStrength.score / 4) * 100}%`,
                        backgroundColor: passwordStrength.color,
                      }}
                    ></div>
                  </div>
                  <span
                    className="password-meter-label"
                    style={{ color: passwordStrength.color }}
                  >
                    Strength: {passwordStrength.label}
                  </span>
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="reg-confirm-password">Confirm Password</label>
              <div className="input-wrapper">
                {!regConfirmPassword && (
                  <svg
                    className="input-svg-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <rect x="4" y="8.5" width="12" height="9" rx="2" />
                    <path d="M7 8.5V6a3 3 0 116 0v2.5" />
                  </svg>
                )}
                <input
                  id="reg-confirm-password"
                  type={showRegPassword ? "text" : "password"}
                  className={`auth-input ${!regConfirmPassword ? "with-icon" : ""}`}
                  placeholder=""
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  maxLength={128}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="primary-btn auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <span className="btn-loading-flex">
                  <span className="btn-spinner"></span> Creating account...
                </span>
              ) : (
                "Create Account & Enter System"
              )}
            </button>

            <div className="auth-footer-switch">
              <span>Already registered with Thapar? </span>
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
        <p className="auth-disclaimer">{DISCLAIMER}</p>
      </div>
    </div>
  );
}

export default Login;
