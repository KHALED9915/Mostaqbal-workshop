import { clipDocumentTextForQuery } from '../../aiSearchContext';
import { Project, ProjectDocument } from '../types';
import { getLocalFileBlob } from './indexedDB';
import { mapWithConcurrency, uploadFileToStorage } from './uploadHelpers';

/** Detect corrupted/binary text saved by older extractors. */
export function isReadableExtractedText(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 15) return false;

  const sample = trimmed.slice(0, 4000).toLowerCase();
  const binaryMarkers = ['%pdf-', 'endobj', 'endstream', 'xref', '[content_types].xml', 'word/document.xml'];
  if (binaryMarkers.some((marker) => sample.includes(marker))) return false;
  if (/^pk[\x03\x04]/i.test(trimmed) || /^pk/i.test(trimmed.slice(0, 4))) return false;

  const sampleLen = Math.min(trimmed.length, 5000);
  let controlChars = 0;
  for (let i = 0; i < sampleLen; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 9 || (code > 13 && code < 32)) controlChars++;
  }
  if (controlChars / sampleLen > 0.08) return false;
  if (!/[A-Za-z\u0600-\u06FF0-9]/.test(trimmed)) return false;

  return true;
}

export async function extractTextFromBuffer(buffer: ArrayBuffer, fileName: string): Promise<string> {
  try {
    const response = await fetch(`/api/extract-text?name=${encodeURIComponent(fileName)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream'
      },
      body: buffer
    });

    if (!response.ok) return '';
    const result = await response.json();
    const text = result.text || '';
    return isReadableExtractedText(text) ? text : '';
  } catch (err) {
    console.error('Text extraction failed:', err);
    return '';
  }
}

export async function extractTextFromFile(file: File | Blob, fileName: string): Promise<string> {
  return extractTextFromBuffer(await file.arrayBuffer(), fileName);
}

function canExtractFromName(fileName: string): boolean {
  return /\.(pdf|docx?|xlsx?|txt|csv)$/i.test(fileName || '');
}

async function fetchBlob(url: string): Promise<Blob | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return blob.size > 0 ? blob : null;
  } catch (err) {
    console.warn('Failed to fetch file for AI search:', url, err);
    return null;
  }
}

/** Save extracted text next to the file in Storage so other devices can search. */
export async function saveExtractedTextSidecar(storagePath: string, text: string): Promise<void> {
  if (!storagePath || !isReadableExtractedText(text)) return;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  await uploadFileToStorage(null, `${storagePath}.txt`, blob);
}

async function enrichDocument(doc: ProjectDocument): Promise<ProjectDocument> {
  if (doc.extractedText && isReadableExtractedText(doc.extractedText)) return doc;

  if (doc.fileUrl) {
    const sidecar = await fetchBlob(`${doc.fileUrl}.txt`);
    if (sidecar) {
      const text = (await sidecar.text()).trim();
      if (isReadableExtractedText(text)) {
        return { ...doc, extractedText: text, indexed: true };
      }
    }
  }

  let blob = await getLocalFileBlob(doc.id);
  if (!blob && doc.fileUrl && canExtractFromName(doc.fileName || doc.fileUrl)) {
    blob = await fetchBlob(doc.fileUrl);
  }
  if (!blob) return { ...doc, extractedText: '' };

  const extractedText = await extractTextFromFile(blob, doc.fileName);
  if (!extractedText.trim()) {
    return { ...doc, extractedText: '' };
  }

  return { ...doc, extractedText, indexed: true };
}

/** True when at least one in-scope file still needs text extracted before search. */
export function projectsNeedTextEnrichment(projects: Project[]): boolean {
  return projects.some((project) =>
    (project.documents || []).some((doc) => {
      if (doc.extractedText && isReadableExtractedText(doc.extractedText)) return false;
      return Boolean(doc.fileUrl) || canExtractFromName(doc.fileName);
    })
  );
}

/** Slim payload for /api/ai-search — large files are clipped to query-matched excerpts only. */
export function toAiSearchPayload(projects: Project[], query: string) {
  return projects.map((project) => ({
    id: project.id,
    nameAr: project.nameAr,
    nameEn: project.nameEn,
    departmentId: project.departmentId,
    projectTypeId: project.projectTypeId,
    clientAr: project.clientAr,
    clientEn: project.clientEn,
    valueAr: project.valueAr,
    valueEn: project.valueEn,
    fundedBy: project.fundedBy,
    year: project.year,
    descriptionAr: project.descriptionAr,
    descriptionEn: project.descriptionEn,
    floors: project.floors,
    totalArea: project.totalArea,
    documents: (project.documents || []).map((doc) => ({
      id: doc.id,
      type: doc.type,
      fileName: doc.fileName,
      titleAr: doc.titleAr,
      titleEn: doc.titleEn,
      extractedText: clipDocumentTextForQuery(doc.extractedText || '', query)
    }))
  }));
}

/** Backfill extractedText from IndexedDB, then from cloud files, before AI search. */
export async function enrichProjectsForSearch(projects: Project[]): Promise<Project[]> {
  if (!projectsNeedTextEnrichment(projects)) return projects;
  return mapWithConcurrency(projects, 4, async (project) => ({
    ...project,
    documents: await mapWithConcurrency(project.documents || [], 4, (doc) => enrichDocument(doc))
  }));
}

export function countDocumentsWithExtractedText(projects: Project[]): number {
  return projects
    .flatMap((p) => p.documents || [])
    .filter((d) => d.extractedText && isReadableExtractedText(d.extractedText)).length;
}

/** Other devices have file links but not local extracted text until search runs. */
export function countSearchableDocuments(projects: Project[]): number {
  return projects
    .flatMap((p) => p.documents || [])
    .filter((d) =>
      Boolean(d.fileUrl) ||
      (d.extractedText && isReadableExtractedText(d.extractedText))
    ).length;
}
