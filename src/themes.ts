import { createContext, useContext } from 'react';
import type { ThemeId } from './types';

export type HeroVariant = 'dark' | 'pop' | 'outline' | 'mint';
export type StepStyle = 'text' | 'sticker' | 'mono' | 'bars';

export type ThemeConfig = {
  id: ThemeId;
  label: string;
  fontsUrl: string;
  themeColor: string;
  heroVariant: HeroVariant;
  stepStyle: StepStyle;
  pickH1: string;
  pickSubtitle: (rangeLabel: string) => string;
  pickKicker: (title: string, friendCount: number) => string;
  pickButton: string;
  copyButton: string;
};

export const THEME_CONFIGS: Record<ThemeId, ThemeConfig> = {
  a: {
    id: 'a',
    label: 'Chai',
    fontsUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Noto+Nastaliq+Urdu:wght@500&display=swap',
    themeColor: '#E9DEC9',
    heroVariant: 'dark',
    stepStyle: 'text',
    pickH1: 'Aap kab free hain?',
    pickSubtitle: (rangeLabel) =>
      `Tap the hours you can make it. ${rangeLabel}.`,
    pickKicker: (title) => `Group · ${title}`,
    pickButton: 'Send my slots to the group',
    copyButton: 'Copy message for WhatsApp',
  },
  b: {
    id: 'b',
    label: 'Truck Art',
    fontsUrl:
      'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Space+Grotesk:wght@500;700&display=swap',
    themeColor: '#FFD23F',
    heroVariant: 'pop',
    stepStyle: 'sticker',
    pickH1: 'Kab free ho, bhai?',
    pickSubtitle: () => 'Tap every hour you can make it.',
    pickKicker: (title) => `${title} · 1 of 2`,
    pickButton: 'Send to the group',
    copyButton: 'Copy for WhatsApp',
  },
  c: {
    id: 'c',
    label: 'Midnight',
    fontsUrl:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;700&display=swap',
    themeColor: '#0A100D',
    heroVariant: 'outline',
    stepStyle: 'mono',
    pickH1: 'When are you free?',
    pickSubtitle: () => 'Tap the hours that work.',
    pickKicker: (title) => title,
    pickButton: 'Share my availability',
    copyButton: 'Copy message for WhatsApp',
  },
  d: {
    id: 'd',
    label: 'Soft',
    fontsUrl:
      'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap',
    themeColor: '#E9E4FF',
    heroVariant: 'mint',
    stepStyle: 'bars',
    pickH1: 'Kab milna hai?',
    pickSubtitle: () => "Tap the hours you're free.",
    pickKicker: (title, friendCount) =>
      friendCount > 0
        ? `${title} · ${friendCount} ${friendCount === 1 ? 'friend' : 'friends'}`
        : title,
    pickButton: 'Send to the group',
    copyButton: 'Copy message for WhatsApp',
  },
};

export function applyThemeToDocument(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const cfg = THEME_CONFIGS[themeId];
  document.documentElement.setAttribute('data-theme', themeId);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', cfg.themeColor);
  }

  const linkId = `fursat-fonts-${themeId}`;
  if (!document.getElementById(linkId)) {
    const existingDefault = document.getElementById('fursat-theme-fonts') as HTMLLinkElement | null;
    if (themeId === 'a' && existingDefault) {
      return;
    }
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = cfg.fontsUrl;
    document.head.appendChild(link);
  }
}

export type ThemeContextValue = {
  theme: ThemeId;
  config: ThemeConfig;
  setTheme: (id: ThemeId) => void;
};

export const ThemeContext = createContext<ThemeContextValue>({
  theme: 'a',
  config: THEME_CONFIGS.a,
  setTheme: () => {},
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
