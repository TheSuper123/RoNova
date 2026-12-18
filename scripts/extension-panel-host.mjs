import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';

export async function hostExtensionPanel() {
  const directory = resolve('apps/extension/.output/chrome-mv3');
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const server = createServer(async (request, response) => {
    const path = resolve(directory, '.' + new URL(request.url, 'http://localhost').pathname);
    if (!path.startsWith(directory + sep)) { response.writeHead(404).end(); return; }
    try {
      const file = await readFile(path);
      response.writeHead(200, {
        'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
        'Content-Security-Policy': "script-src 'self'; object-src 'none';",
      }).end(file);
    } catch { response.writeHead(404).end(); }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `http://127.0.0.1:${server.address().port}/options.html`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
