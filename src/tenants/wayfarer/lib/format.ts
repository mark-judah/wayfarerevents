/** Money and label formatting for the field app. No Intl: Hermes' support is partial. */

function grouped(digits: string): string {
  let out = '';
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ',';
    out += digits[i];
  }
  return out;
}

/** "KES 1,234,567" (a negative amount leads with the sign). */
export function formatMoney(value: number): string {
  const rounded = Math.round(value);
  return `${rounded < 0 ? '-' : ''}KES ${grouped(String(Math.abs(rounded)))}`;
}

function trimDecimal(value: number): string {
  const text = value.toFixed(1);
  return text.endsWith('.0') ? text.slice(0, -2) : text;
}

/** "KES 1.3M" / "KES 25K" — for dashboard tiles and tight rows. */
export function formatCompactMoney(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${value < 0 ? '-' : ''}KES ${trimDecimal(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${value < 0 ? '-' : ''}KES ${trimDecimal(abs / 1_000)}K`;
  return formatMoney(value);
}

/** "12.3%" — an em dash when the server could not compute a ratio. */
export function formatPercent(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${value.toFixed(1)}%` : '—';
}

/** "JK" for "Judah Kamau"; "?" for a blank name. */
export function initials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** "1.5 days" / "1 day". */
export function formatDays(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${rounded === 1 ? 'day' : 'days'}`;
}
