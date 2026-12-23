// Guest mode rules shared by the UI. The backend enforces read-only access;
// these only decide what the UI shows.

export const GUEST_READ_ONLY = "Guests have read-only access. Sign in to do this.";
export const GUEST_ENDED = "Your guest session ended. Sign in, or continue as a guest again.";
export const SESSION_ENDED = "Your session ended. Please sign in again.";
// How often the sign-in page asks again when the server didn't answer.
export const STATUS_RETRY_MS = 4000;
export const BANNER_DISMISSED_KEY = "ucms_guest_banner_dismissed";
// Render's free tier can take 30-60 s to wake; say so once a request is slow.
export const WAKE_HINT_DELAY_MS = 3000;

export const isGuest = (user) => user?.role === "guest";

/** The "Continue as guest" button shows only when the backend says guest login is on. */
export const guestButtonVisible = (status) => status?.enabled === true;

/** The banner shows to guests until dismissed for this browser session. */
export const guestBannerVisible = (user, storage) => isGuest(user) && storage.getItem(BANNER_DISMISSED_KEY) !== "1";

/** Booking: guests get a disabled "Sign in to book" control and never send a request. */
export const bookingAction = (user) => (isGuest(user) ? "sign-in" : "book");

/** A JWT's expiry in epoch ms, or null when the token cannot be read. */
export function tokenExpiresAt(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const exp = JSON.parse(atob(part)).exp;
    return Number.isFinite(exp) ? exp * 1000 : null;
  } catch {
    return null;
  }
}
