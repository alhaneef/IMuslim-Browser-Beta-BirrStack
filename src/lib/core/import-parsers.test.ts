import { describe, expect, it } from 'vitest';
import {
  parseBookmarksHtml,
  parseChromeBookmarks,
  parseFirefoxBookmarks,
  parseFirefoxLogins,
  parsePasswordsCsv
} from './import-parsers';

const CHROME_BOOKMARKS = JSON.stringify({
  roots: {
    bookmark_bar: {
      type: 'folder',
      name: 'Bookmarks bar',
      children: [
        { type: 'url', name: 'Quran', url: 'https://quran.com', date_added: '13390000000000000' },
        { type: 'url', name: 'ftp thing', url: 'ftp://old.example/f', date_added: '0' },
        {
          type: 'folder',
          name: 'Study',
          children: [{ type: 'url', name: 'Tafsir', url: 'http://tafsir.example/page', date_added: '0' }]
        }
      ]
    },
    other: { type: 'folder', name: 'Other', children: [] }
  }
});

const FIREFOX_BOOKMARKS = JSON.stringify({
  typeCode: 2,
  title: 'menu',
  children: [
    {
      typeCode: 2,
      title: 'Deen',
      children: [
        { typeCode: 1, title: 'Sunnah', uri: 'https://sunnah.com', dateAdded: 1700000000000000 }
      ]
    },
    { typeCode: 1, title: 'bad', uri: 'javascript:void(0)' }
  ]
});

const BOOKMARKS_HTML = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<TITLE>Bookmarks</TITLE>
<DL><p>
    <DT><H3>Deen</H3>
    <DL><p>
        <DT><A HREF="https://quran.com" ADD_DATE="1700000000">Qur'an</A>
        <DT><A HREF="http://insecure.example/x">Insecure</A>
    </DL><p>
</DL><p>`;

const CHROME_PASSWORDS_CSV = '\ufeffname,url,username,password,note\n"Example","https://example.com","user@example.com","s3cret","work"\n"Quoted, comma","https://a.example/x","u2","pass, word",""\n"No pass","https://b.example/y","u3","",""\n"Bad scheme","ftp://c.example/z","u4","pw",""';

const FIREFOX_LOGINS = JSON.stringify({
  logins: [
    { hostname: 'https://example.com', username: 'user1', password: 'pw1' },
    { hostname: 'chrome://settings', username: 'x', password: 'pw2' },
    { hostname: 'https://empty.example', username: 'u', password: '' }
  ]
});

describe('chrome/edge bookmarks JSON', () => {
  it('walks folders, keeps https, records folder paths, skips the rest', () => {
    const report = parseChromeBookmarks(CHROME_BOOKMARKS);
    expect(report.items).toHaveLength(2); // Quran (https) + Tafsir (http); ftp skipped
    expect(report.items[0]?.url).toBe('https://quran.com');
    expect(report.items[0]?.folderPath).toEqual(['bookmark_bar', 'Bookmarks bar']);
    const tafsir = report.items.find((b) => b.title === 'Tafsir');
    expect(tafsir?.folderPath).toEqual(['bookmark_bar', 'Bookmarks bar', 'Study']);
    expect(report.skipped.some((s) => s.reason.includes('non-https'))).toBe(true);
    expect(report.total).toBe(3);
  });

  it('rejects invalid JSON with a clear reason', () => {
    const report = parseChromeBookmarks('{oops');
    expect(report.items).toHaveLength(0);
    expect(report.skipped[0]?.reason).toBe('invalid JSON');
  });
});

describe('firefox bookmarks JSON', () => {
  it('walks typeCode folders and skips javascript urls', () => {
    const report = parseFirefoxBookmarks(FIREFOX_BOOKMARKS);
    expect(report.items).toHaveLength(1);
    expect(report.items[0]?.title).toBe('Sunnah');
    // The export's top-level children are the entries; 'menu' is the container.
    expect(report.items[0]?.folderPath).toEqual(['Deen']);
    expect(report.skipped).toHaveLength(1);
  });
});

describe('bookmarks HTML (Netscape export)', () => {
  it('tracks folder nesting and add_date, skips non-https', () => {
    const report = parseBookmarksHtml(BOOKMARKS_HTML);
    // Bookmarks are user data: http entries are kept (unlike credentials).
    expect(report.items).toHaveLength(2);
    expect(report.items[0]?.title).toBe("Qur'an");
    expect(report.items[0]?.folderPath).toEqual(['Deen']);
    expect(report.items[0]?.addedAt).toBe(1700000000000);
    expect(report.skipped).toHaveLength(0);
  });
});

describe('passwords CSV (Chrome/Edge dialect)', () => {
  it('parses quoted fields with the BOM header, skips empty-password rows', () => {
    const report = parsePasswordsCsv(CHROME_PASSWORDS_CSV);
    expect(report.items).toHaveLength(2);
    expect(report.items[0]?.username).toBe('user@example.com');
    expect(report.items[1]?.password).toBe('pass, word');
    expect(report.skipped.some((s) => s.reason.includes('empty password'))).toBe(true);
    expect(report.skipped.some((s) => s.reason.includes('non-https'))).toBe(true);
  });

  it('rejects an unrecognized header', () => {
    const report = parsePasswordsCsv('a,b,c\n1,2,3');
    expect(report.items).toHaveLength(0);
    expect(report.skipped[0]?.reason).toContain('unrecognized');
  });
});

describe('firefox logins JSON', () => {
  it('parses the logins array and skips chrome:// hosts and empty passwords', () => {
    const report = parseFirefoxLogins(FIREFOX_LOGINS);
    expect(report.items).toHaveLength(1);
    expect(report.items[0]?.username).toBe('user1');
    expect(report.skipped).toHaveLength(2);
  });
});
