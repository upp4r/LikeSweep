// Runs every scenario of mock-likes.html at the same time, in headless Chrome. Usage: node test/run.mjs
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
const root = path.join(import.meta.dirname, '..');
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'].find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error('Chrome not found: set CHROME=/path/to/chrome');
const clean = (r) => r.wronglyRemoved === 0 && r.counted === r.old + r.neu;
const all = (r) => clean(r) && r.status === 'done' && r.oldLeft === 0 && r.neu === 0;
const stopped = (r, why) => clean(r) && r.status === 'paused' && r.error && why.test(r.message);
const EXPECT = {
  turkish: (r) => all(r) && r.old === 40, english: (r) => all(r) && r.old === 40, dayFirst: (r) => all(r) && r.old > 0 && r.old < 12,
  filterDropped: (r) => all(r) && r.old === 40, filterSilentlyLost: (r) => stopped(r, /shows posts from/) && r.old === 25, endDateLost: (r) => stopped(r, /shows posts from/) && r.old === 25,
  oddPost: (r) => all(r) && r.old === 39 && r.oddLeft === 1 && /1 post left alone/.test(r.message),
  oddPosts: (r) => all(r) && r.old === 34 && r.oddLeft === 6 && /6 posts left alone/.test(r.message),
  oddLost: (r) => stopped(r, /shows posts from/) && r.old === 25, oddResume: (r) => all(r) && r.old === 34 && r.pausedOk,
  menusChanged: (r) => stopped(r, /window did not open/) && r.old === 0, dateIgnored: (r) => stopped(r, /date could not be set/) && r.old === 0, noDates: (r) => stopped(r, /Could not read the posts' dates/) && r.old === 0,
  nothingOld: (r) => all(r) && r.counted === 0, limit: (r) => clean(r) && r.status === 'done' && r.old === 7,
  noLimitDate: (r) => r.status === 'done' && r.left === 0 && r.counted === 20, pauseResume: (r) => all(r) && r.old === 40 && r.pausedOk,
  cutOffApplied: (r) => r.status === 'done' && r.counted === 40 && r.old === 35 && !r.neu && !r.oldLeft, cutOffNotApplied: (r) => all(r) && r.old === 40,
};
const names = Object.keys(EXPECT);
const host = `<!doctype html><body>${names.map((n) => `<iframe width="300" height="330" src="/your_activity/interactions/likes/?s=${n}"></iframe>`).join('')}
<script>onmessage = (e) => fetch('/result', { method: 'POST', body: JSON.stringify(e.data) })</script>`;
let proc, failed = 0, left = names.length;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'likesweep-'));
const finish = async (code) => {
  server.close(); server.closeAllConnections();
  await new Promise((r) => { proc.once('exit', r); proc.kill(); });
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  process.exit(code);
};
const server = http.createServer((q, a) => {
  const url = q.url.split('?')[0];
  if (url === '/result') {
    let b = ''; q.on('data', (c) => (b += c)).on('end', () => {
      a.end(); const r = JSON.parse(b), ok = EXPECT[r.s](r); if (!ok) failed++;
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.s.padEnd(19)} old ${r.old}, new ${r.neu}, ${r.status}: ${r.message}${ok ? '' : `\n      ${JSON.stringify(r)}`}`);
      if (!--left) { console.log(`\n${names.length - failed}/${names.length} passed`); finish(failed ? 1 : 0); }
    }); return;
  }
  if (url.startsWith('/img/')) { a.setHeader('content-type', 'image/svg+xml'); return a.end('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'); }
  if (url.endsWith('.js')) { a.setHeader('content-type', 'text/javascript'); return a.end(fs.readFileSync(path.join(root, path.basename(url)))); }
  a.setHeader('content-type', 'text/html');
  a.end(url === '/' ? host : fs.readFileSync(path.join(root, 'test/mock-likes.html')));
}).listen(0, '127.0.0.1', () => {
  proc = spawn(chrome, ['--headless=new', '--no-first-run', '--window-size=1600,1200', `--user-data-dir=${dir}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
});
setTimeout(() => { console.log(`TIMEOUT: ${left} scenario(s) did not finish`); finish(1); }, 90000).unref();
