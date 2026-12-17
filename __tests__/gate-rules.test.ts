import { normalizePlate, validGateId } from '@/src/tenants/wayfarer/lib/gate-rules';

describe('normalizePlate', () => {
  it('uppercases and strips spaces and punctuation', () => {
    expect(normalizePlate(' kda 123a ')).toBe('KDA123A');
    expect(normalizePlate('KAA-123')).toBe('KAA123');
    expect(normalizePlate('')).toBe('');
  });
});

describe('validGateId', () => {
  it('validates Kenyan National IDs as 7 or 8 digits', () => {
    expect(validGateId('National ID', '12345678')).toBe(true);
    expect(validGateId('National ID', '1234567')).toBe(true);
    expect(validGateId('National ID', '123456')).toBe(false);
    expect(validGateId('National ID', 'A1234567')).toBe(false);
  });

  it('accepts alphanumeric passport and alien IDs', () => {
    expect(validGateId('Passport', 'AB123456')).toBe(true);
    expect(validGateId('Passport', '123456')).toBe(true);
    expect(validGateId('Passport', 'A1')).toBe(false);
    expect(validGateId('Alien ID', 'A1234')).toBe(true);
  });

  it('accepts a short free-form other ID', () => {
    expect(validGateId('Other', 'GK-12')).toBe(true);
    expect(validGateId('Other', ' ')).toBe(false);
  });
});
