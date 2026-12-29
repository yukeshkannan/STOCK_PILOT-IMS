import React, { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { setCredentials } from '../../app/authSlice';
import api from '../../services/api';
import { SANDBOX_EVENT, getSandboxState, enterDemoMode } from '../../demo/demoConfig';
import { getDemoDb } from '../../demo/demoStorage';
import { Mail, Lock, LogIn, ShieldAlert, Eye, EyeOff, ArrowLeft } from 'lucide-react';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sandbox, setSandbox] = useState(() => getSandboxState());

  useEffect(() => {
    if (location.state?.email) {
      setEmail(location.state.email);
    }
  }, [location.state]);

  useEffect(() => {
    const sync = () => setSandbox(getSandboxState());
    window.addEventListener(SANDBOX_EVENT, sync);
    return () => window.removeEventListener(SANDBOX_EVENT, sync);
  }, []);

  const handleEnterDemo = (role = 'ADMIN') => {
    const db = getDemoDb();
    const { user: demoUser, tokens, landingRoute } = enterDemoMode(role, db.settings);
    dispatch(setCredentials({ user: demoUser, tokens }));
    navigate(landingRoute);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password
      });

      if (res?.success) {
        dispatch(setCredentials(res.data));
        const loggedUser = res.data.user;

        // Dynamic Role-Based Landing Page Routing with Clean Page Mount
        if (loggedUser?.isSuperAdmin) {
          window.location.href = '/admin';
        } else if (!loggedUser?.tenantId || loggedUser?.isProfileCompleted === false) {
          window.location.href = '/complete-profile';
        } else if (loggedUser?.roleName === 'STAFF') {
          window.location.href = '/sales/new'; // Direct POS Billing Terminal for Staff / Cashier
        } else if (loggedUser?.warehouseId) {
          window.location.href = '/warehouses'; // Direct Facility Logistics Hub for Branch Admin & Warehouse Incharge
        } else {
          window.location.href = '/dashboard'; // Executive Central Shop Admin Dashboard (Global HQ)
        }
      }
    } catch (err) {
      setError(err?.message || 'Login failed. Please verify your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const isDemoMode = sandbox.reason === 'offline' || sandbox.reason === 'forced' || sandbox.reason === 'manual';

  return (
    <div className="card" style={{ padding: '2rem' }}>
      <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '0.25rem', color: 'var(--text-primary)' }}>
        Welcome back
      </h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: isDemoMode ? '0.95rem' : '1.5rem' }}>
        Sign in to your StockPilot business account
      </p>

      {isDemoMode && (
        <div
          style={{
            background: 'var(--primary-light, #fdf2fb)',
            border: '1px solid var(--primary-border, #f3c7ec)',
            borderRadius: 'var(--radius-md)',
            padding: '0.75rem 0.9rem',
            marginBottom: '1.25rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.25rem' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary, #982A86)', flexShrink: 0 }} />
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary, #0f172a)' }}>
              Explore the demo workspace
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.48, color: 'var(--text-secondary, #475569)' }}>
            No sign-up needed. Open the demo with sample inventory, POS and business data, or choose a role below to see how access changes.
          </p>
        </div>
      )}

      {error && (
        <div
          style={{
            background: 'var(--danger-bg)',
            border: '1px solid rgba(244, 63, 94, 0.3)',
            borderRadius: 'var(--radius-md)',
            padding: '0.75rem',
            color: 'var(--danger)',
            fontSize: '0.825rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Email Address */}
        <div className="form-group" style={{ marginBottom: '1.25rem' }}>
          <label className="form-label">Email Address</label>
          <div style={{ position: 'relative' }}>
            <Mail
              size={18}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '12px', top: '11px' }}
            />
            <input
              type="email"
              className="form-input"
              style={{ paddingLeft: '2.5rem' }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@business.com"
              required
            />
          </div>
        </div>

        {/* Password with Eye Toggle */}
        <div className="form-group" style={{ marginBottom: '1.5rem' }}>
          <label className="form-label">Password</label>
          <div style={{ position: 'relative' }}>
            <Lock
              size={18}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '12px', top: '11px' }}
            />
            <input
              type={showPassword ? 'text' : 'password'}
              className="form-input"
              style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem' }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: 'absolute',
                right: '12px',
                top: '10px',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#64748b',
                padding: '2px',
                display: 'flex',
                alignItems: 'center'
              }}
              tabIndex={-1}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {/* Sign In Button */}
        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%', padding: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          disabled={loading}
        >
          <LogIn size={18} />
          <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
        </button>

        {/* Back to Home Button */}
        <Link
          to="/"
          className="btn-back-home"
          style={{
            width: '100%',
            marginTop: '0.75rem',
            padding: '0.7rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            textDecoration: 'none',
            fontSize: '0.875rem',
            fontWeight: 600,
            border: '1px solid var(--border-color, #e2e8f0)',
            background: 'transparent',
            color: 'var(--text-secondary, #475569)',
            borderRadius: 'var(--radius-md, 8px)',
            transition: 'all 0.2s ease',
            cursor: 'pointer'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--primary, #982A86)';
            e.currentTarget.style.color = 'var(--primary, #982A86)';
            e.currentTarget.style.background = 'rgba(152, 42, 134, 0.06)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-color, #e2e8f0)';
            e.currentTarget.style.color = 'var(--text-secondary, #475569)';
            e.currentTarget.style.background = 'transparent';
          }}
        >
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </Link>
      </form>

      <div
        style={{
          marginTop: '1.35rem',
          paddingTop: '1.25rem',
          borderTop: '1px solid var(--border-color, #e2e8f0)'
        }}
      >
        <button
          type="button"
          onClick={() => handleEnterDemo('ADMIN')}
          className="btn btn-secondary"
          style={{
            width: '100%',
            padding: '0.68rem',
            borderColor: '#cbd5e1',
            color: '#0f172a',
            fontWeight: 600
          }}
        >
          {isDemoMode ? 'Open Demo Workspace' : 'Live demo workspace'}
        </button>

        {isDemoMode && (
          <div style={{ marginTop: '0.85rem', textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: '0.4rem' }}>
              Try a role
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '0.6rem',
                fontSize: '0.78rem',
                color: '#64748b'
              }}
            >
              <button
                type="button"
                onClick={() => handleEnterDemo('ADMIN')}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#475569', fontWeight: 600, fontFamily: 'inherit' }}
              >
                Admin
              </button>
              <span style={{ color: '#cbd5e1' }}>·</span>
              <button
                type="button"
                onClick={() => handleEnterDemo('MANAGER')}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#475569', fontWeight: 600, fontFamily: 'inherit' }}
              >
                Branch Manager
              </button>
              <span style={{ color: '#cbd5e1' }}>·</span>
              <button
                type="button"
                onClick={() => handleEnterDemo('STAFF')}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#475569', fontWeight: 600, fontFamily: 'inherit' }}
              >
                POS Cashier
              </button>
            </div>
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
        Register a new business?{' '}
        <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 700 }}>
          Create Company Account →
        </Link>
      </div>
    </div>
  );
}
