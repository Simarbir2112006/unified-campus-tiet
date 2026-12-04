import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { APP_NAME, LOGO_SRC } from "../brand";
import { PASSWORD_MIN } from "../utils/authValidation";

/** Opened from an admin-issued link: /set-password#<single-use token>.
 * The token lives in the URL fragment, so it is never sent to a server
 * except in the set-password request itself. */
function SetPassword() {
  const { setPassword } = useAuth();
  const navigate = useNavigate();
  const [linkToken] = useState(() => window.location.hash.slice(1));
  const [password, setPasswordValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Drop the token from the address bar and history once it is in memory.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const tooShort = password.length > 0 && password.length < PASSWORD_MIN;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < PASSWORD_MIN) return setError(`Password must be at least ${PASSWORD_MIN} characters long.`);
    if (password !== confirm) return setError("The two passwords do not match.");
    setSaving(true);
    try {
      const user = await setPassword(linkToken, password);
      navigate(user.role === "faculty" ? "/requests" : "/", { replace: true });
    } catch (err) {
      setError(err.message || "Could not set your password.");
      setSaving(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card-container">
        <header className="auth-header">
          <div className="auth-brand-logo">
            <img className="brand-mark brand-logo" src={LOGO_SRC} alt="" />
          </div>
          <h1>{APP_NAME}</h1>
          <p className="auth-subtitle">Set your password</p>
        </header>

        {!linkToken ? (
          <div className="auth-alert auth-alert-error" role="alert">
            <span>This link is incomplete. Ask an admin for a new one.</span>
          </div>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="auth-alert auth-alert-error" role="alert">
                <span>{error}</span>
              </div>
            )}
            <div className="form-group">
              <label htmlFor="set-password">New password</label>
              <div className="input-wrapper">
                <input
                  id="set-password"
                  type="password"
                  className="auth-input"
                  value={password}
                  onChange={(e) => setPasswordValue(e.target.value)}
                  autoComplete="new-password"
                  maxLength={128}
                  aria-describedby="set-password-min"
                  required
                />
              </div>
              <small id="set-password-min" className="field-hint" aria-live="polite">
                {tooShort ? (
                  <span className="field-hint-error">
                    Too short: at least {PASSWORD_MIN} characters ({PASSWORD_MIN - password.length} more)
                  </span>
                ) : (
                  `At least ${PASSWORD_MIN} characters.`
                )}
              </small>
            </div>
            <div className="form-group">
              <label htmlFor="set-password-confirm">Confirm password</label>
              <div className="input-wrapper">
                <input
                  id="set-password-confirm"
                  type="password"
                  className="auth-input"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  maxLength={128}
                  required
                />
              </div>
            </div>
            <button type="submit" className="primary-btn auth-submit-btn" disabled={saving}>
              {saving ? "Saving…" : "Set password and sign in"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default SetPassword;
