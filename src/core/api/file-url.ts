/** Resolve a Frappe file path (/files/… or /private/files/…) against the site
 *  URL. Absolute URLs pass through unchanged; blank values become null. */
export function absoluteFileUrl(
  path: string | null | undefined,
  baseUrl: string,
): string | null {
  const value = (path ?? '').trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const base = (baseUrl ?? '').trim().replace(/\/+$/, '');
  if (!base) return value;
  return base + (value.startsWith('/') ? value : '/' + value);
}
