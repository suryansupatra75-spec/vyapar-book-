import React, { useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, BarChart3, ArrowUpRight } from 'lucide-react';
import { computeAnalytics, formatCurrency } from '../../shared/billing.js';

function GrowthBadge({ pct, label }) {
  if (pct === 0) {
    return (
      <span className="badge badge-neutral">
        0% {label}
      </span>
    );
  }
  const positive = pct > 0;
  return (
    <span className={`badge ${positive ? 'badge-paid' : 'badge-pending'}`}>
      {positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
      <span style={{ marginLeft: 3 }}>
        {positive ? `+${pct}%` : `${pct}%`} {label}
      </span>
    </span>
  );
}

export function AnalyticsView({
  state,
  onOpenShop,
  onNavigate,
}) {
  const { shops, bills, payments, settings } = state;
  const currency = settings.currency || '₹';

  const analytics = useMemo(
    () => computeAnalytics(shops, bills, payments),
    [shops, bills, payments]
  );

  const [range, setRange] = useState('7d'); // '7d' | '6m'
  const series = range === '7d' ? analytics.dailySeries : analytics.monthlySeries;
  const [selectedIdx, setSelectedIdx] = useState(series.length - 1);

  const safeIdx = Math.min(selectedIdx, series.length - 1);
  const activePoint = series[safeIdx] || { label: '', key: '', billed: 0, income: 0 };

  const maxVal = useMemo(() => {
    const m = Math.max(
      1,
      ...series.map((p) => Math.max(p.billed, p.income))
    );
    return m;
  }, [series]);

  const activePeriodStats =
    range === '7d' ? analytics.periods.week : analytics.periods.month;
  const periodCompareLabel = range === '7d' ? 'vs prev 7d' : 'vs last mo';

  const { totalIncome, totalPending, totalBilled, collectionRate } = analytics.summary;

  return (
    <div className="list-stack" style={{ gap: 14 }}>
      <div className="row-between">
        <h2 className="section-title">Business Analytics</h2>
        <span className="badge badge-neutral">
          {analytics.summary.billCount} Bills • {analytics.summary.shopCount} Shops
        </span>
      </div>

      {/* Top Total Income & Total Pending KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card income">
          <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>
            TOTAL INCOME (RECEIVED)
          </div>
          <div className="num" style={{ fontSize: 22, fontWeight: 800, color: 'var(--success)' }}>
            {formatCurrency(totalIncome, currency)}
          </div>
          <div style={{ marginTop: 4 }}>
            <GrowthBadge
              pct={activePeriodStats.incomeGrowthPct}
              label={periodCompareLabel}
            />
          </div>
        </div>

        <div
          className="kpi-card pending"
          style={{ cursor: 'pointer' }}
          onClick={() => onNavigate('shops')}
        >
          <div className="row-between">
            <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>
              TOTAL PENDING MONEY
            </span>
            <ArrowUpRight size={14} className="muted" />
          </div>
          <div className="num" style={{ fontSize: 22, fontWeight: 800, color: 'var(--warning)' }}>
            {formatCurrency(totalPending, currency)}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            {totalBilled > 0
              ? `${100 - collectionRate}% yet to collect`
              : 'No pending dues'}
          </div>
        </div>
      </div>

      {/* Total Sales + Collection Bar */}
      <div className="card">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <div>
            <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>
              TOTAL BILLED SALES
            </div>
            <div className="num" style={{ fontSize: 20, fontWeight: 800 }}>
              {formatCurrency(totalBilled, currency)}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>
              COLLECTION RATE
            </div>
            <div className="num" style={{ fontSize: 18, fontWeight: 800, color: 'var(--success)' }}>
              {collectionRate}%
            </div>
          </div>
        </div>

        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${collectionRate}%` }}
          />
        </div>

        <div className="row-between muted num" style={{ fontSize: 12, marginTop: 8 }}>
          <span>Today Sales: {formatCurrency(analytics.periods.today.billed, currency)}</span>
          <span>Today Income: {formatCurrency(analytics.periods.today.income, currency)}</span>
        </div>
      </div>

      {/* Growth Chart */}
      <div className="card">
        <div className="row-between" style={{ marginBottom: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Growth: Sales vs Income</div>
            <div className="muted" style={{ fontSize: 12 }}>
              Tap any {range === '7d' ? 'day' : 'month'} bar to inspect
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`pill-tab ${range === '7d' ? 'active' : ''}`}
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={() => {
                setRange('7d');
                setSelectedIdx(6);
              }}
            >
              7 Days
            </button>
            <button
              type="button"
              className={`pill-tab ${range === '6m' ? 'active' : ''}`}
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={() => {
                setRange('6m');
                setSelectedIdx(5);
              }}
            >
              6 Months
            </button>
          </div>
        </div>

        {/* Selected Period Summary */}
        <div
          style={{
            background: 'var(--surface-subtle)',
            borderRadius: 10,
            padding: '8px 12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 13 }}>
            {activePoint.label} ({activePoint.key})
          </div>
          <div className="row-wrap num" style={{ fontSize: 13 }}>
            <span style={{ color: '#0f766e', fontWeight: 700 }}>
              Sales: {formatCurrency(activePoint.billed, currency)}
            </span>
            <span style={{ color: '#16a34a', fontWeight: 700 }}>
              Income: {formatCurrency(activePoint.income, currency)}
            </span>
          </div>
        </div>

        {/* Interactive Bars */}
        <div
          className="chart-bars"
          style={{ gridTemplateColumns: `repeat(${series.length}, 1fr)` }}
        >
          {series.map((point, idx) => {
            const billedH = point.billed > 0 ? Math.max(8, Math.round((point.billed / maxVal) * 96)) : 4;
            const incomeH = point.income > 0 ? Math.max(8, Math.round((point.income / maxVal) * 96)) : 4;
            return (
              <button
                key={point.key}
                type="button"
                className={`chart-col ${safeIdx === idx ? 'active' : ''}`}
                onClick={() => setSelectedIdx(idx)}
              >
                <div className="chart-pair">
                  <div
                    className="chart-bar sales"
                    style={{ height: `${billedH}px`, opacity: point.billed > 0 ? 1 : 0.2 }}
                  />
                  <div
                    className="chart-bar income"
                    style={{ height: `${incomeH}px`, opacity: point.income > 0 ? 1 : 0.2 }}
                  />
                </div>
                <span className="chart-label">{point.label}</span>
              </button>
            );
          })}
        </div>

        <div className="row-between" style={{ marginTop: 8, fontSize: 12 }}>
          <div className="row-wrap muted">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: '#0f766e', display: 'inline-block' }} />
              Billed Sales
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: '#16a34a', display: 'inline-block' }} />
              Income Collected
            </span>
          </div>
          <GrowthBadge pct={activePeriodStats.salesGrowthPct} label="sales" />
        </div>
      </div>

      {/* Top Shops Breakdown */}
      <div className="list-stack" style={{ gap: 8 }}>
        <h2 className="section-heading">Top Shops</h2>
        {analytics.topShops.length === 0 ? (
          <div className="card empty-box">
            <BarChart3 size={26} />
            <div>Create bills to see shop growth and rankings.</div>
          </div>
        ) : (
          <div className="clean-list">
            {analytics.topShops.map((shop) => {
              const paidPct =
                shop.totalBilled > 0
                  ? Math.min(100, Math.round((shop.totalPaid / shop.totalBilled) * 100))
                  : 0;
              return (
                <div
                  key={shop.id}
                  className="clean-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                  onClick={() => onOpenShop(shop.id)}
                >
                  <div className="row-between">
                    <span style={{ fontWeight: 700 }}>{shop.name}</span>
                    <span className="num" style={{ fontWeight: 800 }}>
                      {formatCurrency(shop.totalBilled, currency)}
                    </span>
                  </div>
                  <div className="progress-track" style={{ height: 6 }}>
                    <div className="progress-fill" style={{ width: `${paidPct}%` }} />
                  </div>
                  <div className="row-between muted num" style={{ fontSize: 12 }}>
                    <span style={{ color: 'var(--success)' }}>
                      Paid: {formatCurrency(shop.totalPaid, currency)}
                    </span>
                    <span style={{ color: shop.pending > 0 ? 'var(--warning)' : 'var(--success)' }}>
                      Pending: {formatCurrency(shop.pending, currency)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Selling Items */}
      {analytics.topItems.length > 0 && (
        <div className="list-stack" style={{ gap: 8 }}>
          <h2 className="section-heading">Top Selling Items</h2>
          <div className="clean-list">
            {analytics.topItems.map((item) => (
              <div key={`${item.name}-${item.unit}`} className="clean-row" style={{ cursor: 'default' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{item.name}</div>
                  <div className="muted num" style={{ fontSize: 12 }}>
                    Sold: {item.qty} {item.unit}
                  </div>
                </div>
                <div className="num" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                  {formatCurrency(item.revenue, currency)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
