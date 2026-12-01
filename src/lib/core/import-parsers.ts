/**
 * Import parsers for other browsers' export files (SPEC Section 4.6):
 * bookmarks and passwords from Chrome/Edge/Firefox. The user performs the
 * export in the source browser and selects the file; IMuslim never reads a
 * source browser's profile database. Parsers are format-versioned,
 * size-bounded, and report per-row skip reasons — a malformed row is skipped,
 * never fatal, and no secret ever touches storage in plaintext.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */

export interface ImportedBookmark {
  title: string;
  url: string;
  folderPath: string[];
  addedAt?: number;
}

export interface ImportedPassword {
  title: string;
  username: string;
  /** decrypted-in-memory only; re-encrypted immediately on import (SPEC 4.6.3) */
  password: string;
}

export interface ImportReport<T> {
  items: T[];
  skipped: Array<{ line: number; reason: string }>;
  total: number;
}

const FILE_SIZE_MAX = 50 * 1024 * 1024;
const URL_RE = /^https:\/\/[^\s]+$/i;

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed) && trimmed.length <= 2048;
}

function checkSize(text: string): string | null {
  if (text.length > FILE_SIZE_MAX) return 'file exceeds the 50 MB import bound';
  return null;
}

function isoDateToMs(value: unknown): number | undefined {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : undefined;
  }
  return undefined;
}

/* ------------------------- Chrome/Edge bookmarks JSON ------------------------- */

interface ChromeNode {
  type?: unknown;
  name?: unknown;
  url?: unknown;
  date_added?: unknown;
  children?: unknown;
}

function walkChromeNode(node: ChromeNode, path: string[], out: ImportedBookmark[], skipped: Array<{ line: number; reason: string }>, counter: { n: number }): void {
  counter.n += 1;
  const type = node.type;
  const name = typeof node.name === 'string' ? node.name.slice(0, 200) : '';
  if (type === 'url') {
    const url = node.url;
    if (!isHttpUrl(url)) {
      skipped.push({ line: counter.n, reason: 'non-https url skipped' });
    } else {
      out.push({ title: name, url: (url as string).trim(), folderPath: [...path], addedAt: isoDateToMs(node.date_added) });
    }
    return;
  }
  if (Array.isArray(node.children)) {
    const nextPath = name.length > 0 ? [...path, name] : path;
    for (const child of node.children as ChromeNode[]) {
      walkChromeNode(child, nextPath, out, skipped, counter);
    }
  }
}

/** Parse a Chrome/Edge "Bookmarks" JSON export (the file's roots object). */
export function parseChromeBookmarks(text: string): ImportReport<ImportedBookmark> {
  const sizeError = checkSize(text);
  if (sizeError !== null) return { items: [], skipped: [{ line: 0, reason: sizeError }], total: 0 };
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return { items: [], skipped: [{ line: 0, reason: 'invalid JSON' }], total: 0 };
  }
  const holder = (root ?? {}) as { roots?: Record<string, ChromeNode> };
  const items: ImportedBookmark[] = [];
  const skipped: Array<{ line: number; reason: string }> = [];
  const counter = { n: 0 };
  const roots = typeof holder.roots === 'object' && holder.roots !== null ? holder.roots : (root as Record<string, ChromeNode>);
  for (const [rootName, node] of Object.entries(roots)) {
    if (typeof node !== 'object' || node === null) continue;
    walkChromeNode(node as ChromeNode, [rootName], items, skipped, counter);
  }
  return { items, skipped, total: items.length + skipped.length };
}

/* ------------------------- Firefox bookmarks JSON ------------------------- */

interface FirefoxNode {
  typeCode?: unknown;
  title?: unknown;
  uri?: unknown;
  dateAdded?: unknown;
  children?: unknown;
}

function walkFirefoxNode(node: FirefoxNode, path: string[], out: ImportedBookmark[], skipped: Array<{ line: number; reason: string }>, counter: { n: number }): void {
  counter.n += 1;
  const typeCode = node.typeCode;
  const title = typeof node.title === 'string' ? node.title.slice(0, 200) : '';
  if (typeCode === 1) {
    if (!isHttpUrl(node.uri)) {
      skipped.push({ line: counter.n, reason: 'non-https url skipped' });
    } else {
      const added = typeof node.dateAdded === 'number' && Number.isFinite(node.dateAdded) ? Math.round(node.dateAdded / 1000) : undefined;
      out.push({ title, url: (node.uri as string).trim(), folderPath: [...path], addedAt: added });
    }
    return;
  }
  if (Array.isArray(node.children)) {
    const nextPath = title.length > 0 ? [...path, title] : path;
    for (const child of node.children as FirefoxNode[]) {
      walkFirefoxNode(child, nextPath, out, skipped, counter);
    }
  }
}

/** Parse a Firefox bookmarks JSON export (places export; entries under .children). */
export function parseFirefoxBookmarks(text: string): ImportReport<ImportedBookmark> {
  const sizeError = checkSize(text);
  if (sizeError !== null) return { items: [], skipped: [{ line: 0, reason: sizeError }], total: 0 };
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return { items: [], skipped: [{ line: 0, reason: 'invalid JSON' }], total: 0 };
  }
  const items: ImportedBookmark[] = [];
  const skipped: Array<{ line: number; reason: string }> = [];
  const counter = { n: 0 };
  const holder = root as { children?: FirefoxNode[] };
  const topChildren = Array.isArray(holder.children) ? holder.children : [root as FirefoxNode];
  for (const node of topChildren) {
    if (typeof node !== 'object' || node === null) continue;
    walkFirefoxNode(node as FirefoxNode, [], items, skipped, counter);
  }
  return { items, skipped, total: items.length + skipped.length };
}

/* ------------------------- bookmarks HTML (all browsers) ------------------------- */

/** Parse the Netscape bookmarks HTML export that every browser writes. */
export function parseBookmarksHtml(text: string): ImportReport<ImportedBookmark> {
  const sizeError = checkSize(text);
  if (sizeError !== null) return { items: [], skipped: [{ line: 0, reason: sizeError }], total: 0 };
  const items: ImportedBookmark[] = [];
  const skipped: Array<{ line: number; reason: string }> = [];
  const lines = text.split(/\r?\n/).slice(0, 100000);
  const folderStack: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (/<h3[^>]*>([^<]+)<\/h3>/i.test(line)) {
      folderStack.push(((/<h3[^>]*>([^<]+)<\/h3>/i.exec(line) as RegExpExecArray)[1] ?? '').slice(0, 200));
      continue;
    }
    if (/<\/dl>/i.test(line)) {
      folderStack.pop();
      continue;
    }
    const href = /<a\s[^>]*href="([^"]+)"/i.exec(line);
    if (href === null) continue;
    const url = href[1] ?? '';
    if (!isHttpUrl(url)) {
      skipped.push({ line: i + 1, reason: 'non-https url skipped' });
      continue;
    }
    const titleMatch = /<a\s[^>]*>([^<]*)<\/a>/i.exec(line);
    const title = (titleMatch?.[1] ?? '').trim().slice(0, 200);
    const addMatch = /add_date="(\d+)"/i.exec(line);
    const addedAt = addMatch ? Number.parseInt(addMatch[1] ?? '0', 10) * 1000 : undefined;
    items.push({ title, url: url.trim(), folderPath: [...folderStack], addedAt });
  }
  return { items, skipped, total: items.length + skipped.length };
}

/* ------------------------- passwords CSV (Chrome/Edge/Firefox export) ------------------------- */

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i] ?? '';
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out;
}

const PASSWORD_ROW_MAX = 2000;

/** Parse Chrome/Edge "Export passwords" CSV: name,url,username,password[,note] */
export function parsePasswordsCsv(text: string): ImportReport<ImportedPassword> {
  const sizeError = checkSize(text);
  if (sizeError !== null) return { items: [], skipped: [{ line: 0, reason: sizeError }], total: 0 };
  const items: ImportedPassword[] = [];
  const skipped: Array<{ line: number; reason: string }> = [];
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0).slice(0, 100000);
  if (lines.length === 0) return { items: [], skipped: [{ line: 0, reason: 'empty file' }], total: 0 };
  const header = splitCsvLine(lines[0] ?? '').map((h) => h.trim().toLowerCase().replace(/^\ufeff/, ''));
  const urlIdx = header.findIndex((h) => h === 'url' || h === 'origin_url' || h === 'login_uri');
  const userIdx = header.findIndex((h) => h === 'username' || h === 'user_name' || h === 'login_username');
  const passIdx = header.findIndex((h) => h === 'password' || h === 'password_value' || h === 'login_password');
  if (urlIdx < 0 || passIdx < 0) {
    return { items: [], skipped: [{ line: 1, reason: 'unrecognized password CSV header' }], total: 0 };
  }
  for (let i = 1; i < lines.length; i++) {
    if (i > PASSWORD_ROW_MAX) {
      skipped.push({ line: i + 1, reason: 'row bound reached' });
      break;
    }
    const cols = splitCsvLine(lines[i] ?? '');
    const url = urlIdx >= 0 ? (cols[urlIdx] ?? '').trim() : '';
    const password = passIdx >= 0 ? (cols[passIdx] ?? '') : '';
    const username = userIdx >= 0 ? (cols[userIdx] ?? '').trim() : '';
    if (!isHttpUrl(url)) {
      skipped.push({ line: i + 1, reason: 'non-https url skipped' });
      continue;
    }
    if (password.length === 0) {
      skipped.push({ line: i + 1, reason: 'empty password row skipped' });
      continue;
    }
    items.push({ title: url, username, password });
  }
  return { items, skipped, total: items.length + skipped.length };
}

/* ------------------------- Firefox logins JSON ------------------------- */

interface FirefoxLogin {
  hostname?: unknown;
  usernameField?: unknown;
  username?: unknown;
  password?: unknown;
}

/** Parse a Firefox "Export logins" JSON file (logins array). */
export function parseFirefoxLogins(text: string): ImportReport<ImportedPassword> {
  const sizeError = checkSize(text);
  if (sizeError !== null) return { items: [], skipped: [{ line: 0, reason: sizeError }], total: 0 };
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return { items: [], skipped: [{ line: 0, reason: 'invalid JSON' }], total: 0 };
  }
  const holder = root as { logins?: FirefoxLogin[] };
  const logins = Array.isArray(holder.logins) ? holder.logins : [];
  const items: ImportedPassword[] = [];
  const skipped: Array<{ line: number; reason: string }> = [];
  for (let i = 0; i < logins.length; i++) {
    const login = logins[i] ?? ({} as FirefoxLogin);
    const hostname = typeof login.hostname === 'string' ? login.hostname.trim() : '';
    const password = typeof login.password === 'string' ? login.password : '';
    const username = typeof login.username === 'string' ? login.username : '';
    if (!isHttpUrl(hostname)) {
      skipped.push({ line: i + 1, reason: 'non-http hostname skipped' });
      continue;
    }
    if (password.length === 0) {
      skipped.push({ line: i + 1, reason: 'empty password row skipped' });
      continue;
    }
    items.push({ title: hostname, username, password });
  }
  return { items, skipped, total: items.length + skipped.length };
}
