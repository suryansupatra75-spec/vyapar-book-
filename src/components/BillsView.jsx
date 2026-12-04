import React, { useMemo, useState } from 'react';
import { Search, FileText, Trash2 } from 'lucide-react';
import { formatCurrency } from '../../shared/billing.js';

export function BillsView({
  bills,
  payments,
  shops,
  currency = '₹',
  onOpenBill,
  onOpenPaymentForBill,
  onDeleteBill,
  onDeletePayment,
}) {
  const [tab, setTab] = useState('bills');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const shopById = useMemo(() => new Map(shops.map((s) => [s.id, s])), [shops]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...bills]
      .filter((b) => {
        if (statusFilter === 'pending' && b.status === 'paid') return false;
        if (statusFilter === 'paid' && b.status !== 'paid') return false;
        if (!q) return true;
        return (
          b.billNumber.toLowerCase().includes(q) ||
          b.shopName.toLowerCase().includes(q) ||
          b.items.some((i) => i.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [bills, statusFilter, search]);

  const sortedPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...payments]
      .filter((p) => {
        if (!q) return true;
        const shopName = shopById.get(p.shopId)?.name || '';
        return (
          shopName.toLowerCase().includes(q) ||
          (p.method || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [payments, search, shopById]);

  return (
    <div className="list-stack" style={{ gap: 12 }}>
      <h2 className="section-title">Bills &amp; Payments</h2>

      <div className="h-scroll">
        <button
          className={`pill-tab ${tab === 'bills' ? 'active' : ''}`}
          onClick={() => setTab('bills')}
        >
          Bills ({bills.length})
        </button>
        <button
          className={`pill-tab ${tab === 'payments' ? 'active' : ''}`}
          onClick={() => setTab('payments')}
        >
          Payments ({payments.length})
        </button>
      </div>

      <div className="search-wrap">
        <Search size={16} />
        <input
          className="input"
          placeholder="Search shop, bill #, or item..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {tab === 'bills' ? (
        <>
          <div className="h-scroll">
            <button
              className={`pill-tab ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All
            </button>
            <button
              className={`pill-tab ${statusFilter === 'pending' ? 'active' : ''}`}
              onClick={() => setStatusFilter('pending')}
            >
              Pending
            </button>
            <button
              className={`pill-tab ${statusFilter === 'paid' ? 'active' : ''}`}
              onClick={() => setStatusFilter('paid')}
            >
              Paid
            </button>
          </div>

          {filteredBills.length === 0 ? (
            <div className="card empty-box">
              <FileText size={28} />
              <div>No bills found.</div>
            </div>
          ) : (
            <div className="clean-list">
              {filteredBills.map((bill) => {
                const shop = shopById.get(bill.shopId);
                return (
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

                    <div className="row-wrap" style={{ flexShrink: 0 }}>
                      <div style={{ textAlign: 'right' }}>
                        <div className="num" style={{ fontWeight: 700 }}>
                          {formatCurrency(bill.totalAmount, currency)}
                        </div>
                        <span className={`badge badge-${bill.status}`}>
                          {bill.status === 'paid'
                            ? 'PAID'
                            : `DUE ${formatCurrency(bill.pendingAmount, currency)}`}
                        </span>
                      </div>
                      {bill.pendingAmount > 0 && shop && (
                        <button
                          className="btn btn-success btn-sm"
                          style={{ minHeight: 34, padding: '4px 10px' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPaymentForBill(shop, bill);
                          }}
                        >
                          Pay
                        </button>
                      )}
                      <button
                        className="icon-btn"
                        style={{ width: 32, height: 32, color: 'var(--danger)' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Delete ${bill.billNumber}?`)) {
                            onDeleteBill(bill.id, bill.paidAmount > 0);
                          }
                        }}
                        aria-label="Delete bill"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : sortedPayments.length === 0 ? (
        <div className="card empty-box">No payments recorded yet.</div>
      ) : (
        <div className="clean-list">
          {sortedPayments.map((pay) => {
            const shopName = shopById.get(pay.shopId)?.name || 'Shop';
            return (
              <div key={pay.id} className="clean-row" style={{ cursor: 'default' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{shopName}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {pay.date} • {pay.method}
                    {pay.note ? ` • ${pay.note}` : ''}
                  </div>
                </div>
                <div className="row-wrap">
                  <span className="num" style={{ fontWeight: 800, color: 'var(--success)' }}>
                    + {formatCurrency(pay.amount, currency)}
                  </span>
                  <button
                    className="icon-btn"
                    style={{ width: 32, height: 32, color: 'var(--danger)' }}
                    onClick={() => {
                      if (confirm('Delete this payment?')) {
                        onDeletePayment(pay.id);
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
