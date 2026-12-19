import {
  buildUploadMultipart,
  newPhotoName,
  normalizePhotoName,
  parseUploadResponse,
} from '@/src/core/api/upload';

describe('parseUploadResponse', () => {
  it('reads the Frappe upload_file message', () => {
    expect(
      parseUploadResponse({
        message: {
          file_url: '/files/crew-abc.jpg',
          file_name: 'crew-abc.jpg',
          is_private: 0,
        },
      }),
    ).toEqual({
      fileUrl: '/files/crew-abc.jpg',
      fileName: 'crew-abc.jpg',
      isPrivate: false,
    });
  });

  it('accepts a private file flag as a string', () => {
    expect(
      parseUploadResponse({
        message: {
          file_url: '/private/files/crew-abc.jpg',
          file_name: 'crew-abc.jpg',
          is_private: '1',
        },
      }),
    ).toEqual({
      fileUrl: '/private/files/crew-abc.jpg',
      fileName: 'crew-abc.jpg',
      isPrivate: true,
    });
  });

  it('rejects a response without a file URL', () => {
    expect(() => parseUploadResponse({ message: {} })).toThrow('Upload');
    expect(() => parseUploadResponse(null)).toThrow('Upload');
  });
});

describe('newPhotoName', () => {
  it('uses an unguessable jpg name', () => {
    expect(newPhotoName()).toMatch(/^crew-[a-z0-9]+-[a-z0-9]+\.jpg$/);
  });
});

describe('normalizePhotoName', () => {
  it('keeps a safe matching name', () => {
    expect(normalizePhotoName('IMG_1234.jpg', 'image/jpeg')).toBe('IMG_1234.jpg');
    expect(normalizePhotoName('photo.png', 'image/png')).toBe('photo.png');
  });

  it('adds the extension from the MIME type when missing', () => {
    expect(normalizePhotoName('photo', 'image/png')).toBe('photo.png');
    expect(normalizePhotoName('', 'image/jpeg')).toMatch(/^crew-.*\.jpg$/);
  });

  it('corrects a mismatched extension and strips header-breaking characters', () => {
    expect(normalizePhotoName('photo.jpg', 'image/png')).toBe('photo.png');
    expect(normalizePhotoName('my "photo"\r\n.jpg', 'image/jpeg')).toBe('my_photo_.jpg');
  });
});

describe('buildUploadMultipart', () => {
  it('writes fields and the file bytes as a multipart body', () => {
    const body = buildUploadMultipart({
      boundary: 'BOUNDARY',
      fields: [
        { name: 'is_private', value: '0' },
        { name: 'doctype', value: 'Employee' },
      ],
      file: {
        fieldName: 'file',
        fileName: 'crew-abc.jpg',
        mimeType: 'image/jpeg',
        bytes: new Uint8Array([0xff, 0xd8, 0x01, 0x02]),
      },
    });
    const text = new TextDecoder('latin1').decode(body);
    expect(text).toContain('--BOUNDARY\r\nContent-Disposition: form-data; name="is_private"\r\n\r\n0\r\n');
    expect(text).toContain('--BOUNDARY\r\nContent-Disposition: form-data; name="doctype"\r\n\r\nEmployee\r\n');
    expect(text).toContain(
      '--BOUNDARY\r\nContent-Disposition: form-data; name="file"; filename="crew-abc.jpg"\r\nContent-Type: image/jpeg\r\n\r\n',
    );
    expect(text.endsWith('\r\n--BOUNDARY--\r\n')).toBe(true);
    const marker = body.indexOf(0xff);
    expect(Array.from(body.slice(marker, marker + 4))).toEqual([0xff, 0xd8, 0x01, 0x02]);
  });
});
