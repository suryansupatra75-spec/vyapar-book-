/**
 * Shared pure billing, payment allocation, and formatting calculations.
 * Used by both the Express backend store and the React frontend.
 */

export function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const sign = num < 0 ? -1 : 1;
  const absClean = Number(Math.abs(num).toFixed(6));
  const rounded = sign * (Math.round((absClean + 1e-12) * 100) / 100);
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function computeLineTotal(qty, rate) {
  const q = Number(qty);
  const r = Number(rate);
  if (!Number.isFinite(q) || !Number.isFinite(r) || q < 0 || r < 0) return 0;
  return roundMoney(q * r);
}

export function computeBillTotals(items = [], discount = 0) {
  const normalizedItems = items.map((item) => {
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    return {
      ...item,
      qty,
      rate,
      total: computeLineTotal(qty, rate),
    };
  });
  const subtotal = roundMoney(
    normalizedItems.reduce((sum, item) => sum + item.total, 0)
  );
  const safeDiscount = Math.max(0, Number(discount) || 0);
  const clampedDiscount = roundMoney(Math.min(subtotal, safeDiscount));
  const totalAmount = roundMoney(Math.max(0, subtotal - clampedDiscount));
  return {
    items: normalizedItems,
    subtotal,
    discount: clampedDiscount,
    totalAmount,
  };
}

/**
 * Computes how much has been paid toward each bill from all payment allocations.
 * @returns {Map<string, number>} billId -> paidAmount
 */
export function computeBillPaidMap(bills = [], payments = []) {
  const map = new Map();
  for (const bill of bills) {
    map.set(bill.id, 0);
  }
  for (const payment of payments) {
    if (Array.isArray(payment.allocations) && payment.allocations.length > 0) {
      for (const alloc of payment.allocations) {
        if (alloc && alloc.billId && map.has(alloc.billId)) {
          map.set(
            alloc.billId,
            roundMoney(map.get(alloc.billId) + (Number(alloc.amount) || 0))
          );
        }
      }
    } else if (payment.billId && map.has(payment.billId)) {
      map.set(
        payment.billId,
        roundMoney(map.get(payment.billId) + (Number(payment.amount) || 0))
      );
    }
  }
  return map;
}

export function getBillStatus(bill, paidAmount = 0) {
  const total = roundMoney(bill.totalAmount);
  const paid = roundMoney(paidAmount);
  const pending = roundMoney(Math.max(0, total - paid));
  if (total <= 0 || pending <= 0) {
    return { status: 'paid', paid: Math.min(total, paid), pending: 0 };
  }
  if (paid > 0) {
    return { status: 'partial', paid, pending };
  }
  return { status: 'pending', paid: 0, pending: total };
}

/**
 * FIFO allocates a shop-level payment amount across unpaid bills (oldest first).
 */
export function allocatePaymentFIFO(shopBills = [], billPaidMap = new Map(), amount = 0) {
  let remaining = roundMoney(Math.max(0, Number(amount) || 0));
  const allocations = [];

  const sortedBills = [...shopBills].sort((a, b) => {
    const dateDiff = String(a.date || '').localeCompare(String(b.date || ''));
    if (dateDiff !== 0) return dateDiff;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });

  for (const bill of sortedBills) {
    if (remaining <= 0) break;
    const alreadyPaid = billPaidMap.get(bill.id) || 0;
    const due = roundMoney(Math.max(0, roundMoney(bill.totalAmount) - alreadyPaid));
    if (due <= 0) continue;

    const apply = roundMoney(Math.min(remaining, due));
    if (apply > 0) {
      allocations.push({ billId: bill.id, amount: apply });
      remaining = roundMoney(remaining - apply);
    }
  }

  return {
    allocations,
    unallocated: remaining,
  };
}

/**
 * Computes per-shop and overall business financial summaries.
 */
export function computeShopBalances(shops = [], bills = [], payments = []) {
  const billPaidMap = computeBillPaidMap(bills, payments);
  const byShop = new Map();

  for (const shop of shops) {
    byShop.set(shop.id, {
      shopId: shop.id,
      totalBilled: 0,
      totalPaid: 0,
      pending: 0,
      billCount: 0,
      unpaidBillCount: 0,
      lastBillDate: null,
    });
  }

  for (const bill of bills) {
    if (!byShop.has(bill.shopId)) {
      byShop.set(bill.shopId, {
        shopId: bill.shopId,
        totalBilled: 0,
        totalPaid: 0,
        pending: 0,
        billCount: 0,
        unpaidBillCount: 0,
        lastBillDate: null,
      });
    }
    const entry = byShop.get(bill.shopId);
    entry.totalBilled = roundMoney(entry.totalBilled + roundMoney(bill.totalAmount));
    entry.billCount += 1;
    const paid = billPaidMap.get(bill.id) || 0;
    if (roundMoney(bill.totalAmount - paid) > 0) {
      entry.unpaidBillCount += 1;
    }
    if (!entry.lastBillDate || String(bill.date) > String(entry.lastBillDate)) {
      entry.lastBillDate = bill.date;
    }
  }

  for (const payment of payments) {
    if (!byShop.has(payment.shopId)) {
      byShop.set(payment.shopId, {
        shopId: payment.shopId,
        totalBilled: 0,
        totalPaid: 0,
        pending: 0,
        billCount: 0,
        unpaidBillCount: 0,
        lastBillDate: null,
      });
    }
    const entry = byShop.get(payment.shopId);
    entry.totalPaid = roundMoney(entry.totalPaid + roundMoney(payment.amount));
  }

  let overallBilled = 0;
  let overallPaid = 0;
  let overallPending = 0;

  for (const entry of byShop.values()) {
    entry.pending = roundMoney(entry.totalBilled - entry.totalPaid);
    overallBilled = roundMoney(overallBilled + entry.totalBilled);
    overallPaid = roundMoney(overallPaid + entry.totalPaid);
    if (entry.pending > 0) {
      overallPending = roundMoney(overallPending + entry.pending);
    }
  }

  return {
    byShop,
    billPaidMap,
    overall: {
      totalBilled: overallBilled,
      totalPaid: overallPaid,
      totalPending: overallPending,
      netBalance: roundMoney(overallBilled - overallPaid),
    },
  };
}

export function formatCurrency(amount, currency = '₹') {
  const num = roundMoney(amount);
  const absFormatted = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-${currency}${absFormatted}` : `${currency}${absFormatted}`;
}

export function formatBillText(bill, shop, settings = {}, paidAmount = 0) {
  const currency = settings.currency || '₹';
  const businessName = settings.businessName || 'My Business';
  const status = getBillStatus(bill, paidAmount);
  const lines = [
    `*${businessName}*`,
    settings.phone ? `Ph: ${settings.phone}` : null,
    `------------------------------`,
    `Bill No: ${bill.billNumber}`,
    `Date: ${bill.date}`,
    `Shop: ${shop?.name || bill.shopName}`,
    `------------------------------`,
    ...bill.items.map(
      (it, idx) =>
        `${idx + 1}. ${it.name} (${it.qty} ${it.unit} x ${formatCurrency(it.rate, currency)}) = ${formatCurrency(it.total, currency)}`
    ),
    `------------------------------`,
  ].filter(Boolean);

  if (bill.discount > 0) {
    lines.push(`Subtotal: ${formatCurrency(bill.subtotal, currency)}`);
    lines.push(`Discount: -${formatCurrency(bill.discount, currency)}`);
  }
  lines.push(`*Total Bill: ${formatCurrency(bill.totalAmount, currency)}*`);
  lines.push(`Paid: ${formatCurrency(paidAmount, currency)}`);
  lines.push(`*Pending Due: ${formatCurrency(status.pending, currency)}*`);
  if (bill.notes) {
    lines.push(`Note: ${bill.notes}`);
  }
  lines.push(`Thank you for your business!`);
  return lines.join('\n');
}

export function formatShopStatementText(shop, bills = [], balance = {}, settings = {}) {
  const currency = settings.currency || '₹';
  const businessName = settings.businessName || 'My Business';
  const lines = [
    `*${businessName} - Shop Statement*`,
    `Shop: *${shop.name}*`,
    shop.area ? `Area: ${shop.area}` : null,
    `------------------------------`,
    `Total Billed: ${formatCurrency(balance.totalBilled || 0, currency)}`,
    `Total Paid: ${formatCurrency(balance.totalPaid || 0, currency)}`,
    `*Pending Balance: ${formatCurrency(balance.pending || 0, currency)}*`,
  ].filter(Boolean);

  if (bills.length > 0) {
    lines.push(`------------------------------`);
    lines.push(`Recent Bills:`);
    for (const b of bills.slice(0, 10)) {
      lines.push(`• ${b.date} | ${b.billNumber} | ${formatCurrency(b.totalAmount, currency)}`);
    }
  }

  lines.push(`------------------------------`);
  lines.push(`Please clear the pending balance at your convenience. Thank you!`);
  return lines.join('\n');
}

function addDaysISO(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function addMonthsYM(ym, deltaMonths) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return dt.toISOString().slice(0, 7);
}

function computeGrowthPct(current, previous) {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

/**
 * Computes income, pending money, sales growth, time series, and top shops/items.
 */
export function computeAnalytics(
  shops = [],
  bills = [],
  payments = [],
  referenceDate = new Date().toISOString().slice(0, 10)
) {
  const refDate = String(referenceDate).slice(0, 10);
  const refMonth = refDate.slice(0, 7);
  const prevMonth = addMonthsYM(refMonth, -1);

  const weekStart = addDaysISO(refDate, -6);
  const prevWeekStart = addDaysISO(refDate, -13);
  const prevWeekEnd = addDaysISO(refDate, -7);

  const balances = computeShopBalances(shops, bills, payments);
  const totalBilled = balances.overall.totalBilled;
  const totalIncome = balances.overall.totalPaid;
  const totalPending = balances.overall.totalPending;
  const collectionRate =
    totalBilled > 0 ? Math.min(100, Math.round((totalIncome / totalBilled) * 100)) : 0;

  // Daily buckets (last 7 days)
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dailyMap = new Map();
  const dailySeries = [];
  for (let i = 6; i >= 0; i--) {
    const key = addDaysISO(refDate, -i);
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const bucket = {
      key,
      label: i === 0 ? 'Today' : dayNames[dt.getUTCDay()],
      billed: 0,
      income: 0,
      billCount: 0,
    };
    dailyMap.set(key, bucket);
    dailySeries.push(bucket);
  }

  // Monthly buckets (last 6 months)
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyMap = new Map();
  const monthlySeries = [];
  for (let i = 5; i >= 0; i--) {
    const key = addMonthsYM(refMonth, -i);
    const monthIndex = Number(key.slice(5, 7)) - 1;
    const bucket = {
      key,
      label: monthNames[monthIndex] || key,
      billed: 0,
      income: 0,
      billCount: 0,
    };
    monthlyMap.set(key, bucket);
    monthlySeries.push(bucket);
  }

  let todayBilled = 0;
  let todayIncome = 0;
  let todayBills = 0;
  let weekBilled = 0;
  let prevWeekBilled = 0;
  let weekIncome = 0;
  let prevWeekIncome = 0;
  let monthBilled = 0;
  let prevMonthBilled = 0;
  let monthIncome = 0;
  let prevMonthIncome = 0;

  const itemAgg = new Map();

  for (const bill of bills) {
    const d = String(bill.date || '').slice(0, 10);
    const ym = d.slice(0, 7);
    const amt = roundMoney(bill.totalAmount);

    if (d === refDate) {
      todayBilled = roundMoney(todayBilled + amt);
      todayBills += 1;
    }
    if (d >= weekStart && d <= refDate) weekBilled = roundMoney(weekBilled + amt);
    else if (d >= prevWeekStart && d <= prevWeekEnd)
      prevWeekBilled = roundMoney(prevWeekBilled + amt);

    if (ym === refMonth) monthBilled = roundMoney(monthBilled + amt);
    else if (ym === prevMonth) prevMonthBilled = roundMoney(prevMonthBilled + amt);

    if (dailyMap.has(d)) {
      const b = dailyMap.get(d);
      b.billed = roundMoney(b.billed + amt);
      b.billCount += 1;
    }
    if (monthlyMap.has(ym)) {
      const m = monthlyMap.get(ym);
      m.billed = roundMoney(m.billed + amt);
      m.billCount += 1;
    }

    for (const line of bill.items || []) {
      const key = `${String(line.name || '').trim().toLowerCase()}__${line.unit || 'pcs'}`;
      const existing = itemAgg.get(key) || {
        name: line.name,
        unit: line.unit || 'pcs',
        qty: 0,
        revenue: 0,
      };
      existing.qty = roundMoney(existing.qty + (Number(line.qty) || 0));
      existing.revenue = roundMoney(existing.revenue + (Number(line.total) || 0));
      itemAgg.set(key, existing);
    }
  }

  for (const pay of payments) {
    const d = String(pay.date || '').slice(0, 10);
    const ym = d.slice(0, 7);
    const amt = roundMoney(pay.amount);

    if (d === refDate) todayIncome = roundMoney(todayIncome + amt);
    if (d >= weekStart && d <= refDate) weekIncome = roundMoney(weekIncome + amt);
    else if (d >= prevWeekStart && d <= prevWeekEnd)
      prevWeekIncome = roundMoney(prevWeekIncome + amt);

    if (ym === refMonth) monthIncome = roundMoney(monthIncome + amt);
    else if (ym === prevMonth) prevMonthIncome = roundMoney(prevMonthIncome + amt);

    if (dailyMap.has(d)) {
      const b = dailyMap.get(d);
      b.income = roundMoney(b.income + amt);
    }
    if (monthlyMap.has(ym)) {
      const m = monthlyMap.get(ym);
      m.income = roundMoney(m.income + amt);
    }
  }

  const topShops = shops
    .map((s) => {
      const bal = balances.byShop.get(s.id) || {
        totalBilled: 0,
        totalPaid: 0,
        pending: 0,
      };
      return {
        id: s.id,
        name: s.name,
        totalBilled: bal.totalBilled,
        totalPaid: bal.totalPaid,
        pending: bal.pending,
      };
    })
    .filter((s) => s.totalBilled > 0 || s.pending > 0)
    .sort((a, b) => b.totalBilled - a.totalBilled)
    .slice(0, 5);

  const topItems = [...itemAgg.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  return {
    summary: {
      totalIncome,
      totalPending,
      totalBilled,
      collectionRate,
      shopCount: shops.length,
      billCount: bills.length,
    },
    periods: {
      today: { billed: todayBilled, income: todayIncome, billCount: todayBills },
      week: {
        billed: weekBilled,
        income: weekIncome,
        prevBilled: prevWeekBilled,
        prevIncome: prevWeekIncome,
        salesGrowthPct: computeGrowthPct(weekBilled, prevWeekBilled),
        incomeGrowthPct: computeGrowthPct(weekIncome, prevWeekIncome),
      },
      month: {
        billed: monthBilled,
        income: monthIncome,
        prevBilled: prevMonthBilled,
        prevIncome: prevMonthIncome,
        salesGrowthPct: computeGrowthPct(monthBilled, prevMonthBilled),
        incomeGrowthPct: computeGrowthPct(monthIncome, prevMonthIncome),
      },
    },
    dailySeries,
    monthlySeries,
    topShops,
    topItems,
  };
}
