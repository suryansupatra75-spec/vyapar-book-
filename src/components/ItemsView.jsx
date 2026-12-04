import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X, Package } from 'lucide-react';
import { formatCurrency } from '../../shared/billing.js';

export function ItemsView({
  items,
  currency = '₹',
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
}) {
  const [search, setSearch] = useState('');
  const [modalItem, setModalItem] = useState(null);
  const [form, setForm] = useState({ name: '', rate: '', unit: 'pcs', category: '' });
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        (it.category || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  function openAdd() {
    setForm({ name: '', rate: '', unit: 'pcs', category: '' });
    setModalItem({});
  }

  function openEdit(item) {
    setForm({
      name: item.name,
      rate: String(item.rate),
      unit: item.unit || 'pcs',
      category: item.category || '',
    });
    setModalItem(item);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        rate: Number(form.rate),
        unit: form.unit.trim() || 'pcs',
        category: form.category.trim(),
      };
      if (modalItem?.id) {
        await onUpdateItem(modalItem.id, payload);
      } else {
        await onCreateItem(payload);
      }
      setModalItem(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="list-stack" style={{ gap: 12 }}>
      <div className="row-between">
        <h2 className="section-title">Items &amp; Rates ({items.length})</h2>
        <button className="btn btn-primary btn-sm" onClick={openAdd}>
          <Plus size={16} /> Add Item
        </button>
      </div>

      <div className="search-wrap">
        <Search size={16} />
        <input
          className="input"
          placeholder="Search items..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-box">
          <Package size={28} />
          <div>
            {items.length === 0
              ? 'No items stored yet.'
              : 'No items match your search.'}
          </div>
        </div>
      ) : (
        <div className="clean-list">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="clean-row"
              onClick={() => openEdit(item)}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{item.name}</div>
                {item.category && (
                  <div className="muted" style={{ fontSize: 12 }}>
                    {item.category}
                  </div>
                )}
              </div>
              <div className="row-wrap">
                <span className="num" style={{ fontWeight: 800, color: 'var(--primary)' }}>
                  {formatCurrency(item.rate, currency)} / {item.unit}
                </span>
                <button
                  className="icon-btn"
                  style={{ width: 32, height: 32, color: 'var(--danger)' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Delete "${item.name}"?`)) {
                      onDeleteItem(item.id);
                    }
                  }}
                  aria-label={`Delete ${item.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalItem && (
        <div className="modal-backdrop" onClick={() => setModalItem(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <h2 className="section-title">
                {modalItem.id ? 'Edit Item' : 'New Item'}
              </h2>
              <button className="icon-btn" onClick={() => setModalItem(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="form-grid">
              <div className="field">
                <label>Item Name *</label>
                <input
                  className="input"
                  required
                  autoFocus
                  placeholder="e.g. Basmati Rice 25kg"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="form-grid form-grid-2">
                <div className="field">
                  <label>Rate ({currency}) *</label>
                  <input
                    className="input num"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0"
                    value={form.rate}
                    onChange={(e) => setForm({ ...form, rate: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Unit</label>
                  <select
                    className="select"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  >
                    <option value="pcs">pcs</option>
                    <option value="kg">kg</option>
                    <option value="bag">bag</option>
                    <option value="box">box</option>
                    <option value="pkt">pkt</option>
                    <option value="ltr">ltr</option>
                    <option value="doz">doz</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Category (Optional)</label>
                <input
                  className="input"
                  placeholder="e.g. Grains, Oils"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Item'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
