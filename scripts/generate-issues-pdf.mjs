import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dirname, '..', 'Mostaqbal-Archive-Issues-and-Fixes.pdf');

const GREEN = '#277D38';
const DARK = '#1E4A28';
const MUTED = '#5B6B5E';
const LINE = '#D7E4D8';
const CARD = '#F6FAF6';
const PROBLEM_BG = '#FDF4F2';
const PROBLEM = '#B42318';
const FIX_BG = '#EEF8F0';
const FIX = '#17632A';
const WHITE = '#FFFFFF';
const INK = '#1A2B1E';
const WHY_BG = '#F7F4EC';
const WHY = '#7A5C12';

const issues = [
  {
    n: '01',
    date: '14 Aug 2026',
    title: 'Add / delete / clear archive stayed on one device',
    problem:
      'Deleting a project, adding a project, or clicking Clear Archive updated only the current laptop. Other devices still showed the old list after refresh.',
    cause: 'Projects lived in localStorage. Firestore sync was incomplete, especially for deletions.',
    fix: 'Projects and deletions are now written to Firestore and listened to live, so every device shares the same archive.',
  },
  {
    n: '02',
    date: '14 Aug 2026',
    title: 'Uploads failed with 502 and Firebase Storage 404',
    problem:
      'Saving a project failed. Console showed POST 502 and “Firebase Storage upload failed 404”.',
    cause: 'The Storage bucket was not ready, and the browser was blocked from talking to Firebase Storage.',
    fix: 'Uploads go through the server instead of the browser. Later we connected a Google service account so files land in Cloud Storage.',
  },
  {
    n: '03',
    date: '14–16 Aug 2026',
    title: 'Files appeared in the list but could not be downloaded',
    problem:
      'A friend’s files showed on your account, but download failed: 404, “file is not available in cloud storage”, or Edge “couldn’t be downloaded”.',
    cause:
      'Only the file name was shared. The real file sat on the server’s local disk. Cloud Run does not keep that disk, so another device could not find the bytes.',
    fix: 'Files are stored in Google Cloud Storage with a service account. Downloads use the server file API and work from any device, including a year later.',
  },
  {
    n: '04',
    date: '11 Aug 2026',
    title: 'PDFs downloaded as text files',
    problem: 'When a friend uploaded PDFs, your laptop downloaded them as .txt instead of real PDFs.',
    cause: 'The browser opened the URL without keeping the original file type and name.',
    fix: 'The app fetches the file as a blob, then starts a proper download with the original filename.',
  },
  {
    n: '05',
    date: '1 Aug 2026',
    title: 'Uploading many files was very slow',
    problem: 'Filling the form and uploading many documents took 20–30 seconds before returning home, with no feedback.',
    cause: 'Files were processed one by one, and large files were being pushed into places not meant for them.',
    fix: 'Uploads run in parallel, a loading overlay shows progress, and files go to storage instead of the database.',
  },
  {
    n: '06',
    date: '10–12 Aug 2026',
    title: 'Ask AI failed after publishing (Gemini quota / 500)',
    problem:
      'On the published site, Ask AI returned “Gemini API quota exceeded” or a 500 error. Billing in Google AI Studio also got stuck.',
    cause: 'The live server did not have a working paid key. Gemini free quota ran out, and the Gemini billing screen failed.',
    fix: 'The API key is read from production secrets, not only local .env. We switched Ask AI to Claude (Anthropic). Credits were added so production search works.',
  },
  {
    n: '07',
    date: '13 Aug 2026',
    title: 'Ask AI used too many tokens (cost)',
    problem: 'Each question sent too much document text, so answers were expensive.',
    cause: 'The full archive text was passed to the model instead of only the useful parts.',
    fix: 'Search now sends shorter, relevant excerpts so answers stay accurate and cheaper.',
  },
  {
    n: '08',
    date: '17 Aug 2026',
    title: 'Ask AI empty on other devices after Storage was fixed',
    problem:
      'Downloads worked, but other devices saw “No archived documents to search yet” (Arabic empty-state). The uploader’s device could still ask AI.',
    cause: 'Extracted document text stayed only in the uploader’s browser. Other devices had file links, not the text.',
    fix: 'Other devices now download the file from Storage, extract the text, then search. New uploads also save a small .txt next to the file so the next search is faster.',
  },
  {
    n: '09',
    date: '11 Aug 2026',
    title: 'Needed a user who can view but not change the archive',
    problem: 'Anyone logged in could add or delete projects.',
    cause: 'There was only an admin-style login.',
    fix: 'Added a view-only account: username user, password 456. This user can browse projects and files, but cannot add or delete.',
  },
  {
    n: '10',
    date: '14 Aug 2026',
    title: 'Environment used school / hospital categories',
    problem: 'Opening Environment showed the wrong project types and document list.',
    cause: 'Environment reused the building form.',
    fix: 'Environment now has four categories (treatment plants, networks, solid waste, master plans), the right funded-by list, and the correct document types (Screening, TOR, ESIA, ESMPs, SEP, Scoping TOR). Area, floor, and value were removed from that form.',
  },
  {
    n: '11',
    date: '14 Aug 2026',
    title: 'Form placeholders, input history, and missing funder',
    problem: 'Client and project-name fields showed placeholders. Clicking an input showed old typed values. Royal Hashemite Court was missing from Funded By.',
    cause: 'Browser autocomplete was on, and the funder list was incomplete.',
    fix: 'Placeholders removed, autocomplete turned off on all inputs, and Royal Hashemite Court added to Funded By.',
  },
  {
    n: '12',
    date: '14 Aug 2026',
    title: 'Ask AI showed suggested questions and search history',
    problem: 'The Ask AI page had a suggested-questions section, and the search box remembered previous questions.',
    cause: 'Suggested chips and browser input history were enabled.',
    fix: 'Suggested questions were removed, and autocomplete was disabled on the AI search input.',
  },
  {
    n: '13',
    date: '4 Aug 2026',
    title: 'Number fields allowed negatives and showed arrows',
    problem: 'Area, floor, and value inputs accepted negative numbers and showed up/down spinners.',
    cause: 'Native number inputs with no minimum.',
    fix: 'Only positive numbers are allowed, and the spinner arrows are hidden.',
  },
  {
    n: '14',
    date: '27 Jul 2026',
    title: 'Only one file per document category',
    problem: 'Users could not attach several files under the same document type.',
    cause: 'Each category accepted a single file.',
    fix: 'Multiple files can be added inside the same category.',
  },
  {
    n: '15',
    date: '27 Jul – 1 Aug 2026',
    title: 'Layout looked empty and not company-ready',
    problem:
      'Login, dashboard, header, add-project, and documents pages had too much empty space, a leftover footer, and a weak login look. Arabic/English logo order was wrong.',
    cause: 'Early screens were not designed as a company product.',
    fix: 'Professional login, tighter forms, no footer, user dropdown in the header, Ask AI kept outside the menu, and “Archive new files” hidden behind a button.',
  },
];

const doc = new PDFDocument({
  size: 'A4',
  bufferPages: true,
  autoFirstPage: true,
  margins: { top: 52, bottom: 52, left: 48, right: 48 },
  info: {
    Title: 'Mostaqbal Archive — Issues & Fixes',
    Author: 'Mostaqbal Engineering',
    Subject: 'Problems faced during development and how each one was fixed',
    CreationDate: new Date('2026-08-17'),
  },
});

const stream = fs.createWriteStream(outPath);
doc.pipe(stream);

const contentWidth = () => doc.page.width - 96;

function textHeight(text, font, size, width) {
  doc.font(font).fontSize(size);
  return doc.heightOfString(text, { width, lineGap: 2 });
}

function remaining() {
  return doc.page.height - 52 - doc.y;
}

function newPage() {
  doc.addPage();
  doc.y = 52;
}

function ensure(h) {
  if (remaining() < h) newPage();
}

function block(label, text, bg, color, x, width) {
  const inner = width - 20;
  const h = textHeight(text, 'Helvetica', 9.5, inner) + 24;
  ensure(h + 8);
  const y = doc.y;
  doc.roundedRect(x, y, width, h, 6).fill(bg);
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(color).text(label.toUpperCase(), x + 10, y + 7, {
    lineBreak: false,
  });
  doc.font('Helvetica').fontSize(9.5).fillColor(INK).text(text, x + 10, y + 20, {
    width: inner,
    lineGap: 2,
  });
  doc.y = y + h + 7;
}

// Cover
doc.rect(0, 0, doc.page.width, 8).fill(GREEN);
doc.rect(0, 8, doc.page.width, 250).fill(DARK);
doc.rect(0, 258, doc.page.width, 6).fill(GREEN);

doc.fillColor(WHITE).font('Helvetica').fontSize(10).text('MOSTAQBAL ENGINEERING', 48, 36, {
  characterSpacing: 2.2,
  lineBreak: false,
});
doc.font('Helvetica-Bold').fontSize(28).fillColor(WHITE).text('Issues & Fixes', 48, 86, { lineBreak: false });
doc.font('Helvetica').fontSize(15).fillColor('#C8E6CC').text('Mostaqbal Archive  v2', 48, 124, { lineBreak: false });
doc.font('Helvetica').fontSize(11).fillColor('#D7E8DA').text(
  'A short record of the problems we faced while building the archive, and how each one was fixed. From our work between 27 July and 17 August 2026.',
  48,
  164,
  { width: 380, lineGap: 4 }
);

doc.roundedRect(48, 290, contentWidth(), 72, 10).fill(CARD);
doc.font('Helvetica-Bold').fontSize(9).fillColor(GREEN).text('STATUS', 64, 304, { lineBreak: false });
doc.font('Helvetica-Bold').fontSize(13).fillColor(DARK).text('All listed issues are resolved', 64, 320, { lineBreak: false });
doc.font('Helvetica').fontSize(9.5).fillColor(MUTED).text(
  'Storage, multi-device sync, downloads, and Ask AI now work across devices after connecting Google Cloud Storage.',
  64,
  340,
  { width: contentWidth() - 32 }
);

const stats = [
  { label: 'Issues logged', value: String(issues.length) },
  { label: 'Period', value: '3 weeks' },
  { label: 'Result', value: 'All fixed' },
];
stats.forEach((s, i) => {
  const x = 48 + i * 166;
  doc.roundedRect(x, 382, 154, 58, 10).fill(CARD);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(GREEN).text(s.value, x + 16, 394, { lineBreak: false });
  doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(s.label, x + 16, 418, { lineBreak: false });
});

doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text('What this report covers', 48, 462, { lineBreak: false });
const groups = [
  'Files & storage  —  uploads, 404 downloads, Cloud Storage',
  'Devices  —  add / delete / search not matching across laptops',
  'Ask AI  —  Gemini quota, cost, empty search on other devices',
  'Product  —  Environment form, view-only user, layout polish',
];
groups.forEach((g, i) => {
  const y = 486 + i * 22;
  doc.circle(54, y + 5, 3).fill(GREEN);
  doc.font('Helvetica').fontSize(10).fillColor(INK).text(g, 66, y, { width: contentWidth() - 20, lineBreak: false });
});

// How to read
newPage();
doc.font('Helvetica-Bold').fontSize(16).fillColor(DARK).text('How to read this report', 48, 52, { lineBreak: false });
doc.moveTo(48, 74).lineTo(150, 74).strokeColor(GREEN).lineWidth(2.5).stroke();
doc.font('Helvetica').fontSize(10.5).fillColor(INK).text(
  'Each card is one real problem from our chats. The wording is short on purpose: what broke, why it broke, and what we changed.',
  48,
  88,
  { width: contentWidth(), lineGap: 3 }
);

const legend = [
  { bg: PROBLEM_BG, color: PROBLEM, title: 'Problem', text: 'What you saw on screen or in the network log.' },
  { bg: WHY_BG, color: WHY, title: 'Why', text: 'The real reason, in one or two sentences.' },
  { bg: FIX_BG, color: FIX, title: 'Fix', text: 'What we changed so it does not happen again.' },
];
doc.y = 140;
legend.forEach((item) => {
  const y = doc.y;
  doc.roundedRect(48, y, contentWidth(), 48, 8).fill(item.bg);
  doc.rect(48, y, 6, 48).fill(item.color);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(item.color).text(item.title, 68, y + 10, { lineBreak: false });
  doc.font('Helvetica').fontSize(10).fillColor(INK).text(item.text, 68, y + 26, { lineBreak: false });
  doc.y = y + 58;
});

doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text('Contents', 48, doc.y + 8, { lineBreak: false });
doc.y += 28;
issues.forEach((issue) => {
  ensure(18);
  const y = doc.y;
  doc.font('Helvetica-Bold').fontSize(8).fillColor(GREEN).text(issue.n, 48, y, { lineBreak: false });
  doc.font('Helvetica').fontSize(9).fillColor(INK).text(issue.title, 74, y, { width: 340, lineBreak: false });
  doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(issue.date, 48, y, {
    width: contentWidth(),
    align: 'right',
    lineBreak: false,
  });
  doc.y = y + 16;
});

// Issue cards
issues.forEach((issue) => {
  const innerW = contentWidth() - 28;
  const titleH = textHeight(issue.title, 'Helvetica-Bold', 12, innerW);
  const pH = textHeight(issue.problem, 'Helvetica', 9.5, innerW - 8) + 24;
  const cH = textHeight(issue.cause, 'Helvetica', 9.5, innerW - 8) + 24;
  const fH = textHeight(issue.fix, 'Helvetica', 9.5, innerW - 8) + 24;
  const headerH = 52 + titleH;
  const cardH = headerH + pH + cH + fH + 36;

  ensure(Math.min(cardH, remaining() > 160 ? cardH : 160));
  if (remaining() < 160) newPage();

  const x = 48;
  const startY = doc.y + 4;
  const w = contentWidth();

  // Draw a light frame; height may grow if we page-break mid-card, so we draw sections instead of one big box.
  doc.roundedRect(x, startY, 28, 16, 4).fill(GREEN);
  doc.font('Helvetica-Bold').fontSize(8).fillColor(WHITE).text(issue.n, x, startY + 3, {
    width: 28,
    align: 'center',
    lineBreak: false,
  });
  doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(issue.date, x + 36, startY + 4, { lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(12).fillColor(DARK).text(issue.title, x, startY + 24, {
    width: innerW + 12,
    lineGap: 2,
  });
  doc.y = startY + 24 + titleH + 10;

  block('Problem', issue.problem, PROBLEM_BG, PROBLEM, x, w);
  block('Why', issue.cause, WHY_BG, WHY, x, w);
  block('Fix', issue.fix, FIX_BG, FIX, x, w);
  doc.y += 8;
});

// Closing
ensure(170);
const boxY = doc.y;
doc.roundedRect(48, boxY, contentWidth(), 158, 12).fill(DARK);
doc.font('Helvetica-Bold').fontSize(13).fillColor(WHITE).text('Where we ended', 68, boxY + 18, { lineBreak: false });
doc.font('Helvetica').fontSize(10).fillColor('#D7E8DA').text(
  'The archive list is shared. Files live in Google Cloud Storage, so they can be downloaded from any device later. Ask AI reads those same files, so a colleague can search documents they did not upload. A view-only user can browse without changing data.',
  68,
  boxY + 42,
  { width: contentWidth() - 40, lineGap: 3.5 }
);
doc.font('Helvetica').fontSize(10).fillColor('#C8E6CC').text(
  'Keep the service-account secret in AI Studio. After a code change, Apply / republish so every laptop uses the same version.',
  68,
  boxY + 108,
  { width: contentWidth() - 40, lineGap: 3.5 }
);

// Headers / footers on every page
const range = doc.bufferedPageRange();
for (let i = range.start; i < range.start + range.count; i++) {
  doc.switchToPage(i);
  const pageNo = i + 1;
  const total = range.count;
  doc.save();
  doc.rect(0, 0, doc.page.width, 6).fill(GREEN);
  doc.moveTo(48, doc.page.height - 34).lineTo(doc.page.width - 48, doc.page.height - 34);
  doc.strokeColor(LINE).lineWidth(0.7).stroke();
  doc.font('Helvetica').fontSize(8).fillColor(MUTED);
  doc.text('Mostaqbal Archive  ·  Internal report  ·  27 Jul – 17 Aug 2026', 48, doc.page.height - 26, {
    lineBreak: false,
  });
  doc.text(`${pageNo} / ${total}`, 48, doc.page.height - 26, {
    width: contentWidth(),
    align: 'right',
    lineBreak: false,
  });
  doc.restore();
}

doc.end();

await new Promise((resolve, reject) => {
  stream.on('finish', resolve);
  stream.on('error', reject);
});

console.log('Wrote', outPath);
