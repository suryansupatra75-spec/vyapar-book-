import {
  allocatePaymentFIFO,
  computeBillPaidMap,
  computeBillTotals,
  computeShopBalances,
  roundMoney,
} from '../../shared/billing.js';

export const STORAGE_KEY = 'vyaparbook_data_v1';

export const DEFAULT_SETTINGS = {
  businessName: 'My Wholesale Supply',
  ownerName: '',
  phone: '',
  address: '',
  currency: '₹',
  billPrefix: 'BILL-',
  nextBillNumber: 1001,
};

function makeId(prefix = '') {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}${rand}_${Date.now().toString(36)}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function getDefaultStorage() {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  const memory = new Map();
  return {
    getItem: (k) => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
  };
}

export function createLocalStore(storage = getDefaultStorage()) {
  function initialState() {
    return {
      version: 1,
      settings: { ...DEFAULT_SETTINGS },
      items: [],
      shops: [],
      bills: [],
      payments: [],
    };
  }

  function readRaw() {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = initialState();
        writeRaw(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      return {
        version: 1,
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        items: Array.isArray(parsed.items) ? parsed.items : [],
        shops: Array.isArray(parsed.shops) ? parsed.shops : [],
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      };
    } catch {
      const fresh = initialState();
      writeRaw(fresh);
      return fresh;
    }
  }

  function writeRaw(data) {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function mutate(fn) {
    const data = readRaw();
    const result = fn(data);
    writeRaw(data);
    return result;
  }

  return {
    getDashboardState() {
      const data = readRaw();
      const balances = computeShopBalances(data.shops, data.bills, data.payments);

      const shopsWithBalance = data.shops.map((shop) => ({
        ...shop,
        ...(balances.byShop.get(shop.id) || {
          totalBilled: 0,
          totalPaid: 0,
          pending: 0,
          billCount: 0,
          unpaidBillCount: 0,
          lastBillDate: null,
        }),
      }));

      const billsWithStatus = data.bills.map((bill) => {
        const paidAmount = balances.billPaidMap.get(bill.id) || 0;
        const pendingAmount = roundMoney(Math.max(0, bill.totalAmount - paidAmount));
        const status =
          bill.totalAmount <= 0 || pendingAmount <= 0
            ? 'paid'
            : paidAmount > 0
            ? 'partial'
            : 'pending';
        return {
          ...bill,
          paidAmount,
          pendingAmount,
          status,
        };
      });

      return {
        settings: data.settings,
        items: data.items,
        shops: shopsWithBalance,
        bills: billsWithStatus,
        payments: data.payments,
        overall: balances.overall,
      };
    },

    updateSettings(patch = {}) {
      return mutate((data) => {
        const next = { ...data.settings };
        if (typeof patch.businessName === 'string') {
          next.businessName =
            patch.businessName.trim() || DEFAULT_SETTINGS.businessName;
        }
        if (typeof patch.ownerName === 'string') {
          next.ownerName = patch.ownerName.trim();
        }
        if (typeof patch.phone === 'string') next.phone = patch.phone.trim();
        if (typeof patch.address === 'string') next.address = patch.address.trim();
        if (typeof patch.currency === 'string' && patch.currency.trim()) {
          next.currency = patch.currency.trim().slice(0, 4);
        }
        if (typeof patch.billPrefix === 'string') {
          next.billPrefix = patch.billPrefix.trim() || 'BILL-';
        }
        if (patch.nextBillNumber !== undefined) {
          const num = parseInt(patch.nextBillNumber, 10);
          if (Number.isFinite(num) && num >= 1) {
            next.nextBillNumber = num;
          }
        }
        data.settings = next;
        return data.settings;
      });
    },

    createItem(payload) {
      const name = String(payload.name || '').trim();
      const rate = Number(payload.rate);
      const unit = String(payload.unit || 'pcs').trim() || 'pcs';
      const category = String(payload.category || '').trim();
      if (!name) throw new Error('Item name is required');
      if (!Number.isFinite(rate) || rate < 0) {
        throw new Error('Item rate must be 0 or greater');
      }
      return mutate((data) => {
        const now = new Date().toISOString();
        const item = {
          id: makeId('itm_'),
          name,
          rate: roundMoney(rate),
          unit,
          category,
          createdAt: now,
          updatedAt: now,
        };
        data.items.push(item);
        return item;
      });
    },

    updateItem(id, payload) {
      return mutate((data) => {
        const idx = data.items.findIndex((it) => it.id === id);
        if (idx === -1) throw new Error('Item not found');
        const current = data.items[idx];
        const name =
          payload.name !== undefined ? String(payload.name).trim() : current.name;
        if (!name) throw new Error('Item name cannot be empty');

        let rate = current.rate;
        if (payload.rate !== undefined) {
          const parsed = Number(payload.rate);
          if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error('Item rate must be 0 or greater');
          }
          rate = roundMoney(parsed);
        }

        const unit =
          payload.unit !== undefined
            ? String(payload.unit).trim() || 'pcs'
            : current.unit;
        const category =
          payload.category !== undefined
            ? String(payload.category).trim()
            : current.category;

        const updated = {
          ...current,
          name,
          rate,
          unit,
          category,
          updatedAt: new Date().toISOString(),
        };
        data.items[idx] = updated;
        return updated;
      });
    },

    deleteItem(id) {
      return mutate((data) => {
        const idx = data.items.findIndex((it) => it.id === id);
        if (idx === -1) throw new Error('Item not found');
        const [removed] = data.items.splice(idx, 1);
        return removed;
      });
    },

    createShop(payload) {
      const name = String(payload.name || '').trim();
      if (!name) throw new Error('Shop name is required');
      return mutate((data) => {
        const now = new Date().toISOString();
        const shop = {
          id: makeId('shp_'),
          name,
          ownerName: String(payload.ownerName || '').trim(),
          phone: String(payload.phone || '').trim(),
          area: String(payload.area || '').trim(),
          notes: String(payload.notes || '').trim(),
          createdAt: now,
          updatedAt: now,
        };
        data.shops.push(shop);
        return shop;
      });
    },

    updateShop(id, payload) {
      return mutate((data) => {
        const idx = data.shops.findIndex((s) => s.id === id);
        if (idx === -1) throw new Error('Shop not found');
        const current = data.shops[idx];
        const name =
          payload.name !== undefined ? String(payload.name).trim() : current.name;
        if (!name) throw new Error('Shop name cannot be empty');

        const updated = {
          ...current,
          name,
          ownerName:
            payload.ownerName !== undefined
              ? String(payload.ownerName).trim()
              : current.ownerName,
          phone:
            payload.phone !== undefined ? String(payload.phone).trim() : current.phone,
          area:
            payload.area !== undefined ? String(payload.area).trim() : current.area,
          notes:
            payload.notes !== undefined ? String(payload.notes).trim() : current.notes,
          updatedAt: new Date().toISOString(),
        };
        data.shops[idx] = updated;
        for (const bill of data.bills) {
          if (bill.shopId === id) bill.shopName = name;
        }
        return updated;
      });
    },

    deleteShop(id, force = false) {
      return mutate((data) => {
        const idx = data.shops.findIndex((s) => s.id === id);
        if (idx === -1) throw new Error('Shop not found');

        const hasHistory =
          data.bills.some((b) => b.shopId === id) ||
          data.payments.some((p) => p.shopId === id);
        if (hasHistory && !force) {
          throw new Error('Shop has bills or payments. Confirm delete to remove all.');
        }

        const [removed] = data.shops.splice(idx, 1);
        if (force) {
          data.bills = data.bills.filter((b) => b.shopId !== id);
          data.payments = data.payments.filter((p) => p.shopId !== id);
        }
        return removed;
      });
    },

    createBill(payload) {
      const shopId = String(payload.shopId || '').trim();
      const rawItems = Array.isArray(payload.items) ? payload.items : [];
      if (!shopId) throw new Error('Please select a shop');
      if (rawItems.length === 0) throw new Error('Add at least one item to the bill');

      const sanitizedItems = rawItems.map((it) => {
        const name = String(it.name || '').trim();
        const qty = Number(it.qty);
        const rate = Number(it.rate);
        const unit = String(it.unit || 'pcs').trim() || 'pcs';
        if (!name) throw new Error('Every line item needs a name');
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(`Quantity for "${name}" must be > 0`);
        }
        if (!Number.isFinite(rate) || rate < 0) {
          throw new Error(`Rate for "${name}" must be >= 0`);
        }
        return {
          itemId: it.itemId || null,
          name,
          unit,
          qty,
          rate: roundMoney(rate),
        };
      });

      const discount = Math.max(0, Number(payload.discount) || 0);
      const date = String(payload.date || todayISO()).slice(0, 10);
      const notes = String(payload.notes || '').trim();
      const initialPaid = payload.initialPayment
        ? roundMoney(Number(payload.initialPayment.amount) || 0)
        : 0;

      return mutate((data) => {
        const shop = data.shops.find((s) => s.id === shopId);
        if (!shop) throw new Error('Selected shop not found');

        const totals = computeBillTotals(sanitizedItems, discount);
        const num = data.settings.nextBillNumber || 1001;
        const prefix = data.settings.billPrefix || 'BILL-';
        const billNumber = `${prefix}${num}`;
        data.settings.nextBillNumber = num + 1;

        const now = new Date().toISOString();
        const bill = {
          id: makeId('bill_'),
          billNumber,
          shopId: shop.id,
          shopName: shop.name,
          date,
          items: totals.items,
          subtotal: totals.subtotal,
          discount: totals.discount,
          totalAmount: totals.totalAmount,
          notes,
          createdAt: now,
          updatedAt: now,
        };
        data.bills.push(bill);

        let payment = null;
        if (initialPaid > 0) {
          const allocated = roundMoney(Math.min(initialPaid, bill.totalAmount));
          payment = {
            id: makeId('pay_'),
            shopId: shop.id,
            billId: bill.id,
            amount: initialPaid,
            date,
            method: String(payload.initialPayment.method || 'Cash'),
            note:
              String(payload.initialPayment.note || '').trim() ||
              `Paid on ${billNumber}`,
            allocations: allocated > 0 ? [{ billId: bill.id, amount: allocated }] : [],
            createdAt: now,
          };
          data.payments.push(payment);
        }

        return { bill, payment };
      });
    },

    deleteBill(id, force = false) {
      return mutate((data) => {
        const idx = data.bills.findIndex((b) => b.id === id);
        if (idx === -1) throw new Error('Bill not found');

        const linkedPayments = data.payments.filter(
          (p) =>
            p.billId === id ||
            (Array.isArray(p.allocations) &&
              p.allocations.some((a) => a.billId === id))
        );
        if (linkedPayments.length > 0 && !force) {
          throw new Error('Bill has recorded payments. Confirm force delete.');
        }

        const [removed] = data.bills.splice(idx, 1);

        if (force) {
          const nextPayments = [];
          for (const p of data.payments) {
            const allocs = Array.isArray(p.allocations) ? p.allocations : [];
            const remainingAllocs = allocs.filter((a) => a.billId !== id);
            if (p.billId === id && remainingAllocs.length === 0) continue;
            if (remainingAllocs.length !== allocs.length) {
              const removedSum = allocs
                .filter((a) => a.billId === id)
                .reduce((s, a) => s + a.amount, 0);
              const nextAmount = roundMoney(Math.max(0, p.amount - removedSum));
              if (nextAmount <= 0) continue;
              nextPayments.push({
                ...p,
                billId: p.billId === id ? null : p.billId,
                amount: nextAmount,
                allocations: remainingAllocs,
              });
            } else {
              nextPayments.push(p);
            }
          }
          data.payments = nextPayments;
        }
        return removed;
      });
    },

    recordPayment(payload) {
      const shopId = String(payload.shopId || '').trim();
      const billId = payload.billId ? String(payload.billId).trim() : null;
      const amount = roundMoney(Number(payload.amount));
      const date = String(payload.date || todayISO()).slice(0, 10);
      const method = String(payload.method || 'Cash').trim() || 'Cash';
      const note = String(payload.note || '').trim();

      if (!shopId) throw new Error('Shop is required');
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Payment amount must be greater than 0');
      }

      return mutate((data) => {
        const shop = data.shops.find((s) => s.id === shopId);
        if (!shop) throw new Error('Shop not found');

        const shopBills = data.bills.filter((b) => b.shopId === shopId);
        const billPaidMap = computeBillPaidMap(shopBills, data.payments);

        const allocations = [];
        let remaining = amount;

        if (billId) {
          const targetBill = shopBills.find((b) => b.id === billId);
          if (!targetBill) throw new Error('Bill not found for this shop');
          const alreadyPaid = billPaidMap.get(targetBill.id) || 0;
          const due = roundMoney(Math.max(0, targetBill.totalAmount - alreadyPaid));
          const apply = roundMoney(Math.min(remaining, due));
          if (apply > 0) {
            allocations.push({ billId: targetBill.id, amount: apply });
            billPaidMap.set(targetBill.id, roundMoney(alreadyPaid + apply));
            remaining = roundMoney(remaining - apply);
          }
        }

        if (remaining > 0) {
          const otherBills = billId
            ? shopBills.filter((b) => b.id !== billId)
            : shopBills;
          const fifo = allocatePaymentFIFO(otherBills, billPaidMap, remaining);
          allocations.push(...fifo.allocations);
        }

        const payment = {
          id: makeId('pay_'),
          shopId,
          billId,
          amount,
          date,
          method,
          note,
          allocations,
          createdAt: new Date().toISOString(),
        };
        data.payments.push(payment);
        return payment;
      });
    },

    deletePayment(id) {
      return mutate((data) => {
        const idx = data.payments.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error('Payment not found');
        const [removed] = data.payments.splice(idx, 1);
        return removed;
      });
    },

    exportData() {
      return readRaw();
    },

    importData(payload) {
      if (!payload || typeof payload !== 'object') {
        throw new Error('Invalid backup file');
      }
      if (
        !Array.isArray(payload.items) ||
        !Array.isArray(payload.shops) ||
        !Array.isArray(payload.bills) ||
        !Array.isArray(payload.payments)
      ) {
        throw new Error('Backup file is missing required lists');
      }
      return mutate((data) => {
        data.settings = { ...DEFAULT_SETTINGS, ...(payload.settings || {}) };
        data.items = payload.items;
        data.shops = payload.shops;
        data.bills = payload.bills;
        data.payments = payload.payments;
        return { imported: true };
      });
    },

    loadDemoData() {
      return mutate((data) => {
        if (
          data.shops.length > 0 ||
          data.items.length > 0 ||
          data.bills.length > 0
        ) {
          throw new Error('Clear existing data before loading sample data');
        }
        const now = new Date().toISOString();
        const today = todayISO();
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        const twoDaysAgo = new Date(Date.now() - 2 * 86400000)
          .toISOString()
          .slice(0, 10);

        const items = [
          { id: 'itm_demo1', name: 'Basmati Rice (25kg)', rate: 1850, unit: 'bag', category: 'Grains', createdAt: now, updatedAt: now },
          { id: 'itm_demo2', name: 'Sunflower Oil (1L)', rate: 135, unit: 'ltr', category: 'Oils', createdAt: now, updatedAt: now },
          { id: 'itm_demo3', name: 'Toor Dal (1kg)', rate: 148, unit: 'kg', category: 'Pulses', createdAt: now, updatedAt: now },
          { id: 'itm_demo4', name: 'Sugar Pack (5kg)', rate: 225, unit: 'pkt', category: 'Grocery', createdAt: now, updatedAt: now },
          { id: 'itm_demo5', name: 'Tea Box (250g)', rate: 110, unit: 'box', category: 'Beverages', createdAt: now, updatedAt: now },
          { id: 'itm_demo6', name: 'Biscuit Carton', rate: 240, unit: 'box', category: 'Snacks', createdAt: now, updatedAt: now },
        ];

        const shops = [
          { id: 'shp_demo1', name: 'Sharma Kirana', ownerName: 'Ramesh Sharma', phone: '9876543210', area: 'Main Market', notes: '', createdAt: now, updatedAt: now },
          { id: 'shp_demo2', name: 'Patel Super Mart', ownerName: 'Suresh Patel', phone: '9822334455', area: 'Station Road', notes: '', createdAt: now, updatedAt: now },
          { id: 'shp_demo3', name: 'Gupta General', ownerName: 'Anil Gupta', phone: '9811223344', area: 'Gandhi Nagar', notes: '', createdAt: now, updatedAt: now },
        ];

        const b1 = computeBillTotals(
          [
            { itemId: 'itm_demo1', name: 'Basmati Rice (25kg)', unit: 'bag', qty: 3, rate: 1850 },
            { itemId: 'itm_demo2', name: 'Sunflower Oil (1L)', unit: 'ltr', qty: 12, rate: 135 },
          ],
          0
        );
        const b2 = computeBillTotals(
          [
            { itemId: 'itm_demo3', name: 'Toor Dal (1kg)', unit: 'kg', qty: 20, rate: 148 },
            { itemId: 'itm_demo6', name: 'Biscuit Carton', unit: 'box', qty: 5, rate: 240 },
          ],
          160
        );
        const b3 = computeBillTotals(
          [
            { itemId: 'itm_demo4', name: 'Sugar Pack (5kg)', unit: 'pkt', qty: 10, rate: 225 },
            { itemId: 'itm_demo5', name: 'Tea Box (250g)', unit: 'box', qty: 8, rate: 110 },
          ],
          0
        );

        data.items = items;
        data.shops = shops;
        data.bills = [
          { id: 'bill_demo1', billNumber: 'BILL-1001', shopId: 'shp_demo1', shopName: 'Sharma Kirana', date: twoDaysAgo, ...b1, notes: '', createdAt: now, updatedAt: now },
          { id: 'bill_demo2', billNumber: 'BILL-1002', shopId: 'shp_demo2', shopName: 'Patel Super Mart', date: yesterday, ...b2, notes: '', createdAt: now, updatedAt: now },
          { id: 'bill_demo3', billNumber: 'BILL-1003', shopId: 'shp_demo1', shopName: 'Sharma Kirana', date: today, ...b3, notes: '', createdAt: now, updatedAt: now },
        ];
        data.payments = [
          { id: 'pay_demo1', shopId: 'shp_demo1', billId: 'bill_demo1', amount: 5000, date: yesterday, method: 'UPI', note: 'Part payment', allocations: [{ billId: 'bill_demo1', amount: 5000 }], createdAt: now },
          { id: 'pay_demo2', shopId: 'shp_demo2', billId: 'bill_demo2', amount: b2.totalAmount, date: today, method: 'Cash', note: 'Full settled', allocations: [{ billId: 'bill_demo2', amount: b2.totalAmount }], createdAt: now },
        ];
        data.settings.nextBillNumber = 1004;
        return { seeded: true };
      });
    },

    clearAllData() {
      const fresh = initialState();
      writeRaw(fresh);
      return { cleared: true };
    },
  };
}
