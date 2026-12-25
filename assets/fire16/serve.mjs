// Serves fire16.html and its song on this computer only.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { exec } from 'node:child_process';

const FILES = { '/': ['fire16.html', 'text/html; charset=utf-8'], '/forever-is-tomorrow.m4a': ['forever-is-tomorrow.m4a', 'audio/mp4'] }, url = 'http://localhost:5516/';
const show = () => { if (!process.argv.includes('--quiet')) exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`); };

createServer(async (req, res) => {
  const file = FILES[req.url.split('?')[0]];
  if (!file) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': file[1], 'cache-control': 'no-store' });
  res.end(await readFile(new URL(file[0], import.meta.url)));
}).on('error', (err) => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.log(`Already running at ${url}`);
  show();
}).listen(5516, 'localhost', () => {
  console.log(`Playing at ${url}  Close this window to stop.`);
  show();
});
