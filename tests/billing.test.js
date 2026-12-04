import { describe, it, expect } from 'vitest';
import {
  roundMoney,
  computeLineTotal,
  computeBillTotals,
  computeBillPaidMap,
  allocatePaymentFIFO,
  computeShopBalances,
  computeAnalytics,
  getBillStatus,
  formatBillText,
  formatShopStatementText,
} from '../shared/billing.js';

describe('shared/billing calculations', () => {
  it('rounds floating-point arithmetic accurately', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(computeLineTotal(2.5, 19.99)).toBe(49.98);
    expect(computeLineTotal(-1, 50)).toBe(0);
  });

  it('computes bill subtotal, clamped discount, and grand total', () => {
    const res = computeBillTotals(
      [
        { name: 'Rice', qty: 3, rate: 1850 },
        { name: 'Oil', qty: 2.5, rate: 140 },
      ],
      100
    );
    expect(res.subtotal).toBe(5900);
    expect(res.discount).toBe(100);
    expect(res.totalAmount).toBe(5800);

    const overDiscount = computeBillTotals([{ name: 'Tea', qty: 1, rate: 100 }], 500);
    expect(overDiscount.discount).toBe(100);
    expect(overDiscount.totalAmount).toBe(0);
  });

  it('allocates lump-sum payments FIFO across oldest unpaid bills', () => {
    const bills = [
      { id: 'b2', date: '2026-12-02', createdAt: '2026-12-02T10:00:00Z', totalAmount: 500 },
      { id: 'b1', date: '2026-12-01', createdAt: '2026-12-01T10:00:00Z', totalAmount: 1000 },
    ];
    const paidMap = computeBillPaidMap(bills, [
      { shopId: 's1', amount: 400, allocations: [{ billId: 'b1', amount: 400 }] },
    ]);

    expect(paidMap.get('b1')).toBe(400);
    const fifo = allocatePaymentFIFO(bills, paidMap, 800);
    expect(fifo.allocations).toEqual([
      { billId: 'b1', amount: 600 },
      { billId: 'b2', amount: 200 },
    ]);
    expect(fifo.unallocated).toBe(0);
  });

  it('computes per-shop and overall pending/paid summaries', () => {
    const shops = [
      { id: 's1', name: 'Shop A' },
      { id: 's2', name: 'Shop B' },
    ];
    const bills = [
      { id: 'b1', shopId: 's1', date: '2026-12-01', totalAmount: 1500 },
      { id: 'b2', shopId: 's2', date: '2026-12-02', totalAmount: 800 },
    ];
    const payments = [
      { id: 'p1', shopId: 's1', amount: 500, allocations: [{ billId: 'b1', amount: 500 }] },
      { id: 'p2', shopId: 's2', amount: 800, allocations: [{ billId: 'b2', amount: 800 }] },
    ];

    const summary = computeShopBalances(shops, bills, payments);
    expect(summary.byShop.get('s1')).toMatchObject({
      totalBilled: 1500,
      totalPaid: 500,
      pending: 1000,
      billCount: 1,
      unpaidBillCount: 1,
    });
    expect(summary.byShop.get('s2')).toMatchObject({
      totalBilled: 800,
      totalPaid: 800,
      pending: 0,
      billCount: 1,
      unpaidBillCount: 0,
    });
    expect(summary.overall).toEqual({
      totalBilled: 2300,
      totalPaid: 1300,
      totalPending: 1000,
      netBalance: 1000,
    });

    expect(getBillStatus(bills[0], 500)).toEqual({
      status: 'partial',
      paid: 500,
      pending: 1000,
    });
  });

  it('formats shareable WhatsApp text bills and shop statements', () => {
    const billText = formatBillText(
      {
        billNumber: 'BILL-1001',
        date: '2026-12-04',
        shopName: 'Sharma Store',
        items: [{ name: 'Rice', qty: 2, unit: 'bag', rate: 1000, total: 2000 }],
        subtotal: 2000,
        discount: 0,
        totalAmount: 2000,
      },
      { name: 'Sharma Store' },
      { businessName: 'Gupta Traders', currency: '₹' },
      500
    );
    expect(billText).toContain('Gupta Traders');
    expect(billText).toContain('BILL-1001');
    expect(billText).toContain('Pending Due: ₹1,500');

    const stmtText = formatShopStatementText(
      { name: 'Sharma Store', area: 'Main Market' },
      [{ date: '2026-12-04', billNumber: 'BILL-1001', totalAmount: 2000 }],
      { totalBilled: 2000, totalPaid: 500, pending: 1500 },
      { businessName: 'Gupta Traders', currency: '₹' }
    );
    expect(stmtText).toContain('Sharma Store');
    expect(stmtText).toContain('Pending Balance: ₹1,500');
  });

  it('computes analytics: total income, pending money, growth %, and top shops/items', () => {
    const shops = [
      { id: 's1', name: 'Sharma Store' },
      { id: 's2', name: 'Patel Mart' },
    ];
    const bills = [
      {
        id: 'b1',
        shopId: 's1',
        date: '2026-11-10',
        totalAmount: 1000,
        items: [{ name: 'Rice', unit: 'bag', qty: 1, total: 1000 }],
      },
      {
        id: 'b2',
        shopId: 's1',
        date: '2026-12-03',
        totalAmount: 1500,
        items: [{ name: 'Rice', unit: 'bag', qty: 1.5, total: 1500 }],
      },
      {
        id: 'b3',
        shopId: 's2',
        date: '2026-12-04',
        totalAmount: 500,
        items: [{ name: 'Oil', unit: 'ltr', qty: 5, total: 500 }],
      },
    ];
    const payments = [
      { id: 'p1', shopId: 's1', date: '2026-11-12', amount: 1000 },
      { id: 'p2', shopId: 's1', date: '2026-12-04', amount: 1500 },
    ];

    const analytics = computeAnalytics(shops, bills, payments, '2026-12-04');
    expect(analytics.summary).toEqual({
      totalIncome: 2500,
      totalPending: 500,
      totalBilled: 3000,
      collectionRate: 83,
      shopCount: 2,
      billCount: 3,
    });
    expect(analytics.periods.today).toEqual({ billed: 500, income: 1500, billCount: 1 });
    expect(analytics.periods.month.billed).toBe(2000);
    expect(analytics.periods.month.prevBilled).toBe(1000);
    expect(analytics.periods.month.salesGrowthPct).toBe(100);
    expect(analytics.periods.month.incomeGrowthPct).toBe(50);
    expect(analytics.dailySeries).toHaveLength(7);
    expect(analytics.monthlySeries).toHaveLength(6);
    expect(analytics.topShops[0]).toMatchObject({ name: 'Sharma Store', totalBilled: 2500, pending: 0 });
    expect(analytics.topItems[0]).toMatchObject({ name: 'Rice', qty: 2.5, revenue: 2500 });
  });
});
