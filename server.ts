import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import Anthropic from '@anthropic-ai/sdk';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { PDFParse } from 'pdf-parse';
import {
  ensureUploadRoot,
  handleFileDownload,
  isValidStoragePath,
  storeUploadedFile
} from './serverStorage';
import {
  buildArchivePrompt,
  DOC_TEXT_CHAR_BUDGET,
  hasReadableDocumentText,
  MAX_PROMPT_CHARS,
  RETRY_DOC_TEXT_CHAR_BUDGET,
  type SearchProject
} from './aiSearchContext';

const CLAUDE_SEARCH_MODEL = process.env.CLAUDE_SEARCH_MODEL || 'claude-sonnet-4-5';
const CLAUDE_FAST_MODEL = process.env.CLAUDE_FAST_MODEL || 'claude-haiku-4-5';
const CLAUDE_EXTRACT_MODEL = process.env.CLAUDE_EXTRACT_MODEL || 'claude-haiku-4-5';
const SEARCH_MAX_OUTPUT_TOKENS = 4096;
const FIREBASE_STORAGE_BUCKET =
  process.env.FIREBASE_STORAGE_BUCKET || 'gen-lang-client-0618658373.firebasestorage.app';

const ARCHIVE_RESULT_TOOL: Anthropic.Tool = {
  name: 'archive_search_result',
  description: 'Return the MOSTAQBAL archive search answer with citations.',
  input_schema: {
    type: 'object',
    properties: {
      answer: {
        type: 'string',
        description: 'Detailed Markdown answer for the user'
      },
      citations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            projectId: { type: 'string' },
            projectNameAr: { type: 'string' },
            projectNameEn: { type: 'string' },
            documentId: { type: 'string' },
            documentNameAr: { type: 'string' },
            documentNameEn: { type: 'string' }
          },
          required: ['projectId']
        }
      }
    },
    required: ['answer', 'citations']
  }
};

async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return (result.text || '').trim();
  } finally {
    await parser.destroy();
  }
}

function formatClaudeError(error: unknown): string {
  const err = error as {
    message?: string;
    status?: number;
    error?: { type?: string; message?: string };
    cause?: { code?: string };
  };

  let message = err?.error?.message || err?.message || '';

  try {
    const parsed = JSON.parse(message);
    if (parsed?.error?.message) message = parsed.error.message;
  } catch {
    // keep original message
  }

  const causeCode = err?.cause?.code || '';
  const status = err?.status;

  if (causeCode === 'UND_ERR_HEADERS_TIMEOUT' || message.includes('fetch failed')) {
    return 'AI service timed out while waiting for a response. Please try again in a moment.';
  }
  if (status === 429 || /rate_limit|quota|too many requests/i.test(message)) {
    return 'Claude API rate limit exceeded. Please wait a minute and try again, or check your Anthropic plan limits.';
  }
  if (status === 401 || status === 403 || /invalid.*api.?key|authentication|unauthorized|permission/i.test(message)) {
    return 'Invalid or unauthorized Anthropic API key. Please check ANTHROPIC_API_KEY in your .env / host secrets.';
  }
  if (status === 404 || /not_found|model/i.test(message) && /not found|does not exist/i.test(message)) {
    return 'The configured Claude model is unavailable. Set CLAUDE_SEARCH_MODEL in .env (e.g. claude-sonnet-4-5).';
  }
  if (status === 529 || /overloaded/i.test(message)) {
    return 'Claude is temporarily overloaded. Please try again in a moment.';
  }
  if (isPromptTooLongError(error)) {
    return 'The selected files are too large for one question. Narrow the document category or ask a more specific question.';
  }

  return message || 'Failed to complete AI processing';
}

function isPromptTooLongError(error: unknown): boolean {
  const err = error as {
    message?: string;
    error?: { type?: string; message?: string };
  };
  const message = `${err?.error?.message || ''} ${err?.message || ''}`;
  return /prompt.{0,20}too long|too many tokens|context.?window|maximum context|token.?limit|input is too long/i.test(message);
}

function detectFileType(fileName: string, queryType: string): string {
  const extensionMap: Record<string, string> = {
    pdf: 'pdf',
    doc: 'docx',
    docx: 'docx',
    xls: 'xlsx',
    xlsx: 'xlsx',
    csv: 'xlsx'
  };

  if (fileName) {
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    if (extensionMap[ext]) return extensionMap[ext];
  }

  const normalizedQuery = queryType.toLowerCase();
  if (extensionMap[normalizedQuery]) return extensionMap[normalizedQuery];

  return '';
}

function detectFileTypeFromBuffer(buffer: Buffer, fileName: string, queryType: string): string {
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === '%PDF') {
    return 'pdf';
  }
  if (buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b) {
    return 'zip';
  }
  return detectFileType(fileName, queryType);
}

function isReadableExtractedText(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 15) return false;

  const sample = trimmed.slice(0, 4000).toLowerCase();
  const binaryMarkers = ['%pdf-', 'endobj', 'endstream', 'xref', '[content_types].xml', 'word/document.xml', 'pk\\x03\\x04'];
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

async function extractZipOfficeText(buffer: Buffer): Promise<string> {
  try {
    const docx = await mammoth.extractRawText({ buffer });
    const text = (docx.value || '').trim();
    if (isReadableExtractedText(text)) return text;
  } catch {
    // try spreadsheet next
  }

  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetTexts: string[] = [];
    for (const name of workbook.SheetNames) {
      const sheet = workbook.Sheets[name];
      const text = XLSX.utils.sheet_to_txt(sheet);
      if (text.trim()) {
        sheetTexts.push(`[Sheet: ${name}]\n${text}`);
      }
    }
    const text = sheetTexts.join('\n\n').trim();
    if (isReadableExtractedText(text)) return text;
  } catch {
    // fall through
  }

  return '';
}

function textFromClaudeMessage(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((block): block is Anthropic.TextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

async function extractWithClaudePdf(buffer: Buffer): Promise<string> {
  try {
    if (buffer.length > 15 * 1024 * 1024) return '';
    const ai = getAIClient();
    const response = await ai.messages.create({
      model: CLAUDE_EXTRACT_MODEL,
      max_tokens: 8192,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: buffer.toString('base64')
              }
            },
            {
              type: 'text',
              text: 'Extract ALL readable Arabic and English text from this engineering archive document. Include dates, order numbers, specifications, tables, and values exactly as written. Return ONLY the extracted plain text with no commentary.'
            }
          ]
        }
      ]
    });
    const text = textFromClaudeMessage(response.content);
    return isReadableExtractedText(text) ? text : '';
  } catch (err) {
    console.warn('Claude PDF document extraction failed:', err);
    return '';
  }
}

async function extractDocumentText(buffer: Buffer, fileName: string, queryType: string): Promise<string> {
  const kind = detectFileTypeFromBuffer(buffer, fileName, queryType);

  if (kind === 'pdf') {
    try {
      const text = await extractPdfText(buffer);
      if (isReadableExtractedText(text)) return text;
    } catch (err) {
      console.warn('pdf-parse failed, trying Claude PDF fallback:', err);
    }
    return extractWithClaudePdf(buffer);
  }

  if (kind === 'zip' || kind === 'docx' || kind === 'xlsx') {
    // Office files: local parsers only (Claude document API is PDF-focused)
    return extractZipOfficeText(buffer);
  }

  return '';
}

const app = express();
const PORT = 3000;

// Lazy-loaded AI client to handle potential startup credential absences gracefully
let aiClient: Anthropic | null = null;
function getAIClient() {
  if (!aiClient) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.warn('AI Search warning: ANTHROPIC_API_KEY environment variable is not set!');
      throw new Error(
        'ANTHROPIC_API_KEY environment variable is required. Add it to .env locally and to your host secrets in production.'
      );
    }
    aiClient = new Anthropic({ apiKey });
    console.log('AI Search: Anthropic Claude client initialized successfully');
  }
  return aiClient;
}

// 1. API ENDPOINTS

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    anthropicKeyConfigured: Boolean(process.env.ANTHROPIC_API_KEY),
    aiProvider: 'claude',
    storageBucket: FIREBASE_STORAGE_BUCKET
  });
});

/**
 * Receive a file from the browser and store it in Firebase Storage via a service account.
 * The browser never talks to Google directly, so CORS is not involved.
 */
app.post('/api/storage/upload', express.raw({ type: '*/*', limit: '100mb' }), async (req, res) => {
  try {
    const storagePath = String(req.query.path || '').replace(/^\/+/, '').trim();
    if (!isValidStoragePath(storagePath)) {
      res.status(400).json({ error: 'Invalid storage path' });
      return;
    }

    const buffer = req.body as Buffer;
    if (!buffer || buffer.length === 0) {
      res.status(400).json({ error: 'No file data received' });
      return;
    }

    const contentType = String(
      req.query.contentType || req.headers['content-type'] || 'application/octet-stream'
    );

    const stored = await storeUploadedFile(storagePath, buffer, contentType);
    res.json({ success: true, fileUrl: stored.fileUrl, name: storagePath, source: stored.source });
  } catch (error: unknown) {
    console.error('Storage upload proxy error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to upload file to storage',
    });
  }
});

app.get(/^\/api\/files\/.+/, (req, res) => {
  void handleFileDownload(req, res);
});

// Document Text Extraction
app.post('/api/extract-text', express.raw({ type: '*/*', limit: '50mb' }), async (req, res) => {
  try {
    const fileType = String(req.query.type || '').toLowerCase();
    const fileName = String(req.query.name || '');
    const buffer = req.body as Buffer;

    if (!buffer || buffer.length === 0) {
      res.status(400).json({ error: 'No raw file data received' });
      return;
    }

    let extractedText = await extractDocumentText(buffer, fileName, fileType);

    res.json({
      success: true,
      text: extractedText,
      length: extractedText.length,
      readable: isReadableExtractedText(extractedText)
    });
  } catch (error: any) {
    console.error('Error during text extraction:', error);
    res.status(500).json({ error: error.message || 'Failed to extract text content' });
  }
});

// AI-powered RAG Search over documents
app.post('/api/ai-search', express.json({ limit: '50mb' }), async (req, res) => {
  try {
    const { query, projects } = req.body;
    console.log(`[AI Search Step 1] Received query: "${query}"`);

    if (!query || !query.trim()) {
      console.error('[AI Search Error] Missing or empty query parameter');
      res.status(400).json({ error: 'Query parameter is required' });
      return;
    }

    console.log('[AI Search Step 2] Initializing Claude API Client...');
    const ai = getAIClient();
    const projectList: SearchProject[] = Array.isArray(projects) ? projects : [];
    const usesDocumentText = hasReadableDocumentText(projectList);
    const searchModel = usesDocumentText ? CLAUDE_SEARCH_MODEL : CLAUDE_FAST_MODEL;
    console.log(`[AI Search Step 3] Active search context contains ${projectList.length} filtered projects.`);

    let built = buildArchivePrompt(query, projectList, DOC_TEXT_CHAR_BUDGET);
    if (built.prompt.length > MAX_PROMPT_CHARS) {
      console.warn(
        `[AI Search] Prompt ${built.prompt.length} chars exceeds ${MAX_PROMPT_CHARS}. Shrinking file excerpts.`
      );
      built = buildArchivePrompt(query, projectList, RETRY_DOC_TEXT_CHAR_BUDGET);
    }
    console.log(
      `[AI Search Step 4] Prompt budget: ${built.prompt.length} prompt chars, ${built.usedDocTextChars} file chars from ${built.usedExcerptCount}/${built.totalChunkCount} excerpts across ${built.projectsWithText} projects.`
    );

    console.log(`[AI Search Step 5] Sending generated prompt context to Claude model: "${searchModel}"...`);
    const createSearchMessage = (prompt: string) =>
      ai.messages.create({
        model: searchModel,
        max_tokens: SEARCH_MAX_OUTPUT_TOKENS,
        tools: [ARCHIVE_RESULT_TOOL],
        tool_choice: { type: 'tool', name: 'archive_search_result' },
        messages: [{ role: 'user', content: prompt }]
      });

    let response;
    try {
      response = await createSearchMessage(built.prompt);
    } catch (firstError) {
      if (!isPromptTooLongError(firstError)) throw firstError;
      console.warn('[AI Search] Prompt exceeded the model limit. Retrying with a smaller excerpt budget...');
      built = buildArchivePrompt(query, projectList, RETRY_DOC_TEXT_CHAR_BUDGET);
      response = await createSearchMessage(built.prompt);
    }

    console.log('[AI Search Step 6] Successfully received response from Claude API.');
    const toolBlock = response.content.find(
      (block): block is Anthropic.ToolUseBlock =>
        block.type === 'tool_use' && block.name === 'archive_search_result'
    );

    if (!toolBlock) {
      throw new Error('Claude did not return a structured archive_search_result payload.');
    }

    const parsedRes = toolBlock.input as {
      answer?: string;
      citations?: unknown[];
    };

    if (!parsedRes || typeof parsedRes.answer !== 'string') {
      throw new Error('Claude returned an invalid archive search payload.');
    }

    const result = {
      answer: parsedRes.answer,
      citations: Array.isArray(parsedRes.citations) ? parsedRes.citations : [],
      usedExcerpts: usesDocumentText
    };

    console.log(`[AI Search Step 7] Completed parsing response with ${result.citations.length} citations. Returning to client.`);
    res.json(result);

  } catch (error: unknown) {
    console.error('[AI Search Step Error] AI Search controller failed:', error);
    res.status(500).json({
      error: formatClaudeError(error),
      details: error instanceof Error ? error.stack || '' : ''
    });
  }
});

// 2. MIDDLEWARE / STATIC SERVING ROUTER

async function startServer() {
  await ensureUploadRoot();
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[MOSTAQBAL SERVER] running on http://localhost:${PORT}`);
  });
}

startServer();
