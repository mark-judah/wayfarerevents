/** Gate input helpers that mirror the server-side validation. */

export type GateIdType = 'National ID' | 'Passport' | 'Alien ID' | 'Other';

export const GATE_ID_TYPES: { value: GateIdType; label: string }[] = [
  { value: 'National ID', label: 'National ID' },
  { value: 'Passport', label: 'Passport' },
  { value: 'Alien ID', label: 'Alien ID' },
  { value: 'Other', label: 'Other' },
];

export function normalizePlate(raw: string | null | undefined): string {
  let plate = '';
  for (const character of String(raw ?? '').toUpperCase()) {
    if ((character >= 'A' && character <= 'Z') || (character >= '0' && character <= '9')) {
      plate += character;
    }
  }
  return plate;
}

export function validGateId(idType: string, raw: string | null | undefined): boolean {
  const value = (raw ?? '').trim();
  if (!value) return false;
  if (idType === 'National ID') return /^\d{7,8}$/.test(value);
  if (idType === 'Passport' || idType === 'Alien ID') {
    const min = idType === 'Passport' ? 6 : 5;
    const max = idType === 'Passport' ? 12 : 15;
    return value.length >= min && value.length <= max && /^[A-Za-z0-9]+$/.test(value);
  }
  return value.length >= 2 && value.length <= 30;
}
