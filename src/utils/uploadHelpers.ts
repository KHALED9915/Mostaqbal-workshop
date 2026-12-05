import { FirebaseStorage } from 'firebase/storage';

/** Run async tasks with a concurrency limit. */
export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const i = nextIndex++;
      results[i] = await fn(items[i], i);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );
  return results;
}

export interface StorageUploadResult {
  fileUrl: string;
  success: boolean;
}

export function sanitizeStorageFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
  return (cleaned || 'file').slice(0, 120);
}

function guessContentType(fileName: string, fallback = 'application/octet-stream'): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lower.endsWith('.dwg')) return 'application/acad';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.txt')) return 'text/plain';
  return fallback;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Same-origin upload to our server, which then stores the file in Firebase.
 * This avoids browser CORS. Progress is reported; stalled attempts are retried.
 */
function uploadViaServerProxy(
  storagePath: string,
  file: File | Blob,
  fileName: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  const contentType =
    (file instanceof File && file.type) ||
    guessContentType(fileName || storagePath);

  const url =
    `/api/storage/upload?path=${encodeURIComponent(storagePath)}` +
    `&contentType=${encodeURIComponent(contentType)}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.responseType = 'json';
    xhr.setRequestHeader('Content-Type', contentType);

    let lastProgressAt = Date.now();
    const stallTimer = window.setInterval(() => {
      if (Date.now() - lastProgressAt > 90000 && xhr.readyState !== XMLHttpRequest.DONE) {
        xhr.abort();
      }
    }, 5000);

    xhr.upload.onprogress = (event) => {
      lastProgressAt = Date.now();
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      window.clearInterval(stallTimer);
      let payload: { fileUrl?: string; error?: string } = {};
      if (xhr.response && typeof xhr.response === 'object') {
        payload = xhr.response as { fileUrl?: string; error?: string };
      } else if (typeof xhr.responseText === 'string' && xhr.responseText) {
        try {
          payload = JSON.parse(xhr.responseText) as { fileUrl?: string; error?: string };
        } catch {
          payload = {};
        }
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload.fileUrl) {
        onProgress?.(100);
        resolve(payload.fileUrl);
        return;
      }
      reject(new Error(payload.error || `Server storage upload failed (${xhr.status})`));
    };

    xhr.onerror = () => {
      window.clearInterval(stallTimer);
      reject(new Error('Network error while uploading file'));
    };

    xhr.onabort = () => {
      window.clearInterval(stallTimer);
      reject(new Error('Upload stalled and was retried'));
    };

    xhr.send(file);
  });
}

/**
 * Upload one file through the app server until it succeeds.
 * Browser never talks to Firebase Storage directly, so CORS is not involved.
 */
export async function uploadFileToStorage(
  _storage: FirebaseStorage | null,
  storagePath: string,
  file: File | Blob,
  onProgress?: (percent: number) => void
): Promise<StorageUploadResult> {
  const fileName = file instanceof File ? file.name : storagePath;
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      onProgress?.(0);
      const fileUrl = await uploadViaServerProxy(storagePath, file, fileName, onProgress);
      if (fileUrl) return { fileUrl, success: true };
    } catch (err) {
      console.warn(`Storage upload attempt ${attempt}/${maxAttempts} failed:`, err);
      if (attempt < maxAttempts) {
        await delay(1000 * attempt);
      }
    }
  }

  return { fileUrl: '', success: false };
}
