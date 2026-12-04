import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Store,
  ArrowLeft,
  Phone,
  IndianRupee,
  Pencil,
  Trash2,
  X,
  Receipt,
} from 'lucide-react';
import { formatCurrency } from '../../shared/billing.js';

export function ShopsView({
  shops,
  bills,
  payments,
  currency = '₹',
  selectedShopId,
  onSelectShop,
  onCreateShop,
  onUpdateShop,
  onDeleteShop,
  onNewBillForShop,
  onOpenBill,
  onOpenStatement,
  onOpenPaymentForShop,
  onOpenPaymentForBill,
  onDeletePayment,
}) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [detailTab, setDetailTab] = useState('bills');
  const [modalShop, setModalShop] = useState(null);
  const [form, setForm] = useState({
    name: '',
    ownerName: '',
    phone: '',
    area: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const selectedShop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) || null,
    [shops, selectedShopId]
  );

  const filteredShops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shops
      .filter((s) => {
        if (filterMode === 'pending' && s.pending <= 0) return false;
        if (filterMode === 'settled' && s.pending > 0) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          (s.area || '').toLowerCase().includes(q) ||
          (s.phone || '').includes(q)
        );
      })
      .sort((a, b) => b.pending - a.pending);
  }, [shops, search, filterMode]);

  function openAdd() {
    setForm({ name: '', ownerName: '', phone: '', area: '', notes: '' });
    setModalShop({});
  }

  function openEdit(shop) {
    setForm({
      name: shop.name,
      ownerName: shop.ownerName || '',
      phone: shop.phone || '',
      area: shop.area || '',
      notes: shop.notes || '',
    });
    setModalShop(shop);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalShop?.id) {
        await onUpdateShop(modalShop.id, form);
      } else {
        await onCreateShop(form);
      }
      setModalShop(null);
    } finally {
      setSaving(false);
    }
  }

  if (selectedShop) {
    const shopBills = bills
      .filter((b) => b.shopId === selectedShop.id)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const shopPayments = payments
      .filter((p) => p.shopId === selectedShop.id)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    return (
      <div className="list-stack" style={{ gap: 12 }}>
        <div className="row-between">
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => onSelectShop(null)}
          >
            <ArrowLeft size={15} /> Shops
          </button>

          <div className="row-wrap">
            {selectedShop.phone && (
              <a className="icon-btn" href={`tel:${selectedShop.phone}`} aria-label="Call shop">
                <Phone size={15} />
              </a>
            )}
            <button
              className="icon-btn"
              onClick={() => openEdit(selectedShop)}
              aria-label="Edit shop"
            >
              <Pencil size={15} />
            </button>
            <button
              className="icon-btn"
              style={{ color: 'var(--danger)' }}
              onClick={async () => {
                const msg =
                  selectedShop.billCount > 0
                    ? `Delete "${selectedShop.name}" and its ${selectedShop.billCount} bills?`
                    : `Delete "${selectedShop.name}"?`;
                if (confirm(msg)) {
                  await onDeleteShop(selectedShop.id, selectedShop.billCount > 0);
                  onSelectShop(null);
                }
              }}
              aria-label="Delete shop"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        <div className="card">
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
            {selectedShop.name}
          </h2>
          {(selectedShop.ownerName || selectedShop.area) && (
            <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
              {[selectedShop.ownerName, selectedShop.area].filter(Boolean).join(' • ')}
            </div>
          )}

          <div className="mini-stats" style={{ marginTop: 12 }}>
            <div className="mini-stat">
              <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>BILLED</div>
              <div className="num" style={{ fontWeight: 800 }}>
                {formatCurrency(selectedShop.totalBilled, currency)}
              </div>
            </div>
            <div className="mini-stat">
              <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>PAID</div>
              <div className="num" style={{ fontWeight: 800, color: 'var(--success)' }}>
                {formatCurrency(selectedShop.totalPaid, currency)}
              </div>
            </div>
            <div className="mini-stat">
              <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>DUE</div>
              <div className="num" style={{ fontWeight: 800, color: 'var(--warning)' }}>
                {formatCurrency(selectedShop.pending, currency)}
              </div>
            </div>
          </div>

          <div className="row-wrap" style={{ marginTop: 12 }}>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => onNewBillForShop(selectedShop.id)}
            >
              <Plus size={15} /> New Bill
            </button>
            {selectedShop.pending > 0 && (
              <button
                className="btn btn-success btn-sm"
                onClick={() => onOpenPaymentForShop(selectedShop)}
              >
                <IndianRupee size={15} /> Receive Pay
              </button>
            )}
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenStatement(selectedShop, shopBills)}
            >
              <Receipt size={15} /> Statement
            </button>
          </div>
        </div>

        <div className="h-scroll">
          <button
            className={`pill-tab ${detailTab === 'bills' ? 'active' : ''}`}
            onClick={() => setDetailTab('bills')}
          >
            Bills ({shopBills.length})
          </button>
          <button
            className={`pill-tab ${detailTab === 'payments' ? 'active' : ''}`}
            onClick={() => setDetailTab('payments')}
          >
            Payments ({shopPayments.length})
          </button>
        </div>

        {detailTab === 'bills' ? (
          shopBills.length === 0 ? (
            <div className="card empty-box">No bills yet.</div>
          ) : (
            <div className="clean-list">
              {shopBills.map((bill) => (
                <div
                  key={bill.id}
                  className="clean-row"
                  onClick={() => onOpenBill(bill)}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{bill.billNumber}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {bill.date} • {bill.items.length} item{bill.items.length === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div className="row-wrap">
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
                    {bill.pendingAmount > 0 && (
                      <button
                        className="btn btn-success btn-sm"
                        style={{ minHeight: 34, padding: '4px 10px' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPaymentForBill(selectedShop, bill);
                        }}
                      >
                        Pay
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : shopPayments.length === 0 ? (
          <div className="card empty-box">No payments recorded yet.</div>
        ) : (
          <div className="clean-list">
            {shopPayments.map((pay) => (
              <div key={pay.id} className="clean-row" style={{ cursor: 'default' }}>
                <div>
                  <div className="num" style={{ fontWeight: 800, color: 'var(--success)' }}>
                    + {formatCurrency(pay.amount, currency)}
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {pay.date} • {pay.method}
                    {pay.note ? ` • ${pay.note}` : ''}
                  </div>
                </div>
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
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="list-stack" style={{ gap: 12 }}>
      <div className="row-between">
        <h2 className="section-title">Shops ({shops.length})</h2>
        <button className="btn btn-primary btn-sm" onClick={openAdd}>
          <Plus size={16} /> Add Shop
        </button>
      </div>

      <div className="search-wrap">
        <Search size={16} />
        <input
          className="input"
          placeholder="Search shops..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="h-scroll">
        <button
          className={`pill-tab ${filterMode === 'all' ? 'active' : ''}`}
          onClick={() => setFilterMode('all')}
        >
          All ({shops.length})
        </button>
        <button
          className={`pill-tab ${filterMode === 'pending' ? 'active' : ''}`}
          onClick={() => setFilterMode('pending')}
        >
          Due ({shops.filter((s) => s.pending > 0).length})
        </button>
        <button
          className={`pill-tab ${filterMode === 'settled' ? 'active' : ''}`}
          onClick={() => setFilterMode('settled')}
        >
          Settled ({shops.filter((s) => s.pending <= 0).length})
        </button>
      </div>

      {filteredShops.length === 0 ? (
        <div className="card empty-box">
          <Store size={28} />
          <div>{shops.length === 0 ? 'No shops added yet.' : 'No shops match.'}</div>
        </div>
      ) : (
        <div className="clean-list">
          {filteredShops.map((shop) => (
            <div
              key={shop.id}
              className="clean-row"
              onClick={() => onSelectShop(shop.id)}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{shop.name}</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {[shop.area, `${shop.billCount} bills`].filter(Boolean).join(' • ')}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                {shop.pending > 0 ? (
                  <span className="badge badge-pending num">
                    Due {formatCurrency(shop.pending, currency)}
                  </span>
                ) : (
                  <span className="badge badge-paid">Settled</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalShop && (
        <div className="modal-backdrop" onClick={() => setModalShop(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <h2 className="section-title">
                {modalShop.id ? 'Edit Shop' : 'New Shop'}
              </h2>
              <button className="icon-btn" onClick={() => setModalShop(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="form-grid">
              <div className="field">
                <label>Shop Name *</label>
                <input
                  className="input"
                  required
                  autoFocus
                  placeholder="e.g. Sharma Kirana"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Owner Name</label>
                  <input
                    className="input"
                    placeholder="Optional"
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Phone</label>
                  <input
                    className="input"
                    placeholder="Optional"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Area / Market</label>
                <input
                  className="input"
                  placeholder="Optional"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Shop'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
