import { safeBody } from '@/src/core/api/log';

describe('safeBody redaction', () => {
  it('redacts password fields at any depth and leaves useful fields alone', () => {
    const body = {
      usr: 'jane@example.com',
      old_password: 'hunter2',
      new_password: 'correct horse',
      nested: { pwd: 'secret', note: 'keep me' },
      rows: [{ password: 'x', amount: 10 }],
    };

    expect(safeBody(body)).toEqual({
      usr: 'jane@example.com',
      old_password: '<redacted>',
      new_password: '<redacted>',
      nested: { pwd: '<redacted>', note: 'keep me' },
      rows: [{ password: '<redacted>', amount: 10 }],
    });
  });

  it('parses and redacts a JSON string body', () => {
    expect(safeBody('{"api_key":"abc","name":"Event"}')).toEqual({
      api_key: '<redacted>',
      name: 'Event',
    });
  });

  it('passes plain strings through when they are not JSON', () => {
    expect(safeBody('plain text')).toBe('plain text');
  });
});
