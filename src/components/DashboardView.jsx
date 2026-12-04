import React from 'react';
import {
  Plus,
  BarChart3,
  IndianRupee,
  Sparkles,
  Store,
  Package,
  ChevronRight,
} from 'lucide-react';
import { formatCurrency } from '../../shared/billing.js';

export function DashboardView({
  state,
  onNavigate,
  onOpenShop,
  onOpenBill,
  onOpenPaymentForShop,
  onLoadDemo,
}) {
  const { overall, shops, bills, items, settings } = state;
  const currency = settings.currency || '₹';

  const pendingShops = [...shops]
    .filter((s) => s.pending > 0)
    .sort((a, b) => b.pending - a.pending);

  const recentBills = [...bills]
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 5);

  const isFresh = shops.length === 0 && items.length === 0 && bills.length === 0;

  return (
    <div className="list-stack" style={{ gap: 16 }}>
      {/* Minimal Hero Balance Card */}
      <div className="hero-card">
        <div>
          <div className="hero-label">Pending Balance</div>
          <div className="hero-amount num">
            {formatCurrency(overall.totalPending, currency)}
          </div>
        </div>

        <div className="hero-meta num">
          <span>Received: {formatCurrency(overall.totalPaid, currency)}</span>
          <span>•</span>
          <span>Billed: {formatCurrency(overall.totalBilled, currency)}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button className="hero-cta" onClick={() => onNavigate('new-bill')}>
            <Plus size={18} /> New Bill
          </button>
          <button
            className="hero-cta"
            style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
            onClick={() => onNavigate('analytics')}
          >
            <BarChart3 size={17} /> Analytics
          </button>
        </div>
      </div>

      {isFresh && (
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: 16 }}>Quick Start</div>
          <div className="muted" style={{ fontSize: 13, margin: '4px 0 12px' }}>
            Works 100% offline on this device. Add your items &amp; shops, or try sample data.
          </div>
          <div className="row-wrap">
            <button className="btn btn-primary btn-sm" onClick={onLoadDemo}>
              <Sparkles size={15} /> Try Sample Data
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('items')}>
              <Package size={15} /> Add Items
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('shops')}>
              <Store size={15} /> Add Shops
            </button>
          </div>
        </div>
      )}

      {/* Pending Shops */}
      {pendingShops.length > 0 && (
        <div className="list-stack" style={{ gap: 8 }}>
          <div className="row-between">
            <h2 className="section-heading">Pending by Shop</h2>
            <button
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 32, padding: '4px 10px' }}
              onClick={() => onNavigate('shops')}
            >
              All ({shops.length}) <ChevronRight size={14} />
            </button>
          </div>

          <div className="clean-list">
            {pendingShops.map((shop) => (
              <div
                key={shop.id}
                className="clean-row"
                onClick={() => onOpenShop(shop.id)}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{shop.name}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {shop.unpaidBillCount} unpaid bill{shop.unpaidBillCount === 1 ? '' : 's'}
                  </div>
                </div>
                <div className="row-wrap" style={{ flexShrink: 0 }}>
                  <span
                    className="num"
                    style={{ fontWeight: 800, color: 'var(--warning)', fontSize: 15 }}
                  >
                    {formatCurrency(shop.pending, currency)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    style={{ minHeight: 34, padding: '4px 10px' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPaymentForShop(shop);
                    }}
                  >
                    <IndianRupee size={13} /> Pay
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Bills */}
      {recentBills.length > 0 && (
        <div className="list-stack" style={{ gap: 8 }}>
          <div className="row-between">
            <h2 className="section-heading">Recent Bills</h2>
            <button
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 32, padding: '4px 10px' }}
              onClick={() => onNavigate('bills')}
            >
              All ({bills.length}) <ChevronRight size={14} />
            </button>
          </div>

          <div className="clean-list">
            {recentBills.map((bill) => (
              <div
                key={bill.id}
                className="clean-row"
                onClick={() => onOpenBill(bill)}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{bill.shopName}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {bill.billNumber} • {bill.date}
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="num" style={{ fontWeight: 700 }}>
                    {formatCurrency(bill.totalAmount, currency)}
                  </div>
                  <span className={`badge badge-${bill.status}`}>
                    {bill.status === 'paid'
                      ? 'PAID'
                      : bill.status === 'partial'
                      ? `DUE ${formatCurrency(bill.pendingAmount, currency)}`
                      : 'PENDING'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
