import { describe, it, expect, beforeEach } from 'vitest';
import { createLocalStore } from '../src/lib/localStore.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

describe('offline localStore engine', () => {
  let store;

  beforeEach(() => {
    store = createLocalStore(createMemoryStorage());
  });

  it('persists items, shops, bills, and FIFO payments offline', () => {
    const rice = store.createItem({ name: 'Rice', rate: 1000, unit: 'bag' });
    const shop = store.createShop({ name: 'Kumar Store', area: 'Main Rd' });

    const b1 = store.createBill({
      shopId: shop.id,
      date: '2026-12-01',
      items: [{ itemId: rice.id, name: rice.name, unit: rice.unit, qty: 2, rate: 1000 }],
      initialPayment: { amount: 500, method: 'Cash' },
    });
    expect(b1.bill.billNumber).toBe('BILL-1001');
    expect(b1.bill.totalAmount).toBe(2000);

    const b2 = store.createBill({
      shopId: shop.id,
      date: '2026-12-02',
      items: [{ itemId: rice.id, name: rice.name, unit: rice.unit, qty: 1, rate: 1000 }],
    });
    expect(b2.bill.billNumber).toBe('BILL-1002');

    // Lump-sum 1800 settles b1 (1500) + 300 on b2
    const pay = store.recordPayment({ shopId: shop.id, amount: 1800, method: 'UPI' });
    expect(pay.allocations).toEqual([
      { billId: b1.bill.id, amount: 1500 },
      { billId: b2.bill.id, amount: 300 },
    ]);

    const state = store.getDashboardState();
    expect(state.overall).toEqual({
      totalBilled: 3000,
      totalPaid: 2300,
      totalPending: 700,
      netBalance: 700,
    });
  });

  it('supports demo data, backup export/import, and clearing data', () => {
    store.loadDemoData();
    const exported = store.exportData();
    expect(exported.shops.length).toBe(3);

    store.clearAllData();
    expect(store.getDashboardState().shops).toHaveLength(0);

    store.importData(exported);
    expect(store.getDashboardState().shops).toHaveLength(3);
  });
});
