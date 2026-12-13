import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, type User } from '../api/client';

interface AuthSession {
  token: string;
  user: User;
}

interface AuthContextValue {
  session: AuthSession | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const STORAGE_KEYS = {
  token: 'gather.token',
  userId: 'gather.userId',
  name: 'gather.name',
  email: 'gather.email',
  role: 'gather.role'
} as const;

const AuthContext = createContext<AuthContextValue | null>(null);

function readSession(): AuthSession | null {
  const token = localStorage.getItem(STORAGE_KEYS.token);
  const id = localStorage.getItem(STORAGE_KEYS.userId);
  const name = localStorage.getItem(STORAGE_KEYS.name);
  const email = localStorage.getItem(STORAGE_KEYS.email);
  const role = localStorage.getItem(STORAGE_KEYS.role);

  if (!token || !id || !name || !email || (role !== 'USER' && role !== 'ADMIN')) {
    return null;
  }
  return { token, user: { id, name, email, role } };
}

function persistSession(session: AuthSession | null): void {
  if (!session) {
    Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
    return;
  }
  localStorage.setItem(STORAGE_KEYS.token, session.token);
  localStorage.setItem(STORAGE_KEYS.userId, session.user.id);
  localStorage.setItem(STORAGE_KEYS.name, session.user.name);
  localStorage.setItem(STORAGE_KEYS.email, session.user.email);
  localStorage.setItem(STORAGE_KEYS.role, session.user.role);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => readSession());

  async function acceptAuth(response: AuthSession): Promise<void> {
    persistSession(response);
    setSession(response);
  }

  async function login(email: string, password: string): Promise<void> {
    await acceptAuth(await api.login(email, password));
  }

  async function register(name: string, email: string, password: string): Promise<void> {
    await acceptAuth(await api.register(name, email, password));
  }

  function logout(): void {
    persistSession(null);
    setSession(null);
  }

  const value = useMemo(() => ({ session, login, register, logout }), [session]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
