import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { AppError } from './store.js';

export function createApp(store, options = {}) {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/state', async (_req, res) => {
    const state = await store.getDashboardState();
    res.json(state);
  });

  app.put('/api/settings', async (req, res) => {
    const settings = await store.updateSettings(req.body || {});
    res.json(settings);
  });

  // Items catalog
  app.post('/api/items', async (req, res) => {
    const item = await store.createItem(req.body || {});
    res.status(201).json(item);
  });

  app.put('/api/items/:id', async (req, res) => {
    const item = await store.updateItem(req.params.id, req.body || {});
    res.json(item);
  });

  app.delete('/api/items/:id', async (req, res) => {
    const removed = await store.deleteItem(req.params.id);
    res.json(removed);
  });

  // Shops
  app.post('/api/shops', async (req, res) => {
    const shop = await store.createShop(req.body || {});
    res.status(201).json(shop);
  });

  app.put('/api/shops/:id', async (req, res) => {
    const shop = await store.updateShop(req.params.id, req.body || {});
    res.json(shop);
  });

  app.delete('/api/shops/:id', async (req, res) => {
    const force = req.query.force === 'true';
    const removed = await store.deleteShop(req.params.id, { force });
    res.json(removed);
  });

  // Bills
  app.post('/api/bills', async (req, res) => {
    const created = await store.createBill(req.body || {});
    res.status(201).json(created);
  });

  app.put('/api/bills/:id', async (req, res) => {
    const updated = await store.updateBill(req.params.id, req.body || {});
    res.json(updated);
  });

  app.delete('/api/bills/:id', async (req, res) => {
    const force = req.query.force === 'true';
    const removed = await store.deleteBill(req.params.id, { force });
    res.json(removed);
  });

  // Payments
  app.post('/api/payments', async (req, res) => {
    const payment = await store.recordPayment(req.body || {});
    res.status(201).json(payment);
  });

  app.delete('/api/payments/:id', async (req, res) => {
    const removed = await store.deletePayment(req.params.id);
    res.json(removed);
  });

  // Backup & Demo
  app.get('/api/export', async (_req, res) => {
    const data = await store.exportData();
    res.setHeader('Content-Disposition', 'attachment; filename="vyaparbook-backup.json"');
    res.json(data);
  });

  app.post('/api/import', async (req, res) => {
    const result = await store.importData(req.body);
    res.json(result);
  });

  app.post('/api/demo', async (_req, res) => {
    const result = await store.loadDemoData();
    res.json(result);
  });

  // Serve built frontend in production if dist exists
  const distDir = options.distDir;
  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    const indexHtml = path.join(distDir, 'index.html');
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api') && fs.existsSync(indexHtml)) {
        return res.sendFile(indexHtml);
      }
      next();
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
