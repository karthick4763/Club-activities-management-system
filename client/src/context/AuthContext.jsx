import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);
const JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const [ssoError, setSsoError] = useState('');

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  const loginWithSso = useCallback(async (incomingToken) => {
    if (!incomingToken) {
      throw new Error('Missing SSO token.');
    }

    setSsoError('');

    // If backend sso_redirect already exchanged the encrypted token for a session JWT, verify it via /auth/me.
    if (JWT_PATTERN.test(incomingToken.trim())) {
      localStorage.setItem('token', incomingToken.trim());
      setToken(incomingToken.trim());
      try {
        const res = await axiosClient.get('/auth/me');
        if (res.data && res.data.user) {
          setUser(res.data.user);
          localStorage.setItem('user', JSON.stringify(res.data.user));
          return res.data.user;
        }
      } catch (err) {
        logout();
        const message = err.response?.data?.message || 'Invalid or expired SSO session token.';
        setSsoError(message);
        throw new Error(message);
      }
    }

    // Otherwise exchange the encrypted SSO token at POST /api/auth/sso.
    try {
      const res = await axiosClient.post('/auth/sso', { token: incomingToken.trim() });
      if (res.data?.success && res.data.token && res.data.user) {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
        setToken(res.data.token);
        setUser(res.data.user);
        return res.data.user;
      }
      throw new Error(res.data?.message || 'Single Sign-On authentication failed.');
    } catch (err) {
      logout();
      const message = err.response?.data?.message || err.message || 'Invalid or expired SSO token.';
      setSsoError(message);
      throw new Error(message);
    }
  }, [logout]);

  useEffect(() => {
    const initializeSession = async () => {
      const params = new URLSearchParams(window.location.search);
      const urlSsoToken = params.get('sso_token') || params.get('token');
      const urlSsoError = params.get('sso_error');

      if (urlSsoError) {
        setSsoError(urlSsoError);
        params.delete('sso_error');
        const nextSearch = params.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`
        );
      }

      if (urlSsoToken) {
        params.delete('sso_token');
        params.delete('token');
        const nextSearch = params.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`
        );

        try {
          await loginWithSso(urlSsoToken);
        } catch (err) {
          console.error('SSO initialization failed:', err.message);
        } finally {
          setLoading(false);
        }
        return;
      }

      const savedToken = localStorage.getItem('token');
      if (savedToken) {
        try {
          const res = await axiosClient.get('/auth/me');
          if (res.data && res.data.user) {
            setUser(res.data.user);
            localStorage.setItem('user', JSON.stringify(res.data.user));
          }
        } catch (err) {
          console.error('Session verification failed:', err);
          logout();
        }
      }
      setLoading(false);
    };

    initializeSession();
  }, [loginWithSso, logout]);

  const login = async (email, password) => {
    setSsoError('');
    const res = await axiosClient.post('/auth/login', { email, password });
    if (res.data.success) {
      const { token: authToken, user: authUser } = res.data;
      localStorage.setItem('token', authToken);
      localStorage.setItem('user', JSON.stringify(authUser));
      setToken(authToken);
      setUser(authUser);
      return authUser;
    }
    throw new Error(res.data.message || 'Login failed');
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const updated = { ...prev, ...updatedFields };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  const isAdmin = user?.role === 'ADMIN';
  const isCoordinator = user?.role === 'COORDINATOR';
  const isMember = user?.role === 'MEMBER';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        ssoError,
        clearSsoError: () => setSsoError(''),
        login,
        loginWithSso,
        logout,
        updateUser,
        isAdmin,
        isCoordinator,
        isMember,
        isAuthenticated: !!user
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
