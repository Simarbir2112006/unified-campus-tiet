import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { login as apiLogin, register as apiRegister, guestLogin, refreshSession, setPasswordWithLink } from "../api/auth";
import { clearSaved, dropLegacy } from "../lib/userStorage";
import { GUEST_ENDED, isGuest, tokenExpiresAt } from "../lib/guest";

// Tokens live 24h; refreshing well inside that keeps an open tab signed in
// (the backend caps the whole session at 7 days from sign-in).
const REFRESH_INTERVAL_MS = 30 * 60 * 1000;

// setTimeout fires at once past this delay (about 24.8 days).
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

function readSavedUser() {
  try {
    const savedUser = localStorage.getItem("ucms_user");
    return savedUser ? JSON.parse(savedUser) : null;
  } catch {
    return null;
  }
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSavedUser);
  const [token, setToken] = useState(() => localStorage.getItem("ucms_token") || null);
  const [isLoading, setIsLoading] = useState(true);
  // One-off message for the sign-in page, e.g. "Your guest session ended".
  const [notice, setNotice] = useState("");

  const persistSession = useCallback((res) => {
    setNotice("");
    setToken(res.access_token);
    setUser(res.user);
    localStorage.setItem("ucms_token", res.access_token);
    localStorage.setItem("ucms_user", JSON.stringify(res.user));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("ucms_token");
    localStorage.removeItem("ucms_user");
    clearSaved();
    setUser(null);
    setToken(null);
  }, []);

  const endGuestSession = useCallback(() => {
    logout();
    setNotice(GUEST_ENDED);
  }, [logout]);

  // Validate (and renew) the saved session on load
  useEffect(() => {
    dropLegacy();
    async function verifySession() {
      const savedToken = localStorage.getItem("ucms_token");
      if (!savedToken) {
        setIsLoading(false);
        return;
      }

      // Guests never refresh: the token is kept until it expires.
      if (isGuest(readSavedUser())) {
        if ((tokenExpiresAt(savedToken) ?? 0) <= Date.now()) endGuestSession();
        setIsLoading(false);
        return;
      }

      try {
        const res = await refreshSession(savedToken);
        if (res) persistSession(res);
        else logout();
      } catch {
        // Backend unreachable or errored: same as before, start signed out
        logout();
      } finally {
        setIsLoading(false);
      }
    }

    verifySession();
  }, [persistSession, logout, endGuestSession]);

  // Keep an open tab's token fresh; sign out only when the server says the session is over.
  useEffect(() => {
    if (!token || isGuest(user)) return undefined;
    const id = setInterval(() => {
      refreshSession(token)
        .then((res) => (res ? persistSession(res) : logout()))
        .catch(() => {});
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [token, user, persistSession, logout]);

  // A guest session ends at token expiry, or on any 401 from the API.
  useEffect(() => {
    if (!token || !isGuest(user)) return undefined;
    const delay = Math.min(Math.max(0, (tokenExpiresAt(token) ?? 0) - Date.now()), MAX_TIMEOUT_MS);
    const timer = setTimeout(endGuestSession, delay);
    // The API modules call fetch directly (no shared client), so the 401 check
    // wraps fetch, and only while a guest is signed in.
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await originalFetch.apply(window, args);
      if (response.status === 401) endGuestSession();
      return response;
    };
    return () => {
      clearTimeout(timer);
      window.fetch = originalFetch;
    };
  }, [token, user, endGuestSession]);

  const loginAsGuest = useCallback(async () => {
    const res = await guestLogin();
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const login = useCallback(async (email, password, role) => {
    const res = await apiLogin({ email, password, role });
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const register = useCallback(async (fullName, email, password, role = "student") => {
    const res = await apiRegister({ full_name: fullName, email, password, role });
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const setPassword = useCallback(async (linkToken, password) => {
    const res = await setPasswordWithLink({ token: linkToken, password });
    persistSession(res);
    return res.user;
  }, [persistSession]);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isGuest: isGuest(user),
    isLoading,
    notice,
    login,
    loginAsGuest,
    register,
    setPassword,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
