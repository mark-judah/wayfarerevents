import { File } from 'expo-file-system';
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

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

/** Keep the uploaded filename safe for a multipart header, and make sure its
 *  extension matches the MIME type we send (photo pickers sometimes return a
 *  bare name or a mismatched one). */
export function normalizePhotoName(name: string | undefined, mimeType: string): string {
  const cleaned = (name ?? '')
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = cleaned || newPhotoName();
  const expected = MIME_EXTENSIONS[mimeType.toLowerCase().split(';')[0].trim()];
  const match = /\.([A-Za-z0-9]{2,5})$/.exec(base);
  if (!match) return expected ? `${base}.${expected}` : base;
  if (!expected) return base;
  const current = match[1].toLowerCase();
  const same = current === expected || (expected === 'jpg' && current === 'jpeg');
  if (same) return base;
  return `${base.slice(0, -match[0].length)}.${expected}`;
}

function encodeText(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function escapePartValue(value: string): string {
  return value.replace(/[\r\n"]/g, '_');
}

function joinBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export type UploadMultipartInput = {
  boundary: string;
  fields: { name: string; value: string }[];
  file: { fieldName: string; fileName: string; mimeType: string; bytes: Uint8Array };
};

/** Build the multipart/form-data body ourselves. Expo SDK 58 replaces global
 *  fetch with expo/fetch, whose FormData serializer cannot read React Native's
 *  `{ uri, name, type }` file parts (it throws "Unsupported FormDataPart
 *  implementation"). Sending bytes avoids that path entirely. */
export function buildUploadMultipart(input: UploadMultipartInput): Uint8Array {
  const { boundary, fields, file } = input;
  const chunks: Uint8Array[] = [];
  const push = (text: string) => chunks.push(encodeText(text));
  for (const field of fields) {
    push(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${escapePartValue(field.name)}"\r\n\r\n` +
        `${field.value}\r\n`,
    );
  }
  push(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${escapePartValue(file.fieldName)}"; filename="${escapePartValue(file.fileName)}"\r\n` +
      `Content-Type: ${file.mimeType}\r\n\r\n`,
  );
  chunks.push(file.bytes);
  push(`\r\n--${boundary}--\r\n`);
  return joinBytes(chunks);
}

function newBoundary(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let index = 0; index < 24; index += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `----WayfarerFieldFormBoundary${suffix}`;
}

async function readUploadBytes(uri: string): Promise<Uint8Array> {
  const file = new File(uri);
  const bytes = await file.bytes();
  if (!bytes || bytes.length === 0) {
    throw new Error('The selected photo is empty. Take or choose the photo again.');
  }
  return bytes;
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
 *  client defaults to JSON, so this builds the multipart body and posts it with
 *  fetch. */
export async function uploadFile(params: UploadFileParams): Promise<UploadedFile> {
  const baseUrl = requireApiUrl();
  const cookie = await storage.get(StorageKeys.cookie);
  const mimeType = (params.mimeType ?? 'image/jpeg').trim() || 'image/jpeg';
  const fileName = normalizePhotoName(params.name, mimeType);
  const bytes = await readUploadBytes(params.uri);
  const boundary = newBoundary();
  const fields: { name: string; value: string }[] = [
    { name: 'is_private', value: params.isPrivate ? '1' : '0' },
  ];
  if (params.doctype) fields.push({ name: 'doctype', value: params.doctype });
  if (params.docname) fields.push({ name: 'docname', value: params.docname });
  if (params.fieldname) fields.push({ name: 'fieldname', value: params.fieldname });
  const body = buildUploadMultipart({
    boundary,
    fields,
    file: { fieldName: 'file', fileName, mimeType, bytes },
  });

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
  };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}/api/method/upload_file`, {
    method: 'POST',
    headers,
    body: body as unknown as BodyInit,
  });
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  if (!res.ok) {
    throw new HttpError(res.status, errorMessage(parsed, 'The photo could not be uploaded.'), parsed);
  }
  return parseUploadResponse(parsed);
}
