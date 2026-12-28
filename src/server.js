// The local app: the page and the API on this computer only, for development and tests.
import http from 'node:http';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { API_HEADERS, SECURITY_HEADERS, answerApi, errorAnswer, readJsonBody, splitPath } from './api.js';
import { createStore } from './store.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

// Fixed list of files that may be served. Request paths are never used to build a file path.
const STATIC_FILES = {
  'index.html': 'text/html; charset=utf-8',
  'app.js': 'text/javascript; charset=utf-8',
  'style.css': 'text/css; charset=utf-8',
};

function sendJson(res, { status, body }) {
  const text = JSON.stringify(body);
  res.writeHead(status, { ...API_HEADERS, 'Content-Length': Buffer.byteLength(text) });
  res.end(text);
}

function sendStatic(res, name) {
  let content;
  try {
    content = readFileSync(path.join(PUBLIC_DIR, name));
  } catch {
    return sendJson(res, errorAnswer('NOT_FOUND'));
  }
  res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': STATIC_FILES[name], 'Content-Length': content.length });
  res.end(content);
}

/** Gives api.js one event at a time from the file that holds all events. */
function eventStore(store) {
  return {
    get(eventId) {
      const { events } = store.load();
      return Object.hasOwn(events, eventId) ? events[eventId] : undefined;
    },
    put(event) {
      const data = store.load();
      data.events[event.id] = event;
      store.save(data);
    },
    delete(eventId) {
      const data = store.load();
      delete data.events[eventId];
      store.save(data);
    },
  };
}

export function createServer(filePath) {
  const store = eventStore(createStore(filePath));

  return http.createServer(async (req, res) => {
    try {
      const pathname = (req.url ?? '/').split('?')[0];
      const parts = splitPath(pathname);
      if (parts === null) return sendJson(res, errorAnswer('NOT_FOUND'));

      if (parts[0] === 'api') {
        const input = req.method === 'POST' ? await readJsonBody(req) : null;
        return sendJson(res, answerApi(store, req.method, parts.slice(1), input, crypto.randomUUID()));
      }

      if (req.method === 'GET') {
        if (parts.length === 0) return sendStatic(res, 'index.html');
        if (parts.length === 2 && parts[0] === 'e') return sendStatic(res, 'index.html');
        if (parts.length === 1 && Object.hasOwn(STATIC_FILES, parts[0]) && pathname !== '/index.html') {
          return sendStatic(res, parts[0]);
        }
      }
      return sendJson(res, errorAnswer('NOT_FOUND'));
    } catch {
      if (!res.headersSent) sendJson(res, errorAnswer('UNAVAILABLE'));
      else res.end();
    }
  });
}

// Start only when run directly (npm start).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dataFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data.json');
  let server;
  try {
    server = createServer(dataFile);
  } catch (err) {
    console.error(`Cannot start: ${err.message}`);
    console.error('The data file was not changed. Fix or remove it and start again.');
    process.exit(1);
  }
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '127.0.0.1', () => {
    console.log(`MEVEE is running at http://127.0.0.1:${port}`);
  });
}
