import { readScriptResult, unwrapScriptResult } from '@/src/core/api/script-result';

describe('readScriptResult', () => {
  it('unwraps the Server Script message.result envelope', () => {
    const body = {
      message: {
        result: {
          ok: true,
          data: [{ id: 'PROJ-0013' }],
          meta: { hasMore: false, serverTime: '2026-12-01T10:00:00' },
        },
      },
    };

    const result = readScriptResult<{ id: string }[]>(body);

    expect(result.data).toEqual([{ id: 'PROJ-0013' }]);
    expect(result.meta).toEqual({ hasMore: false, serverTime: '2026-12-01T10:00:00' });
  });

  it('accepts a bare message object and a bare result object', () => {
    expect(readScriptResult<{ user: string }>({ message: { ok: true, data: { user: 'a' } } }).data)
      .toEqual({ user: 'a' });
    expect(readScriptResult<number>({ result: { ok: true, data: 3 } }).data).toBe(3);
  });

  it('returns the data object itself when it is already unwrapped', () => {
    expect(readScriptResult<{ status: string }>({ ok: true, data: { status: 'ok' } }).data)
      .toEqual({ status: 'ok' });
  });

  it('throws the server message when the script reports ok: false', () => {
    expect(() =>
      readScriptResult({ message: { result: { ok: false, error: 'Not allowed.' } } }),
    ).toThrow('Not allowed.');
  });

  it('throws a safe error for a response with no data', () => {
    expect(() => readScriptResult({ message: 'pong' })).toThrow('Unexpected response');
  });
});

describe('unwrapScriptResult', () => {
  it('returns only the data payload', () => {
    expect(
      unwrapScriptResult<{ fullName: string }>({
        message: { result: { ok: true, data: { fullName: 'Judah K' } } },
      }),
    ).toEqual({ fullName: 'Judah K' });
  });
});
