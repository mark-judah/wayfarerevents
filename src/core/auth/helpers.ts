/** Normalise a mobile number to E.164 for Kenya (+254XXXXXXXXX). Accepts local
 *  0XXXXXXXXX, 254XXXXXXXXX, +254XXXXXXXXX, 7XXXXXXXX and 1XXXXXXXX forms plus
 *  the common `+254 (0) 7...` typo. Returns null for anything else. */
export function normalizeMobilePhone(
  raw: string | null | undefined,
  dialCode = '254',
): string | null {
  if (raw == null) return null;
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith(dialCode + '0')) {
    digits = dialCode + digits.slice(dialCode.length + 1);
  }
  let local: string;
  if (digits.startsWith(dialCode)) {
    local = digits.slice(dialCode.length);
  } else if (digits.startsWith('0')) {
    local = digits.slice(1);
  } else {
    local = digits;
  }
  if (local.length !== 9 || !/^[17]\d{8}$/.test(local)) return null;
  return `+${dialCode}${local}`;
}

/** Turn what the user typed into the identifier Frappe expects. Staff sign in
 *  with email; casuals and team leaders sign in with their Kenyan phone number
 *  (sent as the stored 12 digit username). The initial password is the phone
 *  number too, so it is canonicalised the same way when it matches. */
export function normalizeLoginCredentials(
  identifierRaw: string,
  password: string,
): { identifier: string; password: string } {
  const identifier = identifierRaw.trim();
  if (identifier.includes('@')) {
    return { identifier: identifier.toLowerCase(), password };
  }
  const normalizedPhone = normalizeMobilePhone(identifier);
  if (!normalizedPhone) return { identifier, password };
  const username = normalizedPhone.slice(1);
  const passwordPhone = normalizeMobilePhone(password);
  return {
    identifier: username,
    password: passwordPhone && passwordPhone === normalizedPhone ? username : password,
  };
}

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

/** Just the `sid=...` pair from a Set-Cookie header, safe to send back as Cookie. */
export function extractSidPair(setCookie: string | string[] | null | undefined): string | null {
  const joined = Array.isArray(setCookie) ? setCookie.join('; ') : setCookie;
  if (!joined) return null;
  const match = /(?:^|[;\s])sid=([^;,]+)/.exec(joined);
  if (!match || !match[1]) return null;
  return `sid=${match[1].trim()}`;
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
  if (status === 401) return 'Phone/email or password is incorrect.';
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
