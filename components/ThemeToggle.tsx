'use client';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/** Switches between the white background and the black one. Shows the one it switches to. */
export function ThemeToggle() {
  const { t } = useI18n();
  const { theme, setTheme } = useTheme();
  const toDark = theme === 'light';
  const label = t(toDark ? 'themeDark' : 'themeLight');
  return (
    <button type="button" className="btn min-h-11 shrink-0 px-3" aria-label={label} title={label} data-theme-toggle onClick={() => setTheme(toDark ? 'dark' : 'light')}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {toDark ? (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  );
}
