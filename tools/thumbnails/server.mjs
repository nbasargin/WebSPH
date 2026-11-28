// Serves the thumbnail generator and saves the posted images to public/thumbnails. Local use only.
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const out = join(dir, '../../public/thumbnails');
const files = { '/': ['index.html', 'text/html'], '/dist/generate.js': ['dist/generate.js', 'text/javascript'] };

createServer((req, res) => {
  const save = /^\/save\/([a-z-]+\.webp)$/.exec(req.url ?? '');
  if (req.method === 'POST' && save) {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, save[1]), Buffer.concat(chunks));
      res.writeHead(200).end('saved');
    });
    return;
  }
  const file = files[req.url ?? ''];
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': file[1] }).end(readFileSync(join(dir, file[0])));
}).listen(4301, '127.0.0.1', () => console.log('http://localhost:4301/'));
