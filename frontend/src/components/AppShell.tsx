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
            aria-label="HELLO WORLD home"
          >
            <span className="brand-mark">HW</span>
            <Subtitle1 className="brand-name">HELLO WORLD</Subtitle1>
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
          <Caption1>HELLO WORLD · Image metadata investigation</Caption1>
          <Caption1>Metadata as recorded, not independently verified.</Caption1>
          <Button appearance="subtle" size="small" onClick={() => navigate('/privacy')}>
            Privacy-first analysis
          </Button>
        </div>
      </footer>
    </div>
  );
}
