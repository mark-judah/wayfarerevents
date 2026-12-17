import { HttpError } from '@/src/core/api/client';
import { requireApiUrl } from '@/src/core/config';
import { storage, StorageKeys } from '@/src/core/storage';

export type UploadedFile = {
  fileUrl: string;
  fileName: string;
  isPrivate: boolean;
};

/** Frappe's upload_file answers `{ message: { file_url, file_name, is_private } }`. */
export function parseUploadResponse(body: unknown): UploadedFile {
  const payload = body as
    | { message?: { file_url?: unknown; file_name?: unknown; is_private?: unknown } }
    | null
    | undefined;
  const message = payload?.message;
  const fileUrl =
    typeof message?.file_url === 'string' && message.file_url.trim()
      ? message.file_url.trim()
      : null;
  if (!fileUrl) throw new Error('Upload failed: the server did not return a file.');
  const privateFlag =
    message?.is_private === true ||
    message?.is_private === 1 ||
    message?.is_private === '1' ||
    fileUrl.startsWith('/private/');
  return {
    fileUrl,
    fileName: typeof message?.file_name === 'string' ? message.file_name : fileUrl.split('/').pop() ?? '',
    isPrivate: privateFlag,
  };
}

/** A random, unguessable file name for crew photos. */
export function newPhotoName(): string {
  return `crew-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.jpg`;
}

function errorMessage(body: unknown, fallback: string): string {
  const data = body as { message?: unknown; _server_messages?: unknown } | null | undefined;
  if (typeof data?.message === 'string' && data.message.trim()) return data.message.trim();
  if (typeof data?._server_messages === 'string') {
    try {
      const items = JSON.parse(data._server_messages) as unknown[];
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
      // fall through to the fallback message
    }
  }
  return fallback;
}

export type UploadFileParams = {
  uri: string;
  name?: string;
  mimeType?: string;
  isPrivate?: boolean;
  doctype?: string;
  docname?: string;
  fieldname?: string;
};

/** Multipart upload to Frappe's standard upload_file endpoint. The Axios
 *  client defaults to JSON, so this uses fetch + FormData as the architecture
 *  study prescribes for uploads. */
export async function uploadFile(params: UploadFileParams): Promise<UploadedFile> {
  const baseUrl = requireApiUrl();
  const cookie = await storage.get(StorageKeys.cookie);
  const form = new FormData();
  const filePart = {
    uri: params.uri,
    name: params.name ?? newPhotoName(),
    type: params.mimeType ?? 'image/jpeg',
  };
  form.append('file', filePart as unknown as Blob);
  if (params.isPrivate) form.append('is_private', '1');
  if (params.doctype) form.append('doctype', params.doctype);
  if (params.docname) form.append('docname', params.docname);
  if (params.fieldname) form.append('fieldname', params.fieldname);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}/api/method/upload_file`, {
    method: 'POST',
    headers,
    body: form,
  });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    throw new HttpError(res.status, errorMessage(body, 'The photo could not be uploaded.'), body);
  }
  return parseUploadResponse(body);
}
