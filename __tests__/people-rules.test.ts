import {
  employmentTypeLabel,
  isKenyanId,
  normalizeKenyanPhone,
  phoneLoginName,
  splitFullName,
} from '@/src/tenants/wayfarer/lib/people-rules';

describe('normalizeKenyanPhone', () => {
  it('normalises local, international and bare Kenyan mobile formats', () => {
    expect(normalizeKenyanPhone('0712345678')).toBe('+254712345678');
    expect(normalizeKenyanPhone('+254712345678')).toBe('+254712345678');
    expect(normalizeKenyanPhone('254712345678')).toBe('+254712345678');
    expect(normalizeKenyanPhone('712345678')).toBe('+254712345678');
    expect(normalizeKenyanPhone('0112345678')).toBe('+254112345678');
  });

  it('ignores spaces and punctuation', () => {
    expect(normalizeKenyanPhone(' 0712 345-678 ')).toBe('+254712345678');
    expect(normalizeKenyanPhone('+254 (0) 712 345 678')).toBe('+254712345678');
  });

  it('rejects numbers that are not Kenyan mobiles', () => {
    expect(normalizeKenyanPhone('12345')).toBeNull();
    expect(normalizeKenyanPhone('+245797916629')).toBeNull();
    expect(normalizeKenyanPhone('+25410061374')).toBeNull();
    expect(normalizeKenyanPhone('+25471963818107')).toBeNull();
    expect(normalizeKenyanPhone('')).toBeNull();
    expect(normalizeKenyanPhone(null)).toBeNull();
  });
});

describe('phoneLoginName', () => {
  it('uses the 12 digit phone as the login username', () => {
    expect(phoneLoginName('0712345678')).toBe('254712345678');
    expect(phoneLoginName('+254712345678')).toBe('254712345678');
    expect(phoneLoginName('bad')).toBeNull();
  });
});

describe('isKenyanId', () => {
  it('accepts 7 or 8 digit Kenyan national IDs', () => {
    expect(isKenyanId('1234567')).toBe(true);
    expect(isKenyanId('12345678')).toBe(true);
    expect(isKenyanId(' 12345678 ')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isKenyanId('123456')).toBe(false);
    expect(isKenyanId('123456789')).toBe(false);
    expect(isKenyanId('A1234567')).toBe(false);
    expect(isKenyanId('')).toBe(false);
  });
});

describe('splitFullName', () => {
  it('requires at least two names', () => {
    expect(splitFullName('Jane Doe')).toEqual({
      firstName: 'Jane',
      lastName: 'Doe',
      fullName: 'Jane Doe',
    });
    expect(splitFullName('  Jane   Mary   Doe ')).toEqual({
      firstName: 'Jane',
      lastName: 'Mary Doe',
      fullName: 'Jane Mary Doe',
    });
  });

  it('rejects single names and blank input', () => {
    expect(splitFullName('Jane')).toBeNull();
    expect(splitFullName('   ')).toBeNull();
    expect(splitFullName(null)).toBeNull();
  });

  it('rejects names containing digits', () => {
    expect(splitFullName('Jane 2')).toBeNull();
  });
});

describe('employmentTypeLabel', () => {
  it('normalises the stored employment type for display', () => {
    expect(employmentTypeLabel('Casual')).toBe('Casual');
    expect(employmentTypeLabel('Permanent')).toBe('Permanent');
    expect(employmentTypeLabel('full-time')).toBe('Permanent');
    expect(employmentTypeLabel(null)).toBe('Casual');
  });
});
