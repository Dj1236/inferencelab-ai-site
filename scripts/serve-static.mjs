// Minimal static server for the export in out/ (used by Playwright and for local preview).
// Usage: node scripts/serve-static.mjs [dir] [port]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { brotliCompressSync } from "node:zlib";

const root = resolve(process.argv[2] ?? "out");
const port = Number(process.argv[3] ?? 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname));
  let file = join(root, path);
  if (!file.startsWith(root)) return res.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    const type = types[extname(file)] ?? "application/octet-stream";
    // Compress text like the production host does, so local Lighthouse runs measure realistic transfer sizes.
    if (/text|javascript|json|svg/.test(type) && /\bbr\b/.test(req.headers["accept-encoding"] ?? "")) {
      return res.writeHead(200, { "content-type": type, "content-encoding": "br" }).end(brotliCompressSync(body));
    }
    res.writeHead(200, { "content-type": type }).end(body);
  } catch {
    const notFound = await readFile(join(root, "404.html")).catch(() => "");
    res.writeHead(404, { "content-type": "text/html; charset=utf-8" }).end(notFound);
  }
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} on http://127.0.0.1:${port}`));
