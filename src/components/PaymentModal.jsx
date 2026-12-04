import React, { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '../../shared/billing.js';

export function PaymentModal({
  shop,
  bill = null,
  suggestedAmount = 0,
  currency = '₹',
  onClose,
  onSave,
}) {
  const [amount, setAmount] = useState(
    suggestedAmount > 0 ? String(suggestedAmount) : ''
  );
  const [method, setMethod] = useState('Cash');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState(bill ? `Paid for ${bill.billNumber}` : '');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      await onSave({
        shopId: shop.id,
        billId: bill ? bill.id : null,
        amount: num,
        method,
        date,
        note,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <h2 className="section-title">Receive Payment</h2>
            <div className="muted" style={{ fontSize: 13 }}>
              {shop.name}
              {bill ? ` • ${bill.billNumber}` : ''}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {suggestedAmount > 0 && (
          <div className="h-scroll">
            <button
              type="button"
              className="pill-tab active"
              onClick={() => setAmount(String(suggestedAmount))}
            >
              Full: {formatCurrency(suggestedAmount, currency)}
            </button>
            {suggestedAmount >= 2 && (
              <button
                type="button"
                className="pill-tab"
                onClick={() =>
                  setAmount(String(Math.round((suggestedAmount / 2) * 100) / 100))
                }
              >
                Half: {formatCurrency(suggestedAmount / 2, currency)}
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label>Amount ({currency})</label>
            <input
              className="input num"
              style={{ fontSize: 20, fontWeight: 700 }}
              type="number"
              step="0.01"
              min="0.01"
              required
              autoFocus
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="field">
            <label>Mode</label>
            <div className="h-scroll">
              {['Cash', 'UPI', 'Bank', 'Cheque'].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`pill-tab ${method === m ? 'active' : ''}`}
                  onClick={() => setMethod(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Date</label>
              <input
                className="input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Note</label>
              <input
                className="input"
                placeholder="Optional"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-success" disabled={saving}>
            <CheckCircle2 size={18} />
            {saving ? 'Saving...' : 'Save Payment'}
          </button>
        </form>
      </div>
    </div>
  );
}
