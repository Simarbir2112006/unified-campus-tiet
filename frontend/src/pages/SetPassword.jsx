import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CircleAlert, Eye, EyeOff, LinkIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { APP_NAME, DISCLAIMER, LOGO_SRC } from "../brand";
import { PASSWORD_MIN } from "../utils/authValidation";
import { cn } from "@/lib/utils";
import { FlutedGlass } from "@/components/surfaces";
import { InlineAlert } from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Opened from an admin-issued link: /set-password#<single-use token>.
 * The token lives in the URL fragment, so it is never sent to a server
 * except in the set-password request itself. */
function SetPassword() {
  const { setPassword } = useAuth();
  const navigate = useNavigate();
  const [linkToken] = useState(() => window.location.hash.slice(1));
  const [password, setPasswordValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [shown, setShown] = useState(false);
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
    <div className="ui relative isolate min-h-dvh overflow-hidden bg-wine-950 text-cream-50">
      <FlutedGlass className="[--flute-mask:linear-gradient(180deg,black_0,black_18%,transparent_46%)]" />

      <main className="page-container flex min-h-dvh flex-col items-center justify-center gap-8 py-10 sm:py-16">
        <div className="flex items-center gap-3 motion-safe:animate-enter">
          <span className="grid shrink-0 place-items-center rounded-field bg-cream-50 p-1.5 shadow-2">
            <img src={LOGO_SRC} alt="" className="h-11 w-auto" width="54" height="44" />
          </span>
          <span className="font-display text-[22px] leading-tight font-semibold text-cream-50 [font-variation-settings:'opsz'_36]">
            {APP_NAME}
          </span>
        </div>

        <div className="w-full max-w-[480px] rounded-modal bg-cream-50 p-6 text-ink-900 shadow-3 motion-safe:animate-rise motion-safe:[animation-delay:100ms] sm:p-8">
          {!linkToken ? (
            <div className="flex flex-col items-start gap-4">
              <span className="grid size-12 place-items-center rounded-pill bg-danger/8 text-danger">
                <LinkIcon aria-hidden="true" className="size-5" />
              </span>
              <h1 className="font-display text-h3 font-semibold text-wine-900">This link is incomplete</h1>
              <InlineAlert tone="error">The set-password link is missing its code, so it can&apos;t be used.</InlineAlert>
              <p className="text-body text-ink-600">
                Ask an admin for a new link, then open it straight from the message. Links work once and expire after a while.
              </p>
            </div>
          ) : (
            <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
              <div className="flex flex-col gap-2">
                <h1 className="font-display text-h3 font-semibold text-wine-900">Set your password</h1>
                <p className="text-body text-ink-600">Choose a password for your account. You&apos;ll be signed in straight after.</p>
              </div>

              {error && <InlineAlert tone="error">{error}</InlineAlert>}

              <div className="flex flex-col gap-2">
                <Field id="set-password" label="New password">
                  <PasswordInput
                    shown={shown}
                    onToggle={() => setShown(!shown)}
                    value={password}
                    onChange={(e) => setPasswordValue(e.target.value)}
                    autoComplete="new-password"
                    maxLength={128}
                    aria-describedby="set-password-min"
                    required
                  />
                </Field>
                <p
                  id="set-password-min"
                  aria-live="polite"
                  className={cn("flex items-center gap-1.5 text-small", tooShort ? "font-medium text-danger" : "text-ink-600")}
                >
                  {tooShort && <CircleAlert aria-hidden="true" className="size-4 shrink-0" />}
                  {tooShort
                    ? `Too short: at least ${PASSWORD_MIN} characters (${PASSWORD_MIN - password.length} more)`
                    : `At least ${PASSWORD_MIN} characters.`}
                </p>
              </div>

              <Field id="set-password-confirm" label="Confirm password">
                <Input
                  type={shown ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  maxLength={128}
                  required
                />
              </Field>

              <Button type="submit" size="lg" className="mt-1 w-full" loading={saving}>
                {saving ? "Saving…" : "Set password and sign in"}
              </Button>
            </form>
          )}
        </div>

        <p className="max-w-[480px] text-center text-small text-cream-50/75">{DISCLAIMER}</p>
      </main>
    </div>
  );
}

/** Password input with a show/hide toggle inside it (same as the login page's). */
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

export default SetPassword;
