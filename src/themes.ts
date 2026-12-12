import { createContext, useContext } from 'react';
import type { ThemeId } from './types';

export type HeroVariant = 'dark' | 'pop';
export type StepStyle = 'text' | 'sticker';

export type ThemeConfig = {
  id: ThemeId;
  label: string;
  fontsUrl: string;
  themeColor: string;
  heroVariant: HeroVariant;
  stepStyle: StepStyle;
  createSubtitle: string;
  createTaglines: readonly string[];
  pickH1: string;
  pickSubtitle: (rangeLabel: string) => string;
  pickKicker: (title: string) => string;
  pickButton: string;
  copyButton: string;
  resultsKicker: string;
  inviteSubtitle: (name: string) => string;
  noOverlapSubtitle: string;
  errorSubtitle: string;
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
    createSubtitle:
      "30 WhatsApp messages bachao. Pick the days and hours, friends mark theirs.",
    createTaglines: [
      "Bas 'inshallah dekhte hain' band karo, slot mark karo.",
      'Chai thandi ho rahi hai — ek link mein scene set karo.',
      'Zero server, zero sign-up. Seedha milne ka plan.',
      'Na calendar sync, na 40 missed calls.',
    ],
    pickH1: 'Aap kab free hain?',
    pickSubtitle: (rangeLabel) =>
      `Tap or drag the hours you can make it. ${rangeLabel}.`,
    pickKicker: (title) => `Group · ${title}`,
    pickButton: 'Send my slots to the group',
    copyButton: 'Copy message for WhatsApp',
    resultsKicker: 'Best time for everyone',
    inviteSubtitle: (name) =>
      `${name} is ready. Group mein bhejo taake baqi log bhi apni fursat mark karein.`,
    noOverlapSubtitle:
      'Sab apne schedule ke CEO nikle. Try widening the hours or days.',
    errorSubtitle:
      'Forward karte waqt link aadha reh gaya shaayad. Ask your friend again, or start a fresh plan.',
  },
  b: {
    id: 'b',
    label: 'Truck Art',
    fontsUrl:
      'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Space+Grotesk:wght@500;700&display=swap',
    themeColor: '#FFD23F',
    heroVariant: 'pop',
    stepStyle: 'sticker',
    createSubtitle:
      'Horn OK please! Plan banao, WhatsApp pe pheko, aur scene set karo.',
    createTaglines: [
      'Dekh magar pyaar se — pehle apni fursat mark kar de.',
      'Chalte phirte plan banao, bahana band karo.',
      'No sign-up, full speed. Sirf link se kaam chalao.',
      'Subah ka bhoola shaam ko free ho — grid pe tap karo.',
    ],
    pickH1: 'Kab free ho, bhai?',
    pickSubtitle: (rangeLabel) =>
      `Tap or drag every hour you can make it (${rangeLabel}). Bahana nahi chalega.`,
    pickKicker: (title) => `${title} · 1 of 2`,
    pickButton: 'Send to the group',
    copyButton: 'Copy for WhatsApp',
    resultsKicker: 'Sab se best time',
    inviteSubtitle: (name) =>
      `${name} ne time daal diya! Ab link aage chalao taake sab tap karein.`,
    noOverlapSubtitle:
      'Ek ghanta bhi common nahi nikla! Thode aur hours ya days khol ke naya plan banao.',
    errorSubtitle:
      'Link puncture ho gaya lagta hai! Ask your friend again, or start a fresh plan.',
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
    const existingDefault = document.getElementById(
      'fursat-theme-fonts',
    ) as HTMLLinkElement | null;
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
