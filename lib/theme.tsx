'use client';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import type { Theme } from './theme-core';

export type { Theme };

const Ctx = createContext<{ theme: Theme; setTheme: (t: Theme) => void }>({ theme: 'light', setTheme: () => {} });

export function ThemeProvider({ children, initialTheme }: { children: ReactNode; initialTheme: Theme }) {
  const router = useRouter();
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const setTheme = useCallback(
    (t: Theme) => {
      setThemeState(t);
      // A cookie, so the server renders the chosen colours on the next visit (and Clerk's forms follow).
      document.cookie = `theme=${t}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    },
    [router]
  );
  return <Ctx.Provider value={{ theme, setTheme }}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
