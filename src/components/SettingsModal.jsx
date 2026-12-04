import React, { useState } from 'react';
import { X, Save, Download, Upload, Copy, Sparkles, Smartphone, Trash2 } from 'lucide-react';

export function SettingsModal({
  settings,
  hasData,
  canInstall,
  onInstallApp,
  onClose,
  onSave,
  onExport,
  onImport,
  onLoadDemo,
  onClearAll,
}) {
  const [form, setForm] = useState({
    businessName: settings.businessName || '',
    ownerName: settings.ownerName || '',
    phone: settings.phone || '',
    address: settings.address || '',
    currency: settings.currency || '₹',
    billPrefix: settings.billPrefix || 'BILL-',
    nextBillNumber: settings.nextBillNumber || 1001,
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  function handleDownloadBackup() {
    const data = onExport();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyaparbook-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCopyBackup() {
    const data = onExport();
    const text = JSON.stringify(data, null, 2);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => alert('Backup JSON copied to clipboard!'),
        () => alert('Could not copy backup automatically.')
      );
    }
  }

  function handleFileImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        await onImport(parsed);
        onClose();
      } catch (err) {
        alert(err.message || 'Invalid backup JSON file');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2 className="section-title">Settings</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* App & Offline Section */}
        <div className="card" style={{ background: 'var(--primary-soft)', borderColor: 'var(--primary-border)' }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Offline App Mode</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
            All shops, items, bills &amp; payments are saved directly on this device and work without internet.
          </div>
          {canInstall ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ marginTop: 10 }}
              onClick={onInstallApp}
            >
              <Smartphone size={15} /> Install App on Device
            </button>
          ) : (
            <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
              Tip: In your phone browser menu, tap <strong>Add to Home Screen</strong> / <strong>Install App</strong> to use it like a standalone app.
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label>Business Name (on Bills)</label>
            <input
              className="input"
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              required
            />
          </div>

          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Owner Name</label>
              <input
                className="input"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div className="field">
              <label>Phone</label>
              <input
                className="input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="field">
              <label>Currency</label>
              <select
                className="select"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                <option value="₹">₹ (INR)</option>
                <option value="$">$ (USD)</option>
                <option value="€">€ (EUR)</option>
                <option value="£">£ (GBP)</option>
              </select>
            </div>
            <div className="field">
              <label>Bill Prefix &amp; Next #</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input"
                  style={{ width: '48%' }}
                  value={form.billPrefix}
                  onChange={(e) => setForm({ ...form, billPrefix: e.target.value })}
                />
                <input
                  className="input num"
                  type="number"
                  min="1"
                  value={form.nextBillNumber}
                  onChange={(e) =>
                    setForm({ ...form, nextBillNumber: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </form>

        <div className="row-wrap" style={{ paddingTop: 4 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleDownloadBackup}
          >
            <Download size={15} /> Backup JSON
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopyBackup}
          >
            <Copy size={15} /> Copy Backup
          </button>

          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> Restore JSON
            <input
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />
          </label>

          {!hasData ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await onLoadDemo();
                onClose();
              }}
            >
              <Sparkles size={15} /> Sample Data
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={async () => {
                if (confirm('Clear all shops, items, bills, and payments on this device?')) {
                  await onClearAll();
                  onClose();
                }
              }}
            >
              <Trash2 size={15} /> Clear Data
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
