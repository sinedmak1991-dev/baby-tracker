export type AppThemeId = 'night' | 'day' | 'oled' | 'latte' | 'lavender';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  bgColor: string;
  cardColor: string;
  accentColor: string;
  secondaryAccentColor?: string;
}

export const THEME_STORAGE_KEY = 'baby-tracker-theme';
export const DEFAULT_THEME_ID: AppThemeId = 'night';

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'night',
    name: 'Ніч',
    subtitle: 'Глибока темно-синя',
    isDark: true,
    bgColor: '#0b1120',
    cardColor: '#1e293b',
    accentColor: '#6366f1',
  },
  {
    id: 'day',
    name: 'День',
    subtitle: 'Чиста світла',
    isDark: false,
    bgColor: '#f8fafc',
    cardColor: '#ffffff',
    accentColor: '#4f46e5',
  },
  {
    id: 'oled',
    name: 'OLED Нічник',
    subtitle: 'Абсолютно чорна для ночі',
    isDark: true,
    bgColor: '#000000',
    cardColor: '#0d0d0f',
    accentColor: '#f59e0b',
  },
  {
    id: 'latte',
    name: 'Тепле лате',
    subtitle: 'М’яка кремова',
    isDark: false,
    bgColor: '#faf6f0',
    cardColor: '#ffffff',
    accentColor: '#d97706',
    secondaryAccentColor: '#65a30d',
  },
  {
    id: 'lavender',
    name: 'Лавандовий вечір',
    subtitle: 'Затишна сливова',
    isDark: true,
    bgColor: '#151126',
    cardColor: '#1f1938',
    accentColor: '#a855f7',
  },
];

const VALID_THEME_IDS = new Set<string>(APP_THEMES.map((t) => t.id));

export function isValidThemeId(value: unknown): value is AppThemeId {
  return typeof value === 'string' && VALID_THEME_IDS.has(value);
}

export function getThemeOption(id: AppThemeId): AppThemeOption {
  return APP_THEMES.find((t) => t.id === id) ?? APP_THEMES[0];
}

export function getSavedTheme(): AppThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeId(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_THEME_ID;
}

export function applyThemeToDocument(themeId: AppThemeId): void {
  const theme = getThemeOption(themeId);
  const root = document.documentElement;

  root.dataset.theme = theme.id;
  if (theme.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.bgColor);
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme.id);
  } catch {
    // Ignore storage quota errors
  }
}
