import { newPhotoName, parseUploadResponse } from '@/src/core/api/upload';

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
