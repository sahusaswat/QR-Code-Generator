import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Admin from './pages/Admin';
import { IconSun, IconMoon, IconShield } from './components/icons';

function useTheme() {
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem('qrfly_theme');
    if (stored === 'light' || stored === 'dark') return stored;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('qrfly_theme', theme);
  }, [theme]);

  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      className="btn-icon"
      onClick={onToggle}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? <IconSun /> : <IconMoon />}
    </button>
  );
}

function Layout({ theme, toggleTheme, children }) {
  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark">Q</span>
            QRFly
          </Link>
          <nav className="header-nav">
            <Link to="/admin" className="btn btn-ghost" style={{ fontSize: '13.5px', padding: '8px 14px' }}>
              <IconShield width={15} height={15} />
              Admin
            </Link>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </nav>
        </div>
      </header>
      {children}
      <footer className="footer">
        <div className="container footer-inner">
          <span>QRFly — free QR codes, no sign-up required.</span>
          <span>
            Built for speed · <Link to="/admin">Admin panel</Link>
          </span>
        </div>
      </footer>
    </>
  );
}

export default function App() {
  const [theme, toggleTheme] = useTheme();

  return (
    <BrowserRouter>
      <Site theme={theme} toggleTheme={toggleTheme} />
    </BrowserRouter>
  );
}

function Site({ theme, toggleTheme }) {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname !== '/admin') {
      import('./api').then(({ trackVisit }) => trackVisit());
    }
  }, [location.pathname]);

  return (
    <Layout theme={theme} toggleTheme={toggleTheme}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  );
}
