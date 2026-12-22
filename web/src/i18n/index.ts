import { en } from './en';
import { vi } from './vi';

export type Locale = 'en' | 'vi';

export const dictionaries = { en, vi } as const;

export function getDict(locale: Locale) {
  return dictionaries[locale] ?? en;
}
