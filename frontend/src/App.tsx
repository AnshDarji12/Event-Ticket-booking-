import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Compass, LogOut, Ticket, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { BookingsPage } from './pages/BookingsPage';
import { EventsPage } from './pages/EventsPage';

export interface Notice {
  message: string;
  kind: 'success' | 'error';
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const location = useLocation();
  return session ? children : <Navigate to="/login" replace state={{ from: location }} />;
}

function AppFrame() {
  const { session, logout } = useAuth();
  const [notice, setNotice] = useState<Notice | null>(null);
  const location = useLocation();

  if (!session) return <Navigate to="/login" replace />;
  const isAdmin = session.user.role === 'ADMIN';
  const title =
    location.pathname === '/bookings'
      ? 'Your tickets'
      : location.pathname === '/admin'
        ? 'Event studio'
        : 'Find your next moment';

  function notify(message: string, kind: Notice['kind'] = 'success'): void {
    setNotice({ message, kind });
    window.setTimeout(() => setNotice(null), 3600);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="Gather home">
          <span className="brand-mark">g.</span>
          <span>gather<span className="brand-period">.</span></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            <Compass size={17} /> Discover
          </NavLink>
          <NavLink
            to="/bookings"
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            <Ticket size={17} /> My tickets
          </NavLink>
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              <CalendarDays size={17} /> Manage events
            </NavLink>
          )}
        </nav>
        <div className="account-area">
          <div className="account-avatar">{session.user.name.slice(0, 1).toUpperCase()}</div>
          <div className="account-copy">
            <span className="account-name">{session.user.name}</span>
            <span className="account-role">{isAdmin ? 'Event host' : 'Member'}</span>
          </div>
          <button className="icon-button logout-button" onClick={logout} aria-label="Sign out" title="Sign out">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="main-content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">{isAdmin ? 'GATHER / HOST' : 'GATHER / YOUR CITY'}</p>
            <h1>{title}</h1>
          </div>
          <div className="heading-date">
            <CalendarDays size={16} />
            <span>{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</span>
          </div>
        </div>
        <Routes>
          <Route path="/" element={<EventsPage notify={notify} />} />
          <Route path="/bookings" element={<BookingsPage notify={notify} />} />
          <Route path="/admin" element={isAdmin ? <AdminPage notify={notify} /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <span>Make room for a good story.</span>
        <span>© {new Date().getFullYear()} Gather</span>
      </footer>

      <AnimatePresence>
        {notice && (
          <motion.div
            className={`toast toast-${notice.kind}`}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            role="status"
          >
            <span className="toast-dot" />
            {notice.message}
            <button onClick={() => setNotice(null)} aria-label="Dismiss notification">
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function App() {
  const { session } = useAuth();
  return (
    <Routes>
      <Route
        path="/login"
        element={session ? <Navigate to="/" replace /> : <AuthPage mode="login" />}
      />
      <Route
        path="/register"
        element={session ? <Navigate to="/" replace /> : <AuthPage mode="register" />}
      />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppFrame />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
