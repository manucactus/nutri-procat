import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.js';
import { useTheme } from './ThemeContext.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { hydrateFromServer } = useTheme();
  const [user, setUser] = useState(null);
  const [pendingResetRequests, setPendingResetRequests] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiRequest('/auth/me');
      if (data.authenticated) {
        setUser(data.user);
        setPendingResetRequests(data.pendingResetRequests || 0);
        hydrateFromServer(data.preferences);
      } else {
        setUser(null);
        setPendingResetRequests(0);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  async function login({ username, password, remember }) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { username, password, remember },
    });
    setUser(data.user);
    hydrateFromServer(data.preferences);
    await refreshMe();
    return data;
  }

  async function logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setPendingResetRequests(0);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        pendingResetRequests,
        setPendingResetRequests,
        refreshMe,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
