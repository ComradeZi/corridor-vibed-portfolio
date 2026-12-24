// Serves fire16.html on this computer only. YouTube won't play inside a page opened straight from disk.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { exec } from 'node:child_process';

const page = new URL('./fire16.html', import.meta.url), url = 'http://localhost:5516/';
const show = () => { if (!process.argv.includes('--quiet')) exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`); };

createServer(async (req, res) => {
  if (req.url.split('?')[0] !== '/') { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'referrer-policy': 'strict-origin-when-cross-origin', 'cache-control': 'no-store' });
  res.end(await readFile(page));
}).on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.log(`Already running at ${url}`);
  show();
}).listen(5516, 'localhost', () => {
  console.log(`Playing at ${url}  Close this window to stop.`);
  show();
});
