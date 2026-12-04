/** The app's colours: a white background (the default) or a black one. Kept apart from lib/theme.tsx so the server can read it. */
export type Theme = 'light' | 'dark';

export const themeOf = (cookie: string | undefined): Theme => (cookie === 'dark' ? 'dark' : 'light');
