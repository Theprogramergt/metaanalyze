import { FluentProvider } from '@fluentui/react-components';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useLocation, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useThemeMode } from './hooks/useThemeMode';
import { AnalyzePage } from './pages/AnalyzePage';
import { ComparePage } from './pages/ComparePage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SessionPage } from './pages/SessionPage';
import { appThemes } from './theme';
import './styles.css';

export function App() {
  const { mode, isDark, cycleMode } = useThemeMode();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  return (
    <FluentProvider
      theme={isDark ? appThemes.dark : appThemes.light}
      className="fluent-root"
    >
      <AppShell mode={mode} isDark={isDark} onCycleTheme={cycleMode}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            className="route-motion"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.4, 0, 0.2, 1] }}
          >
            <Routes location={location}>
              <Route path="/" element={<AnalyzePage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/session" element={<SessionPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="*" element={<AnalyzePage />} />
            </Routes>
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </FluentProvider>
  );
}
