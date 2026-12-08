import { createContext, useCallback, useContext, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);
const storageKey = 'swiftparcel-session';

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);

  async function login(credentials) {
    const result = await api('/auth/login', { method: 'POST', body: credentials });
    sessionStorage.setItem(storageKey, JSON.stringify(result));
    setSession(result);
    return result.customer;
  }

  const logout = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setSession(null);
  }, []);

  return <AuthContext.Provider value={{
    customer: session?.customer, token: session?.token, role: session?.customer.role, login, logout,
  }}>
    {children}
  </AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
