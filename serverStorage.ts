import { createSign } from 'crypto';
import { createReadStream, existsSync, readFileSync } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import type { Request, Response } from 'express';

const FIREBASE_STORAGE_BUCKET =
  (process.env.FIREBASE_STORAGE_BUCKET || 'gen-lang-client-0618658373.firebasestorage.app')
    .replace(/^gs:\/\//, '')
    .trim();

const UPLOAD_ROOT = path.join(process.cwd(), 'data', 'uploads');
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const STORAGE_SCOPE = 'https://www.googleapis.com/auth/devstorage.read_write';

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

export function isValidStoragePath(storagePath: string): boolean {
  if (!storagePath || storagePath.includes('..') || storagePath.includes('\\') || path.isAbsolute(storagePath)) {
    return false;
  }
  return /^[a-zA-Z0-9._\-\/]+$/.test(storagePath);
}

export function publicFileUrl(storagePath: string): string {
  return `/api/files/${storagePath.split('/').map(encodeURIComponent).join('/')}`;
}

function diskPathFor(storagePath: string): string {
  return path.join(UPLOAD_ROOT, ...storagePath.split('/').filter(Boolean));
}

function metaPathFor(storagePath: string): string {
  return `${diskPathFor(storagePath)}.meta.json`;
}

function toBase64Url(value: string | Buffer): string {
  const buf = typeof value === 'string' ? Buffer.from(value) : value;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function loadServiceAccount(): ServiceAccount {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  let parsed: ServiceAccount | null = null;

  if (raw) {
    try {
      parsed = JSON.parse(raw) as ServiceAccount;
    } catch {
      parsed = JSON.parse(Buffer.from(raw, 'base64').toString('utf8')) as ServiceAccount;
    }
  } else {
    const credPath = (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();
    if (!credPath) {
      throw new Error(
        'Missing Storage credentials. Set GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_SERVICE_ACCOUNT.'
      );
    }
    const fileText = readFileSync(credPath, 'utf8');
    parsed = JSON.parse(fileText) as ServiceAccount;
  }

  if (!parsed?.client_email || !parsed?.private_key) {
    throw new Error('Service account JSON is missing client_email or private_key');
  }

  return {
    client_email: parsed.client_email,
    private_key: parsed.private_key.replace(/\\n/g, '\n')
  };
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.accessToken;
  }

  const account = loadServiceAccount();
  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = toBase64Url(
    JSON.stringify({
      iss: account.client_email,
      scope: STORAGE_SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600
    })
  );
  const unsigned = `${header}.${claim}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  const jwt = `${unsigned}.${toBase64Url(signer.sign(account.private_key))}`;

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });
  const payload = (await response.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!response.ok || !payload.access_token) {
    throw new Error(`Google auth failed (${response.status}): ${payload.error || 'no access token'}`);
  }

  cachedToken = {
    accessToken: payload.access_token,
    expiresAt: Date.now() + (payload.expires_in || 3600) * 1000
  };
  return cachedToken.accessToken;
}

async function ensureDir(filePath: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
}

async function saveToDisk(
  storagePath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const filePath = diskPathFor(storagePath);
  await ensureDir(filePath);
  await fs.writeFile(filePath, buffer);
  await fs.writeFile(
    metaPathFor(storagePath),
    JSON.stringify({ contentType, size: buffer.length, path: storagePath }),
    'utf8'
  );
}

async function uploadToBucket(
  storagePath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const token = await getAccessToken();
  const url =
    `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(FIREBASE_STORAGE_BUCKET)}/o` +
    `?uploadType=media&name=${encodeURIComponent(storagePath)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': contentType || 'application/octet-stream'
    },
    body: new Uint8Array(buffer)
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Storage upload failed (${response.status}): ${text.slice(0, 240)}`);
  }
}

async function downloadFromBucket(
  storagePath: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const token = await getAccessToken();
  const objectName = encodeURIComponent(storagePath);
  const url =
    `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(FIREBASE_STORAGE_BUCKET)}` +
    `/o/${objectName}?alt=media`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (response.status === 404) return null;
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Storage download failed (${response.status}): ${text.slice(0, 240)}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  const contentType =
    response.headers.get('content-type') || contentTypeFromName(storagePath, 'application/octet-stream');
  return { buffer, contentType };
}

function contentTypeFromName(fileName: string, fallback: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lower.endsWith('.dwg')) return 'application/acad';
  if (lower.endsWith('.txt')) return 'text/plain';
  return fallback;
}

export async function storeUploadedFile(
  storagePath: string,
  buffer: Buffer,
  contentType: string
): Promise<{ fileUrl: string; source: 'firebase' | 'server' }> {
  await saveToDisk(storagePath, buffer, contentType);
  await uploadToBucket(storagePath, buffer, contentType);
  return { fileUrl: publicFileUrl(storagePath), source: 'firebase' };
}

export async function handleFileDownload(req: Request, res: Response): Promise<void> {
  const urlPath = String(req.originalUrl || req.path).split('?')[0];
  const rawPath = urlPath.replace(/^\/api\/files\/?/, '');
  const storagePath = rawPath
    .split('/')
    .filter(Boolean)
    .map((part) => decodeURIComponent(part))
    .join('/');

  if (!isValidStoragePath(storagePath)) {
    res.status(400).json({ error: 'Invalid file path' });
    return;
  }

  const filePath = diskPathFor(storagePath);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT))) {
    res.status(400).json({ error: 'Invalid file path' });
    return;
  }

  let contentType = contentTypeFromName(storagePath, 'application/octet-stream');
  if (existsSync(filePath)) {
    try {
      const meta = JSON.parse(await fs.readFile(metaPathFor(storagePath), 'utf8')) as {
        contentType?: string;
      };
      if (meta.contentType) contentType = meta.contentType;
    } catch {
      // use guessed type
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    createReadStream(filePath).pipe(res);
    return;
  }

  try {
    const stored = await downloadFromBucket(storagePath);
    if (!stored) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    await saveToDisk(storagePath, stored.buffer, stored.contentType);
    res.setHeader('Content-Type', stored.contentType || contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(stored.buffer);
  } catch (err) {
    console.error('File download failed:', err);
    res.status(500).json({ error: 'Failed to read archived file' });
  }
}

export async function ensureUploadRoot(): Promise<void> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
}
