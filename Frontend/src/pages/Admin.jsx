import { useEffect, useState } from 'react';
import { adminStatus, adminRegister, adminLogin, adminStats } from '../api';
import { IconShield, IconLogOut, IconRefresh } from '../components/icons';

const TOKEN_KEY = 'qrfly_admin_token';

function AuthForm({ mode, onSubmit, busy }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      await onSubmit(username.trim(), password);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-wrap">
      <div className="admin-card card">
        <h1>{mode === 'register' ? 'Create admin account' : 'Admin login'}</h1>
        <p className="sub">
          {mode === 'register'
            ? 'No admin exists yet — register yourself to manage this site.'
            : 'Sign in to view usage statistics.'}
        </p>
        <form className="admin-form" onSubmit={submit}>
          <div>
            <label className="field-label">User ID</label>
            <input
              className="input"
              placeholder="admin"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="field-label">Password</label>
            <input
              className="input"
              type="password"
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn-primary btn-block" disabled={busy}>
            <IconShield />
            {mode === 'register' ? 'Register as admin' : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function StatusBadge({ qr }) {
  if (!qr.expiresAt) return <span className="badge never">Never</span>;
  if (new Date(qr.expiresAt).getTime() <= Date.now()) return <span className="badge expired">Expired</span>;
  return <span className="badge active">Active</span>;
}

function Dashboard({ stats, onRefresh, onLogout, refreshing }) {
  const maxCount = Math.max(1, ...stats.daily.map((d) => d.count));

  return (
    <div className="admin-wrap" style={{ maxWidth: 1080 }}>
      <div className="admin-topbar">
        <h1>Usage dashboard</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={onRefresh} disabled={refreshing}>
            <IconRefresh /> Refresh
          </button>
          <button className="btn btn-ghost" onClick={onLogout}>
            <IconLogOut /> Log out
          </button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">QR codes generated</div>
          <div className="value">{stats.totalQrCodes.toLocaleString()}</div>
          <div className="sub">{stats.activeQrCodes.toLocaleString()} active</div>
        </div>
        <div className="stat-card">
          <div className="label">Expired QRs</div>
          <div className="value">{stats.expiredQrCodes.toLocaleString()}</div>
          <div className="sub">no longer scannable</div>
        </div>
        <div className="stat-card">
          <div className="label">Total scans</div>
          <div className="value">{stats.totalScans.toLocaleString()}</div>
          <div className="sub">redirects served</div>
        </div>
        <div className="stat-card">
          <div className="label">Unique visitors</div>
          <div className="value">{stats.uniqueVisitors.toLocaleString()}</div>
          <div className="sub">{stats.totalVisits.toLocaleString()} total visits</div>
        </div>
      </div>

      <div className="chart-card card">
        <h2>QR codes created — last 14 days</h2>
        <p className="sub">New QR codes per day.</p>
        <div className="bars">
          {stats.daily.map((d) => (
            <div key={d.date} className="bar-col" title={`${d.date}: ${d.count}`}>
              <div className={`bar ${d.count === 0 ? 'zero' : ''}`} style={{ height: `${(d.count / maxCount) * 100}%` }} />
              <span className="bar-label">{new Date(d.date).getDate()}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="table-card card">
        <h2>Recent QR codes</h2>
        <p className="sub">The 10 most recently created codes.</p>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>QR link</th>
                <th>Target</th>
                <th>Status</th>
                <th>Created</th>
                <th>Expires</th>
                <th>Scans</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent.map((q) => (
                <tr key={q.id}>
                  <td>
                    <a href={`/r/${q.id}`} target="_blank" rel="noreferrer">
                      /r/{q.id}
                    </a>
                  </td>
                  <td className="truncate" title={q.targetUrl}>
                    {q.targetUrl}
                  </td>
                  <td>
                    <StatusBadge qr={q} />
                  </td>
                  <td>{fmtDate(q.createdAt)}</td>
                  <td>{q.expiresAt ? fmtDate(q.expiresAt) : 'Never'}</td>
                  <td>{q.scans.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const [phase, setPhase] = useState('loading'); // loading | register | login | dash
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function loadStats(token) {
    const data = await adminStats(token);
    setStats(data);
    setPhase('dash');
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ hasAdmin }, token] = await Promise.all([adminStatus(), Promise.resolve(localStorage.getItem(TOKEN_KEY))]);
        if (cancelled) return;
        if (token) {
          try {
            await loadStats(token);
            return;
          } catch {
            localStorage.removeItem(TOKEN_KEY);
          }
        }
        setPhase(hasAdmin ? 'login' : 'register');
      } catch {
        if (!cancelled) setPhase('login');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onRegister(username, password) {
    setBusy(true);
    try {
      const { token } = await adminRegister(username, password);
      localStorage.setItem(TOKEN_KEY, token);
      await loadStats(token);
    } finally {
      setBusy(false);
    }
  }

  async function onLogin(username, password) {
    setBusy(true);
    try {
      const { token } = await adminLogin(username, password);
      localStorage.setItem(TOKEN_KEY, token);
      await loadStats(token);
    } finally {
      setBusy(false);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) setStats(await adminStats(token));
    } catch (err) {
      onLogout();
    } finally {
      setRefreshing(false);
    }
  }

  function onLogout() {
    localStorage.removeItem(TOKEN_KEY);
    setStats(null);
    setPhase('login');
  }

  if (phase === 'loading') {
    return <div className="loading-page spinner" />;
  }

  if (phase === 'register') return <AuthForm mode="register" onSubmit={onRegister} busy={busy} />;
  if (phase === 'login') return <AuthForm mode="login" onSubmit={onLogin} busy={busy} />;
  return <Dashboard stats={stats} onRefresh={onRefresh} onLogout={onLogout} refreshing={refreshing} />;
}
