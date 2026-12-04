import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { login as apiLogin, register as apiRegister, refreshSession, setPasswordWithLink } from "../api/auth";

// Tokens live 24h; refreshing well inside that keeps an open tab signed in
// (the backend caps the whole session at 7 days from sign-in).
const REFRESH_INTERVAL_MS = 30 * 60 * 1000;

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("ucms_user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem("ucms_token") || null);
  const [isLoading, setIsLoading] = useState(true);

  const persistSession = useCallback((res) => {
    setToken(res.access_token);
    setUser(res.user);
    localStorage.setItem("ucms_token", res.access_token);
    localStorage.setItem("ucms_user", JSON.stringify(res.user));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("ucms_token");
    localStorage.removeItem("ucms_user");
    setUser(null);
    setToken(null);
  }, []);

  // Validate (and renew) the saved session on load
  useEffect(() => {
    async function verifySession() {
      const savedToken = localStorage.getItem("ucms_token");
      if (!savedToken) {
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
  }, [persistSession, logout]);

  // Keep an open tab's token fresh; sign out only when the server says the session is over.
  useEffect(() => {
    if (!token) return undefined;
    const id = setInterval(() => {
      refreshSession(token)
        .then((res) => (res ? persistSession(res) : logout()))
        .catch(() => {});
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [token, persistSession, logout]);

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
    isLoading,
    login,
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
