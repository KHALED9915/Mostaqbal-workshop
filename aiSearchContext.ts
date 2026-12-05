/**
 * Query-aware context builder for /api/ai-search.
 * Keeps Claude prompts under a char budget so requests stay fast
 * and do not hit "prompt is too long" / token-limit 400s.
 */

/** Total extracted-file text allowed in one Claude prompt (~7k tokens). */
export const DOC_TEXT_CHAR_BUDGET = 28_000;
export const RETRY_DOC_TEXT_CHAR_BUDGET = 12_000;
/** One large PDF/Word/Excel file may contribute only this much. */
export const MAX_CHARS_PER_DOC = 7_000;
export const MAX_PROMPT_CHARS = 55_000;
const CHUNK_SIZE = 1_400;
const CHUNK_OVERLAP = 160;
const MAX_CHUNKS = 16;
const MAX_CHUNKS_PER_DOC = 4;

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'was', 'were', 'what', 'which', 'with', 'from',
  'this', 'that', 'have', 'has', 'had', 'not', 'but', 'you', 'your', 'our',
  'how', 'when', 'where', 'who', 'can', 'could', 'would', 'should', 'please',
  'tell', 'give', 'list', 'show', 'about', 'into', 'than', 'then', 'them',
  'their', 'there', 'these', 'those', 'does', 'did', 'any', 'all', 'also',
  'project', 'document', 'documents', 'file', 'files',
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'ما', 'هو', 'هي', 'هل', 'أو', 'او',
  'ثم', 'هذا', 'هذه', 'ذلك', 'تلك', 'التي', 'الذي', 'كان', 'كانت', 'كما',
  'قد', 'لم', 'لن', 'إن', 'ان', 'مع', 'بين', 'كل', 'بعض', 'أي', 'اي',
  'مشروع', 'المشروع', 'مستند', 'المستند', 'ملف', 'الملف', 'وثيقة', 'الوثيقة'
]);

export interface SearchDocument {
  id?: string;
  type?: string;
  fileName?: string;
  titleAr?: string;
  titleEn?: string;
  extractedText?: string;
}

export interface SearchProject {
  id?: string;
  nameAr?: string;
  nameEn?: string;
  departmentId?: string;
  projectTypeId?: string;
  clientAr?: string;
  clientEn?: string;
  valueAr?: string;
  valueEn?: string;
  fundedBy?: string;
  year?: string | number;
  descriptionAr?: string;
  descriptionEn?: string;
  floors?: string | number;
  totalArea?: string | number;
  documents?: SearchDocument[];
}

export interface BuiltArchivePrompt {
  prompt: string;
  usedExcerptCount: number;
  totalChunkCount: number;
  usedDocTextChars: number;
  projectsWithText: number;
}

interface RankedChunk {
  projectId: string;
  documentKey: string;
  text: string;
  score: number;
  order: number;
}

export function extractQueryTerms(query: string): string[] {
  const tokens = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
  return [...new Set(tokens)];
}

export function chunkText(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  if (cleaned.length <= CHUNK_SIZE) return [cleaned];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    let end = Math.min(start + CHUNK_SIZE, cleaned.length);
    if (end < cleaned.length) {
      const slice = cleaned.slice(start, end);
      const lastBreak = Math.max(
        slice.lastIndexOf('\n\n'),
        slice.lastIndexOf('\n'),
        slice.lastIndexOf(' ')
      );
      if (lastBreak > CHUNK_SIZE * 0.45) {
        end = start + lastBreak;
      }
    }
    const chunk = cleaned.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= cleaned.length) break;
    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }
  return chunks;
}

export function scoreChunk(chunk: string, terms: string[]): number {
  if (terms.length === 0) return 1;
  const lower = chunk.toLowerCase();
  let score = 0;
  for (const term of terms) {
    let idx = 0;
    let hits = 0;
    while (hits < 8) {
      idx = lower.indexOf(term, idx);
      if (idx === -1) break;
      score += term.length >= 5 ? 2.5 : 1.4;
      hits += 1;
      idx += term.length;
    }
  }
  if (terms.length >= 2) {
    const phrase = terms.slice(0, 4).join(' ');
    if (lower.includes(phrase)) score += 10;
  }
  return score;
}

function documentBoost(doc: SearchDocument, project: SearchProject, terms: string[]): number {
  if (terms.length === 0) return 0;
  const haystack = [
    doc.type,
    doc.fileName,
    doc.titleAr,
    doc.titleEn,
    project.nameAr,
    project.nameEn,
    project.clientAr,
    project.clientEn
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return terms.reduce((sum, term) => sum + (haystack.includes(term) ? 4 : 0), 0);
}

function selectRelevantChunks(
  projects: SearchProject[],
  terms: string[],
  budget: number
): { selected: RankedChunk[]; totalChunkCount: number; projectsWithText: number } {
  const allChunks: RankedChunk[] = [];
  let projectsWithText = 0;

  for (const project of projects) {
    let projectHasText = false;
    for (const doc of project.documents || []) {
      const text = typeof doc.extractedText === 'string' ? doc.extractedText.trim() : '';
      if (text.length < 15) continue;
      projectHasText = true;
      const boost = documentBoost(doc, project, terms);
      const pieces = chunkText(text);
      pieces.forEach((piece, order) => {
        const queryScore = scoreChunk(piece, terms);
        const recencyBias = terms.length === 0 ? Math.max(0, 3 - order * 0.15) : 0;
        allChunks.push({
          projectId: String(project.id || ''),
          documentKey: String(doc.id || `${doc.fileName || 'doc'}:${doc.type || ''}`),
          text: piece,
          score: queryScore + boost + recencyBias,
          order
        });
      });
    }
    if (projectHasText) projectsWithText += 1;
  }

  const totalChunkCount = allChunks.length;
  if (allChunks.length === 0) {
    return { selected: [], totalChunkCount, projectsWithText };
  }

  const maxScore = Math.max(...allChunks.map((chunk) => chunk.score));
  const ranked = [...allChunks].sort((a, b) => {
    if (maxScore <= 1) return a.order - b.order || a.projectId.localeCompare(b.projectId);
    if (b.score !== a.score) return b.score - a.score;
    return a.order - b.order;
  });

  const perDocCount = new Map<string, number>();
  const perDocChars = new Map<string, number>();
  const selected: RankedChunk[] = [];
  let usedChars = 0;

  for (const chunk of ranked) {
    if (selected.length >= MAX_CHUNKS) break;
    const docCount = perDocCount.get(chunk.documentKey) || 0;
    const docChars = perDocChars.get(chunk.documentKey) || 0;
    if (docCount >= MAX_CHUNKS_PER_DOC) continue;
    if (docChars + chunk.text.length > MAX_CHARS_PER_DOC) continue;
    if (usedChars + chunk.text.length > budget && selected.length > 0) continue;
    selected.push(chunk);
    perDocCount.set(chunk.documentKey, docCount + 1);
    perDocChars.set(chunk.documentKey, docChars + chunk.text.length);
    usedChars += chunk.text.length;
    if (usedChars >= budget) break;
  }

  return { selected, totalChunkCount, projectsWithText };
}

function formatProjectMetadata(project: SearchProject): string {
  return `ID: ${project.id || 'N/A'}
Name (Arabic): ${project.nameAr || 'N/A'}
Name (English): ${project.nameEn || 'N/A'}
Department: ${project.departmentId || 'N/A'}
Project Type / Facility Category: ${project.projectTypeId || 'N/A'}
Client (Arabic): ${project.clientAr || 'N/A'}
Client (English): ${project.clientEn || 'N/A'}
Financial Value (Arabic): ${project.valueAr || 'N/A'}
Financial Value (English): ${project.valueEn || 'N/A'}
Funded By: ${project.fundedBy || 'N/A'}
Execution Year: ${project.year ?? 'N/A'}
Scope / Description (Arabic): ${project.descriptionAr || 'N/A'}
Scope / Description (English): ${project.descriptionEn || 'N/A'}
Number of Floors: ${project.floors ?? 'N/A'}
Total Area: ${project.totalArea ? `${project.totalArea} m²` : 'N/A'}`;
}

function formatDocumentExcerpts(
  doc: SearchDocument,
  excerpts: string[],
  usedFullText: boolean,
  hasSourceText: boolean
): string {
  const fileMeta = `Document Category/Section: ${doc.type || 'N/A'}
Document File Name: ${doc.fileName || 'N/A'}
Document Title (Arabic): ${doc.titleAr || 'N/A'}
Document Title (English): ${doc.titleEn || 'N/A'}`;

  if (excerpts.length === 0) {
    if (hasSourceText) {
      return `${fileMeta}
(File text exists, but it was not among the most relevant excerpts for this question.)`;
    }
    return `${fileMeta}
(Uploaded file exists in archive but no readable text was extracted yet — use project metadata above if relevant)`;
  }

  const label = usedFullText
    ? 'Uploaded File Content (extracted text)'
    : 'Relevant excerpts from uploaded file (not the full document)';
  return `${fileMeta}
${label}:
"""
${excerpts.join('\n\n[...]\n\n')}
"""`;
}

export function buildArchivePrompt(
  query: string,
  projects: SearchProject[],
  budget = DOC_TEXT_CHAR_BUDGET
): BuiltArchivePrompt {
  const terms = extractQueryTerms(query);
  const { selected, totalChunkCount, projectsWithText } = selectRelevantChunks(projects, terms, budget);

  const excerptsByDoc = new Map<string, RankedChunk[]>();
  for (const chunk of selected) {
    const list = excerptsByDoc.get(chunk.documentKey) || [];
    list.push(chunk);
    excerptsByDoc.set(chunk.documentKey, list);
  }
  for (const list of excerptsByDoc.values()) {
    list.sort((a, b) => a.order - b.order);
  }

  const usedFullText = selected.length === totalChunkCount && totalChunkCount > 0;
  let usedDocTextChars = 0;

  const contextParts = projects.map((project) => {
    const docsContext = (project.documents || [])
      .map((doc) => {
        const key = String(doc.id || `${doc.fileName || 'doc'}:${doc.type || ''}`);
        const chunks = excerptsByDoc.get(key) || [];
        const excerpts = chunks.map((chunk) => chunk.text);
        usedDocTextChars += excerpts.reduce((sum, text) => sum + text.length, 0);
        const raw = typeof doc.extractedText === 'string' ? doc.extractedText.trim() : '';
        const hasText = raw.length >= 15;
        return formatDocumentExcerpts(doc, excerpts, usedFullText, hasText);
      })
      .join('\n\n');

    return `=============================
PROJECT FORM DATA (manually entered by engineer):
${formatProjectMetadata(project)}

UPLOADED DOCUMENTS BY CATEGORY:
${docsContext || '(No documents uploaded for this project)'}
=============================`;
  }).join('\n\n');

  const excerptNote = usedFullText || selected.length === 0
    ? ''
    : `
CONTEXT LIMIT:
Only the most relevant excerpts from the selected files are included (not every page).
If the answer is not in these excerpts or in the project form data, say it is not available in the current archive slice.
`;

  const prompt = `
You are the AI Archival Brain of "MOSTAQBAL Engineering Archive" (أرشيف المستقبل الهندسي).
Answer the user's question using BOTH sources below:
1. PROJECT FORM DATA — names, client, values, funder, scope, floors, area, department, and facility type entered manually.
2. UPLOADED DOCUMENTS — extracted text from PDF, Word, and Excel files in each category (BOQ, design report, codes, drawings, or environmental studies such as ESIA, ESMP, SEP, TOR).

INSTRUCTIONS:
1. Combine information from project metadata AND uploaded file content. Do not ignore either source.
2. When file content contains the answer (quantities, codes, specs, drawing notes), quote it from the uploaded document section and cite that document.
3. When the answer is only in the project form (client name, project value, scope description), cite the project metadata.
4. If the answer is not in either source, say clearly it is not available in the current archive.
5. Be technically exact. Quote numbers, codes, and values exactly as written.
6. Answer in the same language as the user's query (Arabic for Arabic, English for English).
7. Return citations for every project/document you used.
8. Keep the answer focused. Do not invent pages or clauses that are not in the context.
${excerptNote}
User's Query: "${query}"

MOSTAQBAL Archive Context:
${contextParts}
`.trim();

  return {
    prompt,
    usedExcerptCount: selected.length,
    totalChunkCount,
    usedDocTextChars,
    projectsWithText
  };
}

export function hasReadableDocumentText(projects: SearchProject[]): boolean {
  return projects.some((project) =>
    (project.documents || []).some((doc) => {
      const text = typeof doc.extractedText === 'string' ? doc.extractedText.trim() : '';
      return text.length >= 15;
    })
  );
}

/**
 * Shrink a large file to the passages that match the question.
 * The full file is never sent to Claude — only these excerpts.
 */
export function clipDocumentTextForQuery(
  text: string,
  query: string,
  maxChars = MAX_CHARS_PER_DOC
): string {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (cleaned.length <= maxChars) return cleaned;

  const terms = extractQueryTerms(query);
  const pieces = chunkText(cleaned);
  const scored = pieces.map((piece, order) => ({
    piece,
    order,
    score: scoreChunk(piece, terms)
  }));
  const maxScore = scored.reduce((best, item) => Math.max(best, item.score), 0);

  scored.sort((a, b) => {
    if (terms.length === 0 || maxScore <= 1) return a.order - b.order;
    if (b.score !== a.score) return b.score - a.score;
    return a.order - b.order;
  });

  const picked: typeof scored = [];
  let used = 0;
  for (const item of scored) {
    if (picked.length >= MAX_CHUNKS_PER_DOC) break;
    if (used + item.piece.length > maxChars && picked.length > 0) continue;
    picked.push(item);
    used += item.piece.length;
    if (used >= maxChars) break;
  }

  picked.sort((a, b) => a.order - b.order);
  return picked.map((item) => item.piece).join('\n\n[...]\n\n');
}
