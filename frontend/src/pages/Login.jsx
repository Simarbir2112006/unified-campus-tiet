import { useEffect, useState, useMemo } from "react";
import { CircleAlert, CircleCheck, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { fetchGuestStatus } from "../api/auth";
import { STATUS_RETRY_MS, WAKE_HINT_DELAY_MS, guestButtonVisible } from "../lib/guest";
import { APP_NAME, DISCLAIMER, LOGO_SRC } from "../brand";
import { PASSWORD_MIN, isFacultyFormatEmail, isValidFullName } from "../utils/authValidation";
import { cn } from "@/lib/utils";
import { FlutedGlass } from "@/components/surfaces";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/patterns";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Simple client-side sanitizer to prevent XSS / malicious injection before sending
function sanitizeInput(str) {
  if (!str) return "";
  return str.replace(/<[^>]*>/g, "").replaceAll("\0", "").trim();
}

function calculatePasswordStrength(pass) {
  if (!pass) return { score: 0, label: "", tone: "" };
  let score = 0;
  if (pass.length >= 6) score += 1;
  if (pass.length >= 10) score += 1;
  if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score += 1;
  if (/[0-9]/.test(pass)) score += 1;
  if (/[^A-Za-z0-9]/.test(pass)) score += 1;

  if (score <= 2) return { score: 1, label: "Weak", tone: "bg-danger" };
  if (score <= 3) return { score: 2, label: "Fair", tone: "bg-warning" };
  if (score <= 4) return { score: 3, label: "Good", tone: "bg-info" };
  return { score: 4, label: "Strong", tone: "bg-success" };
}

function Login() {
  const { login, register, loginAsGuest, notice } = useAuth();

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

  // Guest access: the button appears only when the backend has it switched on.
  const [guestStatus, setGuestStatus] = useState(null);
  const [guestLoading, setGuestLoading] = useState(false);
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let retry;
    const hint = setTimeout(() => setWaking(true), WAKE_HINT_DELAY_MS);
    // Keep asking: a sleeping server can fail the first request, and giving up
    // would hide the guest button until a page reload.
    const check = () =>
      fetchGuestStatus()
        .then((status) => {
          if (cancelled) return;
          clearTimeout(hint);
          setWaking(false);
          setGuestStatus(status);
        })
        .catch(() => {
          if (!cancelled) retry = setTimeout(check, STATUS_RETRY_MS);
        });
    check();
    return () => {
      cancelled = true;
      clearTimeout(hint);
      clearTimeout(retry);
    };
  }, []);

  const handleGuest = async () => {
    setError("");
    setSuccessMsg("");
    setGuestLoading(true);
    const hint = setTimeout(() => setWaking(true), WAKE_HINT_DELAY_MS);
    try {
      await loginAsGuest();
    } catch (err) {
      setError(err.message || "Couldn't start a guest session. Please try again.");
    } finally {
      clearTimeout(hint);
      setWaking(false);
      setGuestLoading(false);
    }
  };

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
    const pass = loginPassword;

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
    const pass = regPassword;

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

  const switchTab = (tab) => {
    setActiveTab(tab);
    setError("");
    setSuccessMsg("");
  };
  const tooShort = regPassword && regPassword.length < PASSWORD_MIN;
  const regEmailValid = isThaparEmail(regEmail);

  return (
    <div className="ui relative isolate min-h-dvh overflow-hidden bg-wine-950 text-cream-50">
      <FlutedGlass className="[--flute-mask:linear-gradient(180deg,#000_0,#000_18%,transparent_46%)] lg:[--flute-mask:linear-gradient(90deg,#000_0%,#000_28%,transparent_60%)]" />

      <div className="page-container grid min-h-dvh gap-10 py-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center lg:gap-16 lg:py-16">
        {/* Brand column */}
        <div className="flex flex-col gap-6 lg:gap-8 lg:self-stretch lg:py-4">
          <div className="flex items-center gap-3 motion-safe:animate-enter">
            <span className="grid shrink-0 place-items-center rounded-field bg-cream-50 p-1.5 shadow-2">
              <img src={LOGO_SRC} alt="" className="h-11 w-auto" width="54" height="44" />
            </span>
            <span className="font-display text-[22px] leading-tight font-semibold text-cream-50 [font-variation-settings:'opsz'_36]">
              {APP_NAME}
            </span>
          </div>

          <div className="flex max-w-[34rem] flex-col gap-4 lg:my-auto">
            <h1 className="font-display text-[40px] leading-[1.05] font-semibold tracking-[-0.02em] text-cream-50 [font-variation-settings:'opsz'_144] motion-safe:animate-enter motion-safe:[animation-delay:60ms] sm:text-h1 lg:text-display">
              Your day at Thapar, <em className="font-normal text-rose-300">in one place.</em>
            </h1>
            <p className="max-w-[30rem] text-lead text-cream-50/85 motion-safe:animate-enter motion-safe:[animation-delay:120ms]">
              Your timetable and today&apos;s classes, faculty appointments, societies, the campus map and lost &amp; found.
            </p>
          </div>

          <p className="hidden max-w-[30rem] text-small text-cream-50/75 lg:block">{DISCLAIMER}</p>
        </div>

        {/* Form card */}
        <div className="w-full max-w-[480px] rounded-modal bg-cream-50 p-6 text-ink-900 shadow-3 motion-safe:animate-rise motion-safe:[animation-delay:100ms] sm:p-8">
          <Tabs value={activeTab} onValueChange={switchTab} className="flex flex-col gap-6">
            <TabsList className="w-full" aria-label="Sign in or create an account">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Create account</TabsTrigger>
            </TabsList>

            {notice && !error && <InlineAlert tone="info">{notice}</InlineAlert>}
            {error && <Notice tone="error">{error}</Notice>}
            {successMsg && <Notice tone="success">{successMsg}</Notice>}

            <TabsContent value="login" tabIndex={-1}>
              <form className="flex flex-col gap-5" onSubmit={handleLoginSubmit} noValidate>
                <fieldset>
                  <legend className="mb-2 text-small font-medium text-ink-900">Sign in as</legend>
                  <div className="grid grid-cols-2 gap-1 rounded-pill bg-blush-100 p-1">
                    {["student", "faculty"].map((role) => (
                      <label
                        key={role}
                        className={cn(
                          "relative flex min-h-11 items-center justify-center rounded-pill text-small font-semibold transition-colors",
                          "has-[:focus-visible]:shadow-[0_0_0_2px_var(--color-cream-50),0_0_0_4px_var(--color-burgundy-700)]",
                          loginRole === role ? "bg-white text-wine-900 shadow-1" : "text-ink-600 hover:text-wine-900"
                        )}
                      >
                        <input
                          type="radio"
                          name="login-role"
                          value={role}
                          checked={loginRole === role}
                          onChange={() => {
                            setLoginRole(role);
                            setError("");
                          }}
                          className="sr-only"
                        />
                        {role === "student" ? "Student" : "Faculty"}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <Field id="login-email" label={loginRole === "faculty" ? "Faculty email" : "Student email"} hint="Only @thapar.edu accounts can sign in.">
                  <Input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    autoComplete="username"
                    placeholder="name@thapar.edu"
                    maxLength={100}
                    required
                  />
                </Field>

                <Field id="login-password" label="Password">
                  <PasswordInput
                    shown={showLoginPassword}
                    onToggle={() => setShowLoginPassword(!showLoginPassword)}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </Field>

                <Button type="submit" size="lg" className="mt-1 w-full" loading={loading}>
                  {loading ? "Signing in…" : `Sign in as ${loginRole}`}
                </Button>

                <p className="text-center text-small text-ink-600">
                  New student?{" "}
                  <Button type="button" variant="link" className="text-small" onClick={() => switchTab("register")}>
                    Create an account
                  </Button>
                </p>
              </form>
            </TabsContent>

            <TabsContent value="register" tabIndex={-1}>
              <form className="flex flex-col gap-5" onSubmit={handleRegisterSubmit} noValidate>
                <Field id="reg-fullname" label="Full name">
                  <Input value={regFullName} onChange={(e) => setRegFullName(e.target.value)} autoComplete="name" maxLength={70} required />
                </Field>

                <Field
                  id="reg-email"
                  label="Thapar email"
                  hint="Only @thapar.edu addresses are accepted. Faculty accounts are created by an admin."
                  labelAside={
                    regEmail && (
                      <span className={cn("inline-flex items-center gap-1 text-caption font-semibold", regEmailValid ? "text-success" : "text-danger")}>
                        {regEmailValid ? <CircleCheck aria-hidden="true" className="size-3.5" /> : <CircleAlert aria-hidden="true" className="size-3.5" />}
                        {regEmailValid ? "@thapar.edu" : "Needs @thapar.edu"}
                      </span>
                    )
                  }
                >
                  <Input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="name@thapar.edu"
                    maxLength={100}
                    required
                  />
                </Field>

                <div className="flex flex-col gap-2">
                  <Field id="reg-password" label="Password">
                    <PasswordInput
                      shown={showRegPassword}
                      onToggle={() => setShowRegPassword(!showRegPassword)}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      autoComplete="new-password"
                      maxLength={128}
                      aria-describedby="reg-password-min"
                      required
                    />
                  </Field>
                  {/* Shown while typing, not only after submit */}
                  <p id="reg-password-min" className={cn("flex items-center gap-1.5 text-small", tooShort ? "font-medium text-danger" : "text-ink-600")}>
                    {tooShort && <CircleAlert aria-hidden="true" className="size-4 shrink-0" />}
                    {tooShort
                      ? `Too short: at least ${PASSWORD_MIN} characters (${PASSWORD_MIN - regPassword.length} more)`
                      : `At least ${PASSWORD_MIN} characters.`}
                  </p>
                  {regPassword && (
                    <div className="flex items-center gap-3">
                      <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
                        {[1, 2, 3, 4].map((step) => (
                          <span
                            key={step}
                            className={cn("h-1.5 rounded-pill transition-colors", step <= passwordStrength.score ? passwordStrength.tone : "bg-blush-200")}
                          />
                        ))}
                      </div>
                      <span className="text-small font-medium text-ink-900">Strength: {passwordStrength.label}</span>
                    </div>
                  )}
                </div>

                <Field id="reg-confirm-password" label="Confirm password">
                  <Input
                    type={showRegPassword ? "text" : "password"}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    maxLength={128}
                    required
                  />
                </Field>

                <Button type="submit" size="lg" className="mt-1 w-full" loading={loading}>
                  {loading ? "Creating account…" : "Create account"}
                </Button>

                <p className="text-center text-small text-ink-600">
                  Already registered?{" "}
                  <Button type="button" variant="link" className="text-small" onClick={() => switchTab("login")}>
                    Sign in
                  </Button>
                </p>
              </form>
            </TabsContent>
          </Tabs>

          {(guestButtonVisible(guestStatus) || waking) && (
            <div className="mt-6 flex flex-col gap-2 border-t border-border pt-6">
              {guestButtonVisible(guestStatus) && (
                <Button type="button" variant="secondary" size="lg" className="w-full" loading={guestLoading} disabled={loading} onClick={handleGuest}>
                  {guestLoading ? "Starting guest session…" : "Continue as guest"}
                </Button>
              )}
              <p className="text-center text-small text-ink-600" aria-live="polite">
                {waking ? "Waking up the server… This can take up to a minute." : "Browse everything read-only. No account needed."}
              </p>
            </div>
          )}
        </div>

        <p className="text-small text-cream-50/75 lg:hidden">{DISCLAIMER}</p>
      </div>
    </div>
  );
}

/** Form-level message: icon, text and tint, announced to screen readers. */
function Notice({ tone, children }) {
  const error = tone === "error";
  const Icon = error ? CircleAlert : CircleCheck;
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-field border px-4 py-3 text-small font-medium text-ink-900",
        error ? "border-danger/35 bg-danger/8" : "border-success/35 bg-success/8"
      )}
    >
      <Icon aria-hidden="true" className={cn("mt-px size-[18px] shrink-0", error ? "text-danger" : "text-success")} />
      <span>{children}</span>
    </div>
  );
}

/** Password input with a show/hide toggle inside it. */
function PasswordInput({ shown, onToggle, ...props }) {
  return (
    <div className="relative">
      <Input {...props} type={shown ? "text" : "password"} className="pr-14" />
      <button
        type="button"
        onClick={onToggle}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="focus-ring absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-pill text-ink-600 hover:text-wine-900"
      >
        {shown ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
      </button>
    </div>
  );
}

export default Login;
