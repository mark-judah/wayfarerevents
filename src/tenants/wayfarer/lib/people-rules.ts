import { normalizeMobilePhone } from '@/src/core/auth/helpers';

/** Normalise a Kenyan mobile number to +254XXXXXXXXX, or null if invalid. */
export function normalizeKenyanPhone(raw: string | null | undefined): string | null {
  return normalizeMobilePhone(raw);
}

/** The 12 digit username used for a casual/team leader login. */
export function phoneLoginName(raw: string | null | undefined): string | null {
  const normalized = normalizeKenyanPhone(raw);
  return normalized ? normalized.slice(1) : null;
}

/** Kenyan national ID: 7 or 8 digits, spaces trimmed. */
export function isKenyanId(raw: string | null | undefined): boolean {
  const value = (raw ?? '').trim();
  return /^\d{7,8}$/.test(value);
}

export type SplitName = {
  firstName: string;
  lastName: string;
  fullName: string;
};

/** A person's name must have at least two words. First word is the first
 *  name, the rest form the last name (which keeps middle names intact). */
export function splitFullName(raw: string | null | undefined): SplitName | null {
  const fullName = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!fullName) return null;
  const words = fullName.split(' ');
  if (words.length < 2) return null;
  if (!words.every((word) => /^[\p{L}][\p{L}'.-]*$/u.test(word))) return null;
  return {
    firstName: words[0],
    lastName: words.slice(1).join(' '),
    fullName,
  };
}

/** Display label for Employee.employment_type. */
export function employmentTypeLabel(value: string | null | undefined): string {
  const normalized = (value ?? '').trim().toLowerCase();
  if (
    normalized === 'permanent' ||
    normalized === 'full-time' ||
    normalized === 'fulltime' ||
    normalized === 'staff'
  ) {
    return 'Permanent';
  }
  return 'Casual';
}
