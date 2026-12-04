import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStore } from '../server/store.js';
import { createApp } from '../server/app.js';

async function startTestServer() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vyaparbook-test-'));
  const filePath = path.join(dir, 'store.json');
  const store = createStore(filePath);
  const app = createApp(store);
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, baseUrl, dir };
}

async function apiJson(baseUrl, urlPath, options = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('Express Billing & Payments API', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await startTestServer();
  });

  afterEach(async () => {
    await new Promise((resolve) => ctx.server.close(resolve));
    await fs.rm(ctx.dir, { recursive: true, force: true });
  });

  it('supports full business flow: items, shops, bills, partial & FIFO payments', async () => {
    // 1. Add items with rates
    const itemRes = await apiJson(ctx.baseUrl, '/api/items', {
      method: 'POST',
      body: JSON.stringify({ name: 'Sugar 5kg', rate: 225, unit: 'pkt' }),
    });
    expect(itemRes.status).toBe(201);
    const sugar = itemRes.data;

    // 2. Add shop
    const shopRes = await apiJson(ctx.baseUrl, '/api/shops', {
      method: 'POST',
      body: JSON.stringify({ name: 'Patel Mart', phone: '9999999999', area: 'Station' }),
    });
    expect(shopRes.status).toBe(201);
    const shop = shopRes.data;

    // 3. Create bill #1 with initial partial payment
    const bill1Res = await apiJson(ctx.baseUrl, '/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        shopId: shop.id,
        date: '2026-12-01',
        items: [{ itemId: sugar.id, name: sugar.name, unit: sugar.unit, qty: 4, rate: 225 }],
        discount: 100,
        initialPayment: { amount: 300, method: 'Cash' },
      }),
    });
    expect(bill1Res.status).toBe(201);
    expect(bill1Res.data.bill.billNumber).toBe('BILL-1001');
    expect(bill1Res.data.bill.totalAmount).toBe(800); // 900 - 100

    // 4. Create bill #2 unpaid
    const bill2Res = await apiJson(ctx.baseUrl, '/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        shopId: shop.id,
        date: '2026-12-02',
        items: [{ itemId: sugar.id, name: sugar.name, unit: sugar.unit, qty: 2, rate: 225 }],
      }),
    });
    expect(bill2Res.status).toBe(201);
    expect(bill2Res.data.bill.billNumber).toBe('BILL-1002');
    expect(bill2Res.data.bill.totalAmount).toBe(450);

    // 5. Record lump-sum payment of 700 -> should settle bill1 (500 remaining) and pay 200 on bill2
    const payRes = await apiJson(ctx.baseUrl, '/api/payments', {
      method: 'POST',
      body: JSON.stringify({
        shopId: shop.id,
        amount: 700,
        method: 'UPI',
        date: '2026-12-03',
      }),
    });
    expect(payRes.status).toBe(201);
    expect(payRes.data.allocations).toEqual([
      { billId: bill1Res.data.bill.id, amount: 500 },
      { billId: bill2Res.data.bill.id, amount: 200 },
    ]);

    // 6. Verify dashboard state
    const stateRes = await apiJson(ctx.baseUrl, '/api/state');
    expect(stateRes.status).toBe(200);
    expect(stateRes.data.overall).toEqual({
      totalBilled: 1250,
      totalPaid: 1000,
      totalPending: 250,
      netBalance: 250,
    });
    const updatedBill1 = stateRes.data.bills.find((b) => b.id === bill1Res.data.bill.id);
    const updatedBill2 = stateRes.data.bills.find((b) => b.id === bill2Res.data.bill.id);
    expect(updatedBill1.status).toBe('paid');
    expect(updatedBill2.status).toBe('partial');
    expect(updatedBill2.pendingAmount).toBe(250);
  });

  it('guards against accidental deletion of shops/bills with history unless forced', async () => {
    const shopRes = await apiJson(ctx.baseUrl, '/api/shops', {
      method: 'POST',
      body: JSON.stringify({ name: 'Test Shop' }),
    });
    const shopId = shopRes.data.id;

    const billRes = await apiJson(ctx.baseUrl, '/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        shopId,
        items: [{ name: 'Soap', qty: 10, rate: 25, unit: 'pcs' }],
        initialPayment: { amount: 100, method: 'Cash' },
      }),
    });
    const billId = billRes.data.bill.id;

    // Deleting bill with payment without force returns 409
    const delBillConflict = await apiJson(ctx.baseUrl, `/api/bills/${billId}`, {
      method: 'DELETE',
    });
    expect(delBillConflict.status).toBe(409);

    // Deleting shop with bills without force returns 409
    const delShopConflict = await apiJson(ctx.baseUrl, `/api/shops/${shopId}`, {
      method: 'DELETE',
    });
    expect(delShopConflict.status).toBe(409);

    // Force delete shop removes shop, bills, and payments cleanly
    const delShopForce = await apiJson(ctx.baseUrl, `/api/shops/${shopId}?force=true`, {
      method: 'DELETE',
    });
    expect(delShopForce.status).toBe(200);

    const stateRes = await apiJson(ctx.baseUrl, '/api/state');
    expect(stateRes.data.shops).toHaveLength(0);
    expect(stateRes.data.bills).toHaveLength(0);
    expect(stateRes.data.payments).toHaveLength(0);
  });

  it('supports demo loading, settings update, and backup export/import', async () => {
    const demoRes = await apiJson(ctx.baseUrl, '/api/demo', { method: 'POST' });
    expect(demoRes.status).toBe(200);

    const settingsRes = await apiJson(ctx.baseUrl, '/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ businessName: 'Dad Enterprises', currency: '$' }),
    });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.data.businessName).toBe('Dad Enterprises');

    const exported = await apiJson(ctx.baseUrl, '/api/export');
    expect(exported.status).toBe(200);
    expect(exported.data.shops.length).toBeGreaterThan(0);

    const imported = await apiJson(ctx.baseUrl, '/api/import', {
      method: 'POST',
      body: JSON.stringify(exported.data),
    });
    expect(imported.status).toBe(200);
    expect(imported.data.imported).toBe(true);
  });
});
