import React from 'react';
import {
  X,
  Printer,
  Copy,
  MessageCircle,
  IndianRupee,
} from 'lucide-react';
import {
  formatBillText,
  formatCurrency,
  formatShopStatementText,
  getBillStatus,
} from '../../shared/billing.js';

export function BillPreviewModal({
  mode = 'bill', // 'bill' | 'statement'
  bill = null,
  shop = null,
  shopBills = [],
  shopBalance = null,
  settings = {},
  onClose,
  onCopy,
  onRecordPayment,
}) {
  const currency = settings.currency || '₹';

  if (mode === 'bill' && !bill) return null;
  if (mode === 'statement' && !shop) return null;

  const billStatus = bill ? getBillStatus(bill, bill.paidAmount || 0) : null;

  const shareText =
    mode === 'bill'
      ? formatBillText(bill, shop, settings, bill.paidAmount || 0)
      : formatShopStatementText(shop, shopBills, shopBalance, settings);

  function handleWhatsApp() {
    const digits = String(shop?.phone || '').replace(/\D/g, '');
    const phoneParam = digits.length >= 10 ? digits : '';
    const base = phoneParam ? `https://wa.me/${phoneParam}` : 'https://wa.me/';
    const url = `${base}?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function handleCopy() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).then(
        () => onCopy?.('Bill text copied! Ready to paste.'),
        () => onCopy?.('Could not copy automatically.')
      );
    } else {
      onCopy?.('Copy not supported in this browser.');
    }
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between no-print">
          <h2 className="section-title">
            {mode === 'bill' ? `Bill ${bill.billNumber}` : `Shop Bill Statement`}
          </h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div id="print-invoice-root" className="invoice-paper">
          <div className="row-between" style={{ alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: 12 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>
                {settings.businessName || 'My Wholesale Supply'}
              </div>
              {settings.ownerName && (
                <div style={{ fontSize: 13 }}>{settings.ownerName}</div>
              )}
              {settings.address && (
                <div className="muted" style={{ fontSize: 12 }}>
                  {settings.address}
                </div>
              )}
              {settings.phone && (
                <div className="muted" style={{ fontSize: 12 }}>
                  Ph: {settings.phone}
                </div>
              )}
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--primary)' }}>
                {mode === 'bill' ? bill.billNumber : 'SHOP STATEMENT'}
              </div>
              <div className="muted" style={{ fontSize: 13 }}>
                Date: {mode === 'bill' ? bill.date : new Date().toISOString().slice(0, 10)}
              </div>
              {mode === 'bill' && (
                <div style={{ marginTop: 6 }}>
                  <span className={`badge badge-${billStatus.status}`}>
                    {billStatus.status.toUpperCase()}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div style={{ marginTop: 12, padding: '10px 12px', background: '#f8fafc', borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>
              BILL TO SHOP
            </div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>
              {shop?.name || bill?.shopName}
            </div>
            {(shop?.ownerName || shop?.area || shop?.phone) && (
              <div className="muted" style={{ fontSize: 13 }}>
                {[shop.ownerName, shop.area, shop.phone].filter(Boolean).join(' • ')}
              </div>
            )}
          </div>

          {mode === 'bill' ? (
            <>
              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Item</th>
                    <th className="right">Qty</th>
                    <th className="right">Rate</th>
                    <th className="right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items.map((item, idx) => (
                    <tr key={`${item.name}-${idx}`}>
                      <td>{idx + 1}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.name}</div>
                      </td>
                      <td className="right num">
                        {item.qty} {item.unit}
                      </td>
                      <td className="right num">
                        {formatCurrency(item.rate, currency)}
                      </td>
                      <td className="right num" style={{ fontWeight: 700 }}>
                        {formatCurrency(item.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end', marginTop: 8 }}>
                {bill.discount > 0 && (
                  <>
                    <div style={{ fontSize: 14 }}>
                      Subtotal:{' '}
                      <strong className="num">
                        {formatCurrency(bill.subtotal, currency)}
                      </strong>
                    </div>
                    <div style={{ fontSize: 14, color: 'var(--success)' }}>
                      Discount:{' '}
                      <strong className="num">
                        -{formatCurrency(bill.discount, currency)}
                      </strong>
                    </div>
                  </>
                )}
                <div style={{ fontSize: 18, fontWeight: 800 }}>
                  Total Bill:{' '}
                  <span className="num">
                    {formatCurrency(bill.totalAmount, currency)}
                  </span>
                </div>
                <div style={{ fontSize: 14, color: 'var(--success)' }}>
                  Paid:{' '}
                  <strong className="num">
                    {formatCurrency(billStatus.paid, currency)}
                  </strong>
                </div>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: billStatus.pending > 0 ? 'var(--warning)' : 'var(--success)',
                  }}
                >
                  Pending Due:{' '}
                  <span className="num">
                    {formatCurrency(billStatus.pending, currency)}
                  </span>
                </div>
              </div>

              {bill.notes && (
                <div className="muted" style={{ marginTop: 12, fontSize: 13 }}>
                  Note: {bill.notes}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="stats-grid" style={{ marginTop: 14 }}>
                <div className="stat-card billed">
                  <div className="stat-label">Total Billed</div>
                  <div className="stat-value num" style={{ fontSize: 18 }}>
                    {formatCurrency(shopBalance?.totalBilled || 0, currency)}
                  </div>
                </div>
                <div className="stat-card paid">
                  <div className="stat-label">Total Paid</div>
                  <div className="stat-value num" style={{ fontSize: 18, color: 'var(--success)' }}>
                    {formatCurrency(shopBalance?.totalPaid || 0, currency)}
                  </div>
                </div>
                <div className="stat-card pending">
                  <div className="stat-label">Pending Due</div>
                  <div className="stat-value num" style={{ fontSize: 18, color: 'var(--warning)' }}>
                    {formatCurrency(shopBalance?.pending || 0, currency)}
                  </div>
                </div>
              </div>

              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>Bill #</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th className="right">Total</th>
                    <th className="right">Pending</th>
                  </tr>
                </thead>
                <tbody>
                  {shopBills.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 16 }}>
                        No bills recorded for this shop yet.
                      </td>
                    </tr>
                  ) : (
                    shopBills.map((b) => (
                      <tr key={b.id}>
                        <td style={{ fontWeight: 600 }}>{b.billNumber}</td>
                        <td>{b.date}</td>
                        <td className="muted" style={{ fontSize: 12 }}>
                          {b.items.map((i) => `${i.name} (${i.qty}${i.unit})`).join(', ')}
                        </td>
                        <td className="right num">
                          {formatCurrency(b.totalAmount, currency)}
                        </td>
                        <td
                          className="right num"
                          style={{
                            fontWeight: 700,
                            color: b.pendingAmount > 0 ? 'var(--warning)' : 'var(--success)',
                          }}
                        >
                          {formatCurrency(b.pendingAmount, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </>
          )}
        </div>

        <div className="row-wrap no-print" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <button className="btn btn-secondary" onClick={handlePrint}>
              <Printer size={16} /> Print / PDF
            </button>
            <button className="btn btn-secondary" onClick={handleCopy}>
              <Copy size={16} /> Copy Text
            </button>
            <button className="btn btn-success" onClick={handleWhatsApp}>
              <MessageCircle size={16} /> WhatsApp
            </button>
          </div>

          {onRecordPayment &&
            ((mode === 'bill' && billStatus.pending > 0) ||
              (mode === 'statement' && (shopBalance?.pending || 0) > 0)) && (
              <button
                className="btn btn-warning"
                onClick={() => {
                  onClose();
                  onRecordPayment();
                }}
              >
                <IndianRupee size={16} /> Record Payment
              </button>
            )}
        </div>
      </div>
    </div>
  );
}
