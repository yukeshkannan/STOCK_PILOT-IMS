import React, { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { toast } from 'react-toastify';
import { logout } from '../app/authSlice';
import {
  SANDBOX_EVENT,
  getSandboxState,
  clearBackendStatusCache,
  probeBackendHealth,
  clearDemoSession
} from '../demo/demoConfig';
import { resetDemoDb } from '../demo/demoStorage';

export default function SandboxBanner() {
  const dispatch = useDispatch();
  const [sandbox, setSandbox] = useState(() => getSandboxState());
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const sync = () => setSandbox(getSandboxState());
    window.addEventListener(SANDBOX_EVENT, sync);
    return () => window.removeEventListener(SANDBOX_EVENT, sync);
  }, []);

  if (!sandbox.active) return null;

  const isOffline = sandbox.reason === 'offline' || sandbox.reason === 'forced';
  const dotColor = isOffline ? '#b45309' : '#982A86';
  const detailText =
    sandbox.reason === 'forced'
      ? 'Sample data stored locally in this browser.'
      : isOffline
      ? 'Live server is offline. Running locally with sample data.'
      : 'Sample data stored locally in this browser.';

  const handleReset = () => {
    resetDemoDb();
    toast.success('Sandbox data reset to default sample records.');
    window.location.reload();
  };

  const handleRetry = async () => {
    setRetrying(true);
    clearBackendStatusCache();
    const status = await probeBackendHealth({ force: true, timeoutMs: 3000 });
    setRetrying(false);
    if (status === 'live') {
      clearDemoSession();
      dispatch(logout());
      toast.success('Live server is online. Please sign in with your account.');
      window.location.href = '/login';
    } else {
      toast.info('Live server is still unreachable. Staying in sandbox mode.');
    }
  };

  const handleExit = () => {
    dispatch(logout());
    window.location.href = '/';
  };

  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        minHeight: '34px',
        padding: '0.35rem 1.25rem',
        background: '#f8fafc',
        borderBottom: '1px solid #e2e8f0',
        fontSize: '0.76rem',
        color: '#475569',
        flexWrap: 'wrap',
        flexShrink: 0
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: dotColor,
            flexShrink: 0
          }}
        />
        <span style={{ lineHeight: 1.35 }}>
          <strong style={{ color: '#0f172a', fontWeight: 600 }}>Sandbox</strong>
          <span style={{ margin: '0 0.35rem', color: '#cbd5e1' }}>/</span>
          <span>{detailText}</span>
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
        <button
          type="button"
          onClick={handleReset}
          style={actionLinkStyle}
        >
          Reset data
        </button>

        {!sandbox.forced && isOffline && (
          <>
            <span style={{ color: '#cbd5e1' }}>·</span>
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              style={{ ...actionLinkStyle, opacity: retrying ? 0.6 : 1 }}
            >
              {retrying ? 'Checking...' : 'Retry server'}
            </button>
          </>
        )}

        <span style={{ color: '#cbd5e1' }}>·</span>
        <button
          type="button"
          onClick={handleExit}
          style={actionLinkStyle}
        >
          Exit
        </button>
      </div>
    </div>
  );
}

const actionLinkStyle = {
  background: 'transparent',
  border: 'none',
  padding: 0,
  fontSize: '0.75rem',
  fontWeight: 600,
  color: '#475569',
  cursor: 'pointer',
  fontFamily: 'inherit'
};
