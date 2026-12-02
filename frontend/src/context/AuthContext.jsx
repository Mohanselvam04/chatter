import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('chatter_token') || null);
  const [loading, setLoading] = useState(true);

  // Restore authenticated session from MongoDB on initial mount
  useEffect(() => {
    async function loadUser() {
      const storedToken = localStorage.getItem('chatter_token');
      if (storedToken) {
        try {
          const userData = await authApi.getMe();
          setUser(userData);
        } catch (_err) {
          localStorage.removeItem('chatter_token');
          setToken(null);
          setUser(null);
        }
      }
      setLoading(false);
    }
    loadUser();
  }, []);

  const login = async (username, password) => {
    const data = await authApi.login({ username, password });
    if (data.token) {
      localStorage.setItem('chatter_token', data.token);
      setToken(data.token);
    }
    setUser(data.user);
    return data.user;
  };

  const register = async (userData) => {
    const data = await authApi.register(userData);
    if (data.token) {
      localStorage.setItem('chatter_token', data.token);
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  };

  const verifyRegistrationOtp = async (otpData) => {
    const data = await authApi.verifyRegistrationOtp(otpData);
    if (data.token) {
      localStorage.setItem('chatter_token', data.token);
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  };

  const resendRegistrationOtp = async (data) => {
    return await authApi.resendRegistrationOtp(data);
  };

  const logout = () => {
    localStorage.removeItem('chatter_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        verifyRegistrationOtp,
        resendRegistrationOtp,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
