import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { login as apiLogin, register as apiRegister, getCurrentUser } from "../api/auth";
import { DEVELOPER_CREDENTIALS } from "./authConstants";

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

  // Validate session on load
  useEffect(() => {
    async function verifySession() {
      const savedToken = localStorage.getItem("ucms_token");
      if (!savedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const currentUser = await getCurrentUser(savedToken);
        setUser(currentUser);
        setToken(savedToken);
        localStorage.setItem("ucms_user", JSON.stringify(currentUser));
      } catch {
        // Token expired or invalid
        localStorage.removeItem("ucms_token");
        localStorage.removeItem("ucms_user");
        setUser(null);
        setToken(null);
      } finally {
        setIsLoading(false);
      }
    }

    verifySession();
  }, []);

  const login = useCallback(async (email, password, role) => {
    const res = await apiLogin({ email, password, role });
    setToken(res.access_token);
    setUser(res.user);
    localStorage.setItem("ucms_token", res.access_token);
    localStorage.setItem("ucms_user", JSON.stringify(res.user));
    return res.user;
  }, []);

  const register = useCallback(async (fullName, email, password, role = "student") => {
    const res = await apiRegister({ full_name: fullName, email, password, role });
    setToken(res.access_token);
    setUser(res.user);
    localStorage.setItem("ucms_token", res.access_token);
    localStorage.setItem("ucms_user", JSON.stringify(res.user));
    return res.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("ucms_token");
    localStorage.removeItem("ucms_user");
    setUser(null);
    setToken(null);
  }, []);

  const loginAsDeveloper = useCallback(async () => {
    return login(DEVELOPER_CREDENTIALS.email, DEVELOPER_CREDENTIALS.password);
  }, [login]);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isLoading,
    login,
    register,
    logout,
    loginAsDeveloper,
    developerCredentials: DEVELOPER_CREDENTIALS,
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
