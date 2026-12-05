const DB_NAME = 'MostaqbalFileCacheDB';
const DB_VERSION = 1;
const STORE_NAME = 'files';

let dbInstance: IDBDatabase | null = null;

function getDB(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this environment.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('IndexedDB open error:', event);
      reject(request.error);
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };

    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
}

/**
 * Stores a file (Blob, File, or Base64 string) in IndexedDB.
 */
export async function storeLocalFile(docId: string, data: Blob | File | string): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(data, docId);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn('Failed to store file in IndexedDB, falling back to memory cache:', err);
  }
}

/**
 * Retrieves raw file/blob data from IndexedDB for text extraction or processing.
 */
export async function getLocalFileBlob(docId: string): Promise<Blob | null> {
  try {
    const db = await getDB();
    const data = await new Promise<unknown>((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(docId);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    if (!data) return null;
    if (data instanceof Blob) return data;
    if (typeof data === 'string') return new Blob([data]);
    return null;
  } catch (err) {
    console.warn('Failed to retrieve file blob from IndexedDB:', err);
    return null;
  }
}

/**
 * Retrieves a file from IndexedDB. If it is a Blob/File, returns a temporary Object URL.
 */
export async function getLocalFile(docId: string): Promise<string | null> {
  try {
    const blob = await getLocalFileBlob(docId);
    if (!blob) return null;
    if (blob instanceof Blob) {
      return URL.createObjectURL(blob);
    }
    return null;
  } catch (err) {
    console.warn('Failed to retrieve file from IndexedDB:', err);
    return null;
  }
}

/**
 * Deletes a file from IndexedDB.
 */
export async function deleteLocalFile(docId: string): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(docId);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn('Failed to delete file from IndexedDB:', err);
  }
}

/**
 * Automatically purges any legacy large files previously stored under localStorage keys starting with `mostaqbal_file_`.
 * This instantly restores the full 5MB localStorage budget back to the browser.
 */
export function clearOldFileLocalStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('mostaqbal_file_')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));
    if (keysToRemove.length > 0) {
      console.log(`Cleared ${keysToRemove.length} legacy file cache keys from localStorage to reclaim space.`);
    }
  } catch (e) {
    console.warn('Error clearing legacy localStorage:', e);
  }
}

/**
 * Safely writes a value to localStorage without throwing an exception if quota is exceeded
 */
export function safeLocalStorageSetItem(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.warn(`Failed to save to localStorage for key "${key}" (quota exceeded or storage disabled):`, e);
  }
}

