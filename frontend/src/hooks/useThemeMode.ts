import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

function prefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readMode(): ThemeMode {
  const storedMode = window.localStorage.getItem('app-theme');
  if (storedMode === 'light' || storedMode === 'dark' || storedMode === 'system') {
    return storedMode;
  }
  return 'system';
}

export function useThemeMode(): {
  mode: ThemeMode;
  isDark: boolean;
  cycleMode: () => void;
} {
  const [mode, setMode] = useState<ThemeMode>(readMode);
  const [systemDark, setSystemDark] = useState(prefersDark);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    mediaQuery.addEventListener('change', updateSystemTheme);
    return () => mediaQuery.removeEventListener('change', updateSystemTheme);
  }, []);

  useEffect(() => {
    window.localStorage.setItem('app-theme', mode);
    document.documentElement.dataset.theme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  }, [mode, systemDark]);

  function cycleMode(): void {
    setMode((currentMode) =>
      currentMode === 'dark' ? 'light' : currentMode === 'light' ? 'system' : 'dark',
    );
  }

  return { mode, isDark: mode === 'system' ? systemDark : mode === 'dark', cycleMode };
}
