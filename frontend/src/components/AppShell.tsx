import {
  Button,
  Caption1,
  Divider,
  Subtitle1,
  Tab,
  TabList,
  Toolbar,
  ToolbarButton,
} from '@fluentui/react-components';
import {
  ArrowSwapRegular,
  ClockRegular,
  ImageRegular,
  ShieldLockRegular,
  WeatherMoonRegular,
  WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { ThemeMode } from '../hooks/useThemeMode';

interface AppShellProps {
  children: ReactNode;
  mode: ThemeMode;
  isDark: boolean;
  onCycleTheme: () => void;
}

const routes = [
  { path: '/', label: 'Analyze', icon: <ImageRegular /> },
  { path: '/compare', label: 'Compare', icon: <ArrowSwapRegular /> },
  { path: '/session', label: 'Session', icon: <ClockRegular /> },
  { path: '/privacy', label: 'Privacy', icon: <ShieldLockRegular /> },
];

export function AppShell({ children, mode, isDark, onCycleTheme }: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedRoute = routes.some((route) => route.path === location.pathname)
    ? location.pathname
    : '/';

  return (
    <div className="app-frame">
      <header className="app-header">
        <Toolbar className="top-toolbar">
          <button
            type="button"
            className="brand-lockup"
            onClick={() => navigate('/')}
            aria-label="MetaAnalyze home"
          >
            <span className="brand-mark">
              <svg
                className="brand-scan-logo"
                viewBox="0 0 42 42"
                role="img"
                aria-label="Animated MetaAnalyze scan logo"
              >
                <defs>
                  <linearGradient id="scan-logo-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3B82F6" />
                    <stop offset="100%" stopColor="#FF3B5C" />
                  </linearGradient>
                  <clipPath id="scan-logo-clip">
                    <rect x="7" y="7" width="28" height="28" rx="8" />
                  </clipPath>
                </defs>
                <rect
                  className="brand-scan-frame"
                  x="2"
                  y="2"
                  width="38"
                  height="38"
                  rx="13"
                  stroke="url(#scan-logo-gradient)"
                />
                <path
                  className="brand-scan-corners"
                  d="M13 9h-2a2 2 0 0 0-2 2v2m20-4h2a2 2 0 0 1 2 2v2M9 29v2a2 2 0 0 0 2 2h2m20-4v2a2 2 0 0 1-2 2h-2"
                />
                <g clipPath="url(#scan-logo-clip)">
                  <circle className="brand-scan-lens" cx="21" cy="21" r="7" />
                  <circle cx="21" cy="21" r="2" fill="url(#scan-logo-gradient)" />
                  <path
                    className="brand-scan-line"
                    d="M8 21h26"
                    stroke="url(#scan-logo-gradient)"
                    strokeWidth="1.7"
                  />
                </g>
              </svg>
            </span>
            <Subtitle1 className="brand-name">MetaAnalyze</Subtitle1>
          </button>
          <div className="header-status">
            <span className="status-indicator" />
            <Caption1>Private workspace</Caption1>
          </div>
          <div className="header-actions">
            <ToolbarButton
              aria-label={`Theme: ${mode}. Change appearance`}
              icon={isDark ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}
              onClick={onCycleTheme}
            />
          </div>
        </Toolbar>
      </header>

      <nav className="primary-nav" aria-label="Primary navigation">
        <TabList
          size="small"
          selectedValue={selectedRoute}
          onTabSelect={(_, data) => {
            if (typeof data.value === 'string') navigate(data.value);
          }}
        >
          {routes.map((route) => (
            <Tab key={route.path} value={route.path} icon={route.icon}>
              {route.label}
            </Tab>
          ))}
        </TabList>
        <span className="nav-session-badge">
          <span className="status-indicator" />
          LOCAL SESSION
        </span>
      </nav>

      <main className="route-content">{children}</main>

      <footer className="app-footer">
        <Divider />
        <div className="footer-line">
          <Caption1>MetaAnalyze · Image metadata investigation</Caption1>
          <Caption1>Metadata as recorded, not independently verified.</Caption1>
          <Button appearance="subtle" size="small" onClick={() => navigate('/privacy')}>
            Privacy-first analysis
          </Button>
        </div>
      </footer>
    </div>
  );
}
