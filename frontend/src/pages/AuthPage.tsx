import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, CalendarHeart, Check, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) await register(name, email, password);
      else await login(email, password);
      navigate('/', { replace: true });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not connect. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <Link className="brand brand-light" to="/">
          <span className="brand-mark">g.</span>
          <span>gather<span className="brand-period">.</span></span>
        </Link>
        <div className="visual-orbit orbit-one" />
        <div className="visual-orbit orbit-two" />
        <motion.div
          className="visual-copy"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        >
          <span className="visual-kicker"><Sparkles size={14} /> GOOD THINGS HAPPEN IRL</span>
          <h1>Life is better<br />when it&apos;s <em>live.</em></h1>
          <p>Find the rooms, the rhythms, and the people that make a night unforgettable.</p>
          <div className="visual-caption">
            <span className="caption-line" />
            <span>YOUR CITY IS CALLING</span>
          </div>
        </motion.div>
        <motion.div
          className="floating-event"
          initial={{ opacity: 0, x: 18, rotate: 4 }}
          animate={{ opacity: 1, x: 0, rotate: 2 }}
          transition={{ delay: 0.25, duration: 0.65 }}
        >
          <div className="mini-poster">
            <div className="poster-sun" />
            <span>LIVE<br />LOUD</span>
            <span className="poster-date">FRI · 9 PM</span>
          </div>
          <div className="floating-event-info">
            <span className="floating-label">TONIGHT, SOMEWHERE</span>
            <strong>Make a memory.</strong>
            <span className="floating-link">Explore events <ArrowUpRight size={13} /></span>
          </div>
        </motion.div>
        <div className="visual-footer"><span>01 / 04</span><span className="visual-progress"><i /></span><span>CURATED FOR YOU</span></div>
      </section>

      <section className="auth-panel">
        <div className="auth-mobile-brand">
          <span className="brand-mark">g.</span><span>gather<span className="brand-period">.</span></span>
        </div>
        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <div className="auth-heading">
            <span className="auth-icon"><CalendarHeart size={20} /></span>
            <p className="eyebrow">{isRegister ? 'YOUR PEOPLE ARE HERE' : 'WELCOME BACK'}</p>
            <h2>{isRegister ? 'Join the good times.' : 'Good to see you.'}</h2>
            <p className="auth-subtitle">
              {isRegister ? 'Create your account and find your next favorite thing.' : 'Sign in to pick up where the night left off.'}
            </p>
          </div>
          <form onSubmit={submit} className="auth-form">
            {isRegister && (
              <label className="field">
                <span>Your name</span>
                <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required placeholder="Alex Morgan" />
              </label>
            )}
            <label className="field">
              <span>Email address</span>
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} minLength={isRegister ? 8 : 1} maxLength={72} required placeholder={isRegister ? 'At least 8 characters' : 'Your password'} />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-dark auth-submit" disabled={submitting}>
              {submitting ? 'One moment…' : isRegister ? 'Create your account' : 'Sign in'}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>
          <div className="auth-switch">
            <span>{isRegister ? 'Already part of the crowd?' : 'New around here?'}</span>
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
          </div>
          <div className="auth-note"><Check size={14} /> Your next great story starts here.</div>
        </motion.div>
        <span className="auth-copyright">© {new Date().getFullYear()} GATHER · MADE FOR THE MOMENTS</span>
      </section>
    </main>
  );
}
