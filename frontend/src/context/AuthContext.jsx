import React, { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "../api/client";
import i18n from "../i18n";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadMe = async () => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get("/auth/me");
      setUser(res.user);
      setPermissions(res.permissions || []);
    } catch {
      setToken("");
      setUser(null);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMe();
    const onUnauth = () => {
      setUser(null);
      setPermissions([]);
    };
    window.addEventListener("cocosmart-unauthorized", onUnauth);
    return () => window.removeEventListener("cocosmart-unauthorized", onUnauth);
  }, []);

  const login = async (username, password) => {
    const res = await api.post("/auth/login", { username, password });
    setToken(res.access_token);
    setUser(res.user);
    setPermissions(res.permissions || []);
    if (res.user?.preferred_language && !localStorage.getItem("cocosmart_lang")) {
      i18n.changeLanguage(res.user.preferred_language);
    }
    return res;
  };

  const logout = () => {
    setToken("");
    setUser(null);
    setPermissions([]);
  };

  const hasPermission = (perm) => permissions.includes(perm);

  return (
    <AuthContext.Provider value={{ user, permissions, loading, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
