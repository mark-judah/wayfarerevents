/** The session cookie line Frappe sends. We forward the whole line, not just the
 *  sid value: Frappe may also set `preferred_language`, and the packhouse app has
 *  always sent the joined header back unchanged. */
export function extractSidCookie(
  setCookie: string | string[] | null | undefined,
): string | null {
  const joined = Array.isArray(setCookie) ? setCookie.join('; ') : setCookie;
  if (!joined || !/(^|;\s*)sid=/.test(joined)) return null;
  return joined;
}

export function parseRoles(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((role): role is string => typeof role === 'string');
}

/** `frappe.client.get_value` answers `{ message: { full_name } }`. */
export function parseFullName(body: unknown): string | null {
  const payload = body as
    | { message?: { full_name?: unknown }; data?: { full_name?: unknown } }
    | null
    | undefined;
  const raw = payload?.message?.full_name ?? payload?.data?.full_name;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

function serverMessage(body: unknown): string | null {
  const raw = (body as { _server_messages?: unknown } | null | undefined)?._server_messages;
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const items = JSON.parse(raw) as unknown[];
    for (const item of items) {
      if (typeof item !== 'string') continue;
      try {
        const parsed = JSON.parse(item) as { message?: string };
        if (parsed?.message) return parsed.message;
      } catch {
        return item;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** A user-safe message for a failed password login. */
export function loginError(status: number, body: unknown): string {
  if (status === 401) return 'Email or password is incorrect.';
  if (status === 0) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  const fromServer = serverMessage(body);
  if (fromServer) return fromServer;
  const message = (body as { message?: unknown } | null | undefined)?.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  return 'Login failed. Please try again.';
}

/** A stored full name that is really an email (or blank) needs replacing. */
export function needsRealName(fullName: string | null | undefined): boolean {
  return !fullName || fullName.includes('@');
}

/** A person's name as the app shows it: each word capitalised; mixed case kept. */
export function displayName(value: string | null | undefined): string {
  if (!value || value.includes('@')) return value ?? '';
  return value
    .trim()
    .split(/\s+/)
    .map((word) => {
      const plain = word === word.toLowerCase() || word === word.toUpperCase() ? word.toLowerCase() : word;
      return plain.replace(/(^|[-'])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
    })
    .join(' ');
}
