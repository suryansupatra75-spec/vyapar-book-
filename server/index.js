import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataFile = process.env.DATA_FILE || path.join(rootDir, 'data', 'store.json');
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '0.0.0.0';

const store = createStore(dataFile);
const app = createApp(store, { distDir });

function getLocalNetworkUrls(listenPort) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${listenPort}`);
      }
    }
  }
  return urls;
}

app.listen(port, host, () => {
  console.log(`VyaparBook server running at http://localhost:${port}`);
  for (const lanUrl of getLocalNetworkUrls(port)) {
    console.log(`Open on mobile (same Wi-Fi): ${lanUrl}`);
  }
});
