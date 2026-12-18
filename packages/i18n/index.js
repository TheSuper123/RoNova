import pl from './pl.js';

export function normalizeLocale(value) {
  return typeof value === 'string' && value.toLowerCase().split('-')[0] === 'pl' ? 'pl' : 'en';
}

export function dictionary(locale, value) {
  return normalizeLocale(locale) === 'pl' && Object.hasOwn(pl, value) ? pl[value] : value;
}
