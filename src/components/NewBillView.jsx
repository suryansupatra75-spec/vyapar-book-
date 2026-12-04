import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  ArrowRight,
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  computeBillTotals,
  computeLineTotal,
  formatCurrency,
} from '../../shared/billing.js';

export function NewBillView({
  shops,
  items,
  currency = '₹',
  preselectedShopId = '',
  onCreateShop,
  onCreateItem,
  onCreateBill,
  onBillCreated,
}) {
  const [shopId, setShopId] = useState(preselectedShopId || shops[0]?.id || '');
  const [lines, setLines] = useState([]);
  const [itemSearch, setItemSearch] = useState('');

  // Quick add shop modal
  const [showAddShop, setShowAddShop] = useState(false);
  const [newShopName, setNewShopName] = useState('');
  const [newShopPhone, setNewShopPhone] = useState('');
  const [newShopArea, setNewShopArea] = useState('');

  // Custom item modal
  const [showCustomItem, setShowCustomItem] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customRate, setCustomRate] = useState('');
  const [customUnit, setCustomUnit] = useState('pcs');
  const [customQty, setCustomQty] = useState('1');
  const [saveToCatalog, setSaveToCatalog] = useState(true);

  // Finalize / Checkout sheet
  const [showCheckout, setShowCheckout] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [discount, setDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [payMode, setPayMode] = useState('unpaid'); // 'unpaid' | 'full' | 'partial'
  const [paidAmount, setPaidAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredCatalog = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        (it.category || '').toLowerCase().includes(q)
    );
  }, [items, itemSearch]);

  const qtyByItemId = useMemo(() => {
    const map = new Map();
    for (const l of lines) {
      if (l.itemId) map.set(l.itemId, l.qty);
    }
    return map;
  }, [lines]);

  const totals = useMemo(
    () => computeBillTotals(lines, Number(discount) || 0),
    [lines, discount]
  );

  const selectedShop = shops.find((s) => s.id === shopId) || null;

  function addCatalogItem(catalogItem) {
    setError('');
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.itemId === catalogItem.id);
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Number(copy[idx].qty || 0) + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          itemId: catalogItem.id,
          name: catalogItem.name,
          unit: catalogItem.unit,
          qty: 1,
          rate: catalogItem.rate,
        },
      ];
    });
  }

  function updateLine(idx, field, value) {
    setLines((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  }

  function stepQty(idx, delta) {
    setLines((prev) => {
      const copy = [...prev];
      const next = Math.round(((Number(copy[idx].qty) || 0) + delta) * 100) / 100;
      if (next <= 0) {
        return copy.filter((_, i) => i !== idx);
      }
      copy[idx] = { ...copy[idx], qty: next };
      return copy;
    });
  }

  function removeLine(idx) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleQuickCreateShop(e) {
    e.preventDefault();
    if (!newShopName.trim()) return;
    const created = await onCreateShop({
      name: newShopName.trim(),
      phone: newShopPhone.trim(),
      area: newShopArea.trim(),
    });
    setShopId(created.id);
    setNewShopName('');
    setNewShopPhone('');
    setNewShopArea('');
    setShowAddShop(false);
  }

  async function handleAddCustomItem(e) {
    e.preventDefault();
    if (!customName.trim()) return;
    const rateNum = Number(customRate) || 0;
    const qtyNum = Number(customQty) || 1;
    let itemId = null;

    if (saveToCatalog) {
      const created = await onCreateItem({
        name: customName.trim(),
        rate: rateNum,
        unit: customUnit.trim() || 'pcs',
      });
      itemId = created.id;
    }

    setLines((prev) => [
      ...prev,
      {
        itemId,
        name: customName.trim(),
        unit: customUnit.trim() || 'pcs',
        qty: qtyNum,
        rate: rateNum,
      },
    ]);
    setCustomName('');
    setCustomRate('');
    setCustomQty('1');
    setShowCustomItem(false);
  }

  async function handleSubmitBill(e) {
    e.preventDefault();
    setError('');
    if (!shopId) {
      setError('Select a shop first.');
      return;
    }
    if (lines.length === 0) {
      setError('Tap at least one item.');
      return;
    }

    let initialPayment = null;
    if (payMode === 'full' && totals.totalAmount > 0) {
      initialPayment = { amount: totals.totalAmount, method: payMethod };
    } else if (payMode === 'partial' && Number(paidAmount) > 0) {
      initialPayment = { amount: Number(paidAmount), method: payMethod };
    }

    setSaving(true);
    try {
      const result = await onCreateBill({
        shopId,
        date,
        items: lines.map((l) => ({
          itemId: l.itemId,
          name: l.name,
          unit: l.unit,
          qty: Number(l.qty),
          rate: Number(l.rate),
        })),
        discount: Number(discount) || 0,
        notes,
        initialPayment,
      });
      setLines([]);
      setDiscount('');
      setNotes('');
      setPayMode('unpaid');
      setPaidAmount('');
      setShowCheckout(false);
      onBillCreated?.(result.bill, initialPayment?.amount || 0);
    } catch (err) {
      setError(err.message || 'Could not save bill');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="list-stack" style={{ gap: 14 }}>
      {/* 1. Shop Pill Strip */}
      <div className="list-stack" style={{ gap: 8 }}>
        <div className="row-between">
          <span className="section-heading">Shop</span>
          <button
            type="button"
            className="pill-tab"
            style={{ padding: '5px 12px' }}
            onClick={() => setShowAddShop(true)}
          >
            + Add Shop
          </button>
        </div>

        {shops.length === 0 ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowAddShop(true)}
          >
            <Plus size={16} /> Add First Shop
          </button>
        ) : (
          <div className="h-scroll">
            {shops.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`pill-tab ${shopId === s.id ? 'active' : ''}`}
                onClick={() => setShopId(s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Search + Tap-to-Add Item Tiles */}
      <div className="list-stack" style={{ gap: 10 }}>
        <div className="row-between">
          <span className="section-heading">Tap Items ({items.length})</span>
          <button
            type="button"
            className="pill-tab"
            style={{ padding: '5px 12px' }}
            onClick={() => setShowCustomItem(true)}
          >
            + Custom Item
          </button>
        </div>

        {items.length > 0 && (
          <div className="search-wrap">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search items..."
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
            />
          </div>
        )}

        {items.length === 0 ? (
          <div className="card empty-box">
            <div>No saved items yet.</div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCustomItem(true)}
            >
              <Plus size={15} /> Add Item
            </button>
          </div>
        ) : (
          <div className="pos-grid">
            {filteredCatalog.map((item) => {
              const qty = qtyByItemId.get(item.id) || 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`pos-tile ${qty > 0 ? 'selected' : ''}`}
                  onClick={() => addCatalogItem(item)}
                >
                  {qty > 0 && <span className="pos-qty-badge num">×{qty}</span>}
                  <div style={{ fontWeight: 700, fontSize: 14, paddingRight: 14 }}>
                    {item.name}
                  </div>
                  <div className="num" style={{ fontWeight: 700, fontSize: 13, color: 'var(--primary)' }}>
                    {formatCurrency(item.rate, currency)} / {item.unit}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Selected Items Quick Adjust */}
      {lines.length > 0 && (
        <div className="list-stack" style={{ gap: 8 }}>
          <span className="section-heading">Bill Items ({lines.length})</span>
          <div className="clean-list">
            {lines.map((line, idx) => (
              <div
                key={`${line.name}-${idx}`}
                className="clean-row"
                style={{ cursor: 'default', flexWrap: 'wrap' }}
              >
                <div style={{ flex: '1 1 160px' }}>
                  <div style={{ fontWeight: 700 }}>{line.name}</div>
                  <div className="muted num" style={{ fontSize: 12 }}>
                    {formatCurrency(line.rate, currency)} / {line.unit}
                  </div>
                </div>

                <div className="row-wrap">
                  <div className="qty-stepper">
                    <button type="button" onClick={() => stepQty(idx, -1)}>
                      −
                    </button>
                    <input
                      className="num"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={line.qty}
                      onChange={(e) => updateLine(idx, 'qty', e.target.value)}
                    />
                    <button type="button" onClick={() => stepQty(idx, 1)}>
                      +
                    </button>
                  </div>
                  <div className="num" style={{ fontWeight: 800, minWidth: 70, textAlign: 'right' }}>
                    {formatCurrency(computeLineTotal(line.qty, line.rate), currency)}
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32, color: 'var(--danger)' }}
                    onClick={() => removeLine(idx)}
                    aria-label="Remove item"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sticky Interactive Bottom Bar */}
      {lines.length > 0 && (
        <div className="checkout-dock">
          <div>
            <div style={{ fontSize: 12, opacity: 0.78 }}>
              {selectedShop ? selectedShop.name : 'Select shop'} • {lines.length} item
              {lines.length === 1 ? '' : 's'}
            </div>
            <div className="num" style={{ fontSize: 20, fontWeight: 800 }}>
              {formatCurrency(totals.totalAmount, currency)}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!shopId) {
                setError('Select a shop first.');
                return;
              }
              setError('');
              setShowCheckout(true);
            }}
          >
            Save Bill <ArrowRight size={16} />
          </button>
        </div>
      )}

      {error && (
        <div style={{ color: 'var(--danger)', fontWeight: 600, fontSize: 14 }}>
          {error}
        </div>
      )}

      {/* Finalize & Payment Sheet */}
      {showCheckout && (
        <div className="modal-backdrop" onClick={() => setShowCheckout(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <div>
                <h2 className="section-title">Save Bill</h2>
                <div className="muted" style={{ fontSize: 13 }}>
                  {selectedShop?.name} • {lines.length} item{lines.length === 1 ? '' : 's'}
                </div>
              </div>
              <button className="icon-btn" onClick={() => setShowCheckout(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitBill} className="form-grid">
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Bill Date</label>
                  <input
                    className="input"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Discount ({currency})</label>
                  <input
                    className="input num"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label>Payment</label>
                <div className="h-scroll">
                  <button
                    type="button"
                    className={`pill-tab ${payMode === 'unpaid' ? 'active' : ''}`}
                    onClick={() => setPayMode('unpaid')}
                  >
                    Pending
                  </button>
                  <button
                    type="button"
                    className={`pill-tab ${payMode === 'full' ? 'active' : ''}`}
                    onClick={() => setPayMode('full')}
                  >
                    Full Paid
                  </button>
                  <button
                    type="button"
                    className={`pill-tab ${payMode === 'partial' ? 'active' : ''}`}
                    onClick={() => setPayMode('partial')}
                  >
                    Partial
                  </button>
                </div>
              </div>

              {payMode !== 'unpaid' && (
                <div className="form-grid form-grid-2">
                  {payMode === 'partial' && (
                    <div className="field">
                      <label>Amount Paid ({currency})</label>
                      <input
                        className="input num"
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="0"
                        value={paidAmount}
                        onChange={(e) => setPaidAmount(e.target.value)}
                        required
                      />
                    </div>
                  )}
                  <div className="field">
                    <label>Mode</label>
                    <select
                      className="select"
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank">Bank</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="field">
                <label>Note (Optional)</label>
                <input
                  className="input"
                  placeholder="Optional note"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div
                style={{
                  background: 'var(--primary-soft)',
                  borderRadius: 12,
                  padding: '12px 14px',
                }}
                className="row-between"
              >
                <span style={{ fontWeight: 700 }}>Total Bill</span>
                <span className="num" style={{ fontSize: 22, fontWeight: 800, color: 'var(--primary)' }}>
                  {formatCurrency(totals.totalAmount, currency)}
                </span>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ minHeight: 48, fontSize: 15 }}
                disabled={saving}
              >
                <CheckCircle2 size={18} />
                {saving ? 'Generating...' : 'Generate Bill'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Shop Modal */}
      {showAddShop && (
        <div className="modal-backdrop" onClick={() => setShowAddShop(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <h2 className="section-title">New Shop</h2>
              <button className="icon-btn" onClick={() => setShowAddShop(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleQuickCreateShop} className="form-grid">
              <div className="field">
                <label>Shop Name *</label>
                <input
                  className="input"
                  required
                  autoFocus
                  placeholder="e.g. Sharma Kirana"
                  value={newShopName}
                  onChange={(e) => setNewShopName(e.target.value)}
                />
              </div>
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Phone</label>
                  <input
                    className="input"
                    placeholder="Optional"
                    value={newShopPhone}
                    onChange={(e) => setNewShopPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Area</label>
                  <input
                    className="input"
                    placeholder="Optional"
                    value={newShopArea}
                    onChange={(e) => setNewShopArea(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">
                Save Shop
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Custom Item Modal */}
      {showCustomItem && (
        <div className="modal-backdrop" onClick={() => setShowCustomItem(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <h2 className="section-title">Custom Item</h2>
              <button className="icon-btn" onClick={() => setShowCustomItem(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddCustomItem} className="form-grid">
              <div className="field">
                <label>Item Name *</label>
                <input
                  className="input"
                  required
                  autoFocus
                  placeholder="e.g. Wheat Flour 10kg"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
              </div>
              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Rate ({currency})</label>
                  <input
                    className="input num"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0"
                    value={customRate}
                    onChange={(e) => setCustomRate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Qty &amp; Unit</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input num"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={customQty}
                      onChange={(e) => setCustomQty(e.target.value)}
                    />
                    <input
                      className="input"
                      value={customUnit}
                      onChange={(e) => setCustomUnit(e.target.value)}
                      placeholder="pcs"
                    />
                  </div>
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={saveToCatalog}
                  onChange={(e) => setSaveToCatalog(e.target.checked)}
                />
                Save item &amp; rate for future bills
              </label>
              <button type="submit" className="btn btn-primary">
                Add to Bill
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
