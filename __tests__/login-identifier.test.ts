import { normalizeLoginCredentials } from '@/src/core/auth/helpers';

describe('normalizeLoginCredentials', () => {
  it('keeps email addresses as typed, trimmed and lowercased', () => {
    expect(
      normalizeLoginCredentials('  James@Wayfarer.co.ke ', 'Secret#123'),
    ).toEqual({
      identifier: 'james@wayfarer.co.ke',
      password: 'Secret#123',
    });
  });

  it('turns a phone number into the stored username', () => {
    expect(normalizeLoginCredentials('0712 345 678', 'Passw0rd!')).toEqual({
      identifier: '254712345678',
      password: 'Passw0rd!',
    });
    expect(normalizeLoginCredentials('+254712345678', 'Passw0rd!')).toEqual({
      identifier: '254712345678',
      password: 'Passw0rd!',
    });
  });

  it('accepts the initial phone password in any phone format', () => {
    expect(normalizeLoginCredentials('0712345678', '0712345678')).toEqual({
      identifier: '254712345678',
      password: '254712345678',
    });
    expect(normalizeLoginCredentials('+254712345678', '+254 712 345 678')).toEqual({
      identifier: '254712345678',
      password: '254712345678',
    });
    expect(normalizeLoginCredentials('254712345678', '254712345678')).toEqual({
      identifier: '254712345678',
      password: '254712345678',
    });
  });

  it('leaves a changed password untouched even if it looks numeric', () => {
    expect(normalizeLoginCredentials('0712345678', '12345678')).toEqual({
      identifier: '254712345678',
      password: '12345678',
    });
  });
});
