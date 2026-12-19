jest.mock('expo-file-system', () => ({
  File: class {
    async bytes() {
      return new Uint8Array([0xff, 0xd8, 0x01]);
    }
  },
}));

jest.mock('@/src/core/storage', () => ({
  StorageKeys: { cookie: 'cookie' },
  storage: { get: jest.fn(async () => 'sid=test') },
}));

jest.mock('@/src/core/config', () => ({
  requireApiUrl: () => 'http://example.test',
}));

import { uploadFile } from '@/src/core/api/upload';

describe('uploadFile', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('posts a hand-built multipart body with a public file flag', async () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          message: { file_url: '/files/crew-abc.png', file_name: 'crew-abc.png', is_private: 0 },
        }),
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await uploadFile({
      uri: 'file:///tmp/photo.png',
      name: 'photo.jpg',
      mimeType: 'image/png',
      isPrivate: false,
    });

    expect(result).toEqual({
      fileUrl: '/files/crew-abc.png',
      fileName: 'crew-abc.png',
      isPrivate: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://example.test/api/method/upload_file');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe('application/json');
    expect(headers.Cookie).toBe('sid=test');
    expect(headers['Content-Type']).toMatch(/^multipart\/form-data; boundary=/);
    const boundary = headers['Content-Type'].split('boundary=')[1];
    const body = init.body as Uint8Array;
    const text = new TextDecoder('latin1').decode(body);
    expect(text).toContain('name="is_private"\r\n\r\n0\r\n');
    expect(text).toContain(`name="file"; filename="photo.png"`);
    expect(text).toContain('Content-Type: image/png');
    expect(text).toContain(`\r\n--${boundary}--\r\n`);
    expect(Array.from(body.slice(body.indexOf(0xff), body.indexOf(0xff) + 3))).toEqual([
      0xff, 0xd8, 0x01,
    ]);
  });
});
