import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import declaration from './extension.json' with { type: 'json' };
import { CanvasError, createCanvas, joinSession } from '@github/copilot-sdk/extension';

const here = path.dirname(fileURLToPath(import.meta.url));
const liveServers = new Map();

const mermaid = `flowchart LR
  C[Customer] -->|"Message"| I[Inbound Support Channel]
  I --> M["model.py\nclassify_ticket(message)"]
  M --> N["Normalize text\nmessage.lower()"]
  N --> H{"Contains\n'hacked'?"}
  H -->|"Yes"| S[Security]
  H -->|"No"| L{"Contains\n'login'?"}
  L -->|"Yes"| T[Technical]
  L -->|"No"| G[General]
  S --> R[Predicted category]
  T --> R
  G --> R

  style C fill:#eef2ff,stroke:#4f46e5
  style I fill:#eff6ff,stroke:#2563eb
  style M fill:#f8fafc,stroke:#475569
  style N fill:#f8fafc,stroke:#475569
  style S fill:#fef2f2,stroke:#dc2626
  style T fill:#fff7ed,stroke:#ea580c
  style G fill:#f0fdf4,stroke:#16a34a
  style R fill:#ecfeff,stroke:#0891b2`;

async function startServer(instanceId) {
  const existing = liveServers.get(instanceId);
  if (existing) return existing.url;

  const html = await fs.readFile(path.join(here, 'index.html'), 'utf8');
  const server = http.createServer((request, response) => {
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/api/mermaid' && request.method === 'GET') {
      response.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store'
      });
      response.end(JSON.stringify({ mermaid }));
      return;
    }
    if (url.pathname !== '/') {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    response.end(html);
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new CanvasError('SERVER_START_FAILED', 'Could not bind the architecture canvas server.');
  }

  const record = { server, url: `http://127.0.0.1:${address.port}/` };
  liveServers.set(instanceId, record);
  return record.url;
}

async function stopServer(instanceId) {
  const record = liveServers.get(instanceId);
  if (!record) return;
  liveServers.delete(instanceId);
  await new Promise(resolve => record.server.close(resolve));
}

const actionHandlers = {
  get_mermaid: async () => ({ mermaid })
};

await joinSession({
  canvases: declaration.canvases.map(canvas => createCanvas({
    ...canvas,
    actions: canvas.actions?.map(action => ({
      ...action,
      handler: actionHandlers[action.name]
    })),
    open: async ({ instanceId }) => {
      try {
        return await startServer(instanceId);
      } catch (error) {
        if (error instanceof CanvasError) throw error;
        throw new CanvasError('CANVAS_OPEN_FAILED', 'Could not open the architecture canvas.');
      }
    },
    onClose: async ({ instanceId }) => {
      await stopServer(instanceId);
    }
  }))
});
