import { isValidJalaaliDate, toGregorian, toJalaali } from 'jalaali-js';

export interface JalaliDateParts {
  year: number;
  month: number;
  day: number;
}

const JALALI_DATE_PATTERN = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/;

export function parseJalaliDateString(value: string): JalaliDateParts | null {
  const match = JALALI_DATE_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!isValidJalaaliDate(year, month, day)) {
    return null;
  }

  return { year, month, day };
}

export function formatJalaliDateKey(parts: JalaliDateParts): string {
  return `${parts.year}${String(parts.month).padStart(2, '0')}${String(parts.day).padStart(2, '0')}`;
}

export function formatJalaliDateString(parts: JalaliDateParts): string {
  return `${parts.year}/${String(parts.month).padStart(2, '0')}/${String(parts.day).padStart(2, '0')}`;
}

export function jalaliDateKeyToString(key: string): string {
  return `${key.slice(0, 4)}/${key.slice(4, 6)}/${key.slice(6, 8)}`;
}

export function jalaliPartsToUtcDate(parts: JalaliDateParts): Date {
  const { gy, gm, gd } = toGregorian(parts.year, parts.month, parts.day);
  return new Date(Date.UTC(gy, gm - 1, gd, 12, 0, 0));
}

export function jalaliPartsToUtcDateStart(parts: JalaliDateParts): Date {
  const { gy, gm, gd } = toGregorian(parts.year, parts.month, parts.day);
  return new Date(Date.UTC(gy, gm - 1, gd, 0, 0, 0, 0));
}

export function jalaliPartsToUtcDateEnd(parts: JalaliDateParts): Date {
  const { gy, gm, gd } = toGregorian(parts.year, parts.month, parts.day);
  return new Date(Date.UTC(gy, gm - 1, gd, 23, 59, 59, 999));
}

export function todayJalaliParts(): JalaliDateParts {
  const now = new Date();
  const { jy, jm, jd } = toJalaali(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
  );
  return { year: jy, month: jm, day: jd };
}
