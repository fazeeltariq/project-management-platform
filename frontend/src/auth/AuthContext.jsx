import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { setUnauthorizedHandler } from "../api/client.js";
import { authService } from "../services/authService.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const clearSession = useCallback(() => setUser(null), []);

  const loadProfile = useCallback(async () => {
    const profile = await authService.profile();
    setUser(profile);
    return profile;
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    loadProfile().catch(clearSession).finally(() => setIsBootstrapping(false));
    return () => setUnauthorizedHandler(null);
  }, [clearSession, loadProfile]);

  const login = useCallback(async (input) => {
    const response = await authService.login(input);
    await loadProfile();
    return response;
  }, [loadProfile]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    isBootstrapping,
    login,
    logout,
    register: authService.register,
    refreshProfile: loadProfile,
  }), [user, isBootstrapping, login, logout, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
