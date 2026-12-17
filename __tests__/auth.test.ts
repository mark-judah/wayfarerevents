import {
  extractSidCookie,
  extractSidPair,
  loginError,
  parseRoles,
  parseFullName,
} from '@/src/core/auth/helpers';

describe('extractSidCookie', () => {
  it('keeps the whole Set-Cookie line when it carries sid', () => {
    const header = 'sid=abc123; Expires=Wed, 02 Dec 2026 10:00:00 GMT; Path=/; HttpOnly; SameSite=Lax';
    expect(extractSidCookie(header)).toBe(header);
  });

  it('joins an array of cookies and finds sid', () => {
    const cookies = ['preferred_language=en', 'sid=xyz; Path=/'];
    expect(extractSidCookie(cookies)).toBe('preferred_language=en; sid=xyz; Path=/');
  });

  it('returns null when the response has no session', () => {
    expect(extractSidCookie('preferred_language=en; Path=/')).toBeNull();
    expect(extractSidCookie(undefined)).toBeNull();
    expect(extractSidCookie([])).toBeNull();
  });
});

describe('extractSidPair', () => {
  it('keeps only the sid name/value pair for impersonation cookies', () => {
    const header =
      'sid=abc123; Expires=Wed, 02 Dec 2026 10:00:00 GMT; Path=/; HttpOnly; SameSite=Lax';
    expect(extractSidPair(header)).toBe('sid=abc123');
  });

  it('finds sid among several cookies in one joined header', () => {
    const header = 'sid=xyz987; Path=/; full_name=Amani; Path=/; user_id=42; Path=/';
    expect(extractSidPair(header)).toBe('sid=xyz987');
  });

  it('returns null when there is no sid cookie', () => {
    expect(extractSidPair('full_name=Amani; Path=/')).toBeNull();
    expect(extractSidPair(undefined)).toBeNull();
    expect(extractSidPair([])).toBeNull();
  });
});

describe('parseRoles', () => {
  it('keeps only strings from a roles array', () => {
    expect(parseRoles(['Projects User', null, 42, 'Employee'])).toEqual([
      'Projects User',
      'Employee',
    ]);
  });

  it('returns an empty list for anything else', () => {
    expect(parseRoles(undefined)).toEqual([]);
    expect(parseRoles('Projects User')).toEqual([]);
  });
});

describe('parseFullName', () => {
  it('reads full_name from a get_value message', () => {
    expect(parseFullName({ message: { full_name: 'Judah K' } })).toBe('Judah K');
    expect(parseFullName({ data: { full_name: 'Judah K' } })).toBe('Judah K');
  });

  it('returns null for blank or missing names', () => {
    expect(parseFullName({ message: { full_name: '' } })).toBeNull();
    expect(parseFullName(null)).toBeNull();
  });
});

describe('loginError', () => {
  it('turns 401 into a friendly credential message', () => {
    expect(loginError(401, {})).toBe('Phone/email or password is incorrect.');
  });

  it('uses a server message when there is one', () => {
    expect(loginError(417, { _server_messages: '["{\\"message\\":\\"Account disabled\\"}"]' }))
      .toBe('Account disabled');
  });

  it('falls back to a safe message for network failures', () => {
    expect(loginError(0, null)).toContain('Could not reach');
  });
});
