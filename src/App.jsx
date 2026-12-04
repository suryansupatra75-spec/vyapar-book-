import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  BarChart3,
  Store,
  Package,
  FileText,
  Settings,
  BookOpenCheck,
  WifiOff,
  Download,
} from 'lucide-react';
import { api } from './api.js';
import { Toast } from './components/Toast.jsx';
import { DashboardView } from './components/DashboardView.jsx';
import { AnalyticsView } from './components/AnalyticsView.jsx';
import { NewBillView } from './components/NewBillView.jsx';
import { ShopsView } from './components/ShopsView.jsx';
import { ItemsView } from './components/ItemsView.jsx';
import { BillsView } from './components/BillsView.jsx';
import { BillPreviewModal } from './components/BillPreviewModal.jsx';
import { PaymentModal } from './components/PaymentModal.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: LayoutDashboard },
  { id: 'new-bill', label: 'Bill', icon: PlusCircle },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'shops', label: 'Shops', icon: Store },
  { id: 'items', label: 'Items', icon: Package },
];

const SIDEBAR_ITEMS = [
  ...NAV_ITEMS,
  { id: 'bills', label: 'History', icon: FileText },
];

export default function App() {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState('home');
  const [selectedShopId, setSelectedShopId] = useState(null);
  const [newBillShopId, setNewBillShopId] = useState('');
  const [toast, setToast] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);

  const [billPreview, setBillPreview] = useState(null);
  const [paymentModal, setPaymentModal] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2600);
  }, []);

  const refresh = useCallback(async () => {
    const data = await api.getState();
    setState(data);
    return data;
  }, []);

  useEffect(() => {
    refresh().catch((err) => notify(err.message || 'Load error', 'error'));
  }, [refresh, notify]);

  useEffect(() => {
    function handleBeforeInstall(e) {
      e.preventDefault();
      setInstallPrompt(e);
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  async function handleInstallApp() {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
      notify('App installed!');
    }
  }

  async function runAction(fn, successMsg) {
    try {
      const res = await fn();
      await refresh();
      if (successMsg) notify(successMsg);
      return res;
    } catch (err) {
      notify(err.message || 'Operation failed', 'error');
      throw err;
    }
  }

  function handleNavigate(nextTab) {
    setTab(nextTab);
    if (nextTab !== 'shops') {
      setSelectedShopId(null);
    }
  }

  function handleOpenShop(shopId) {
    setSelectedShopId(shopId);
    setTab('shops');
  }

  function handleNewBillForShop(shopId) {
    setNewBillShopId(shopId);
    setTab('new-bill');
  }

  if (!state) return null;

  const currency = state.settings.currency || '₹';
  const shopsById = new Map(state.shops.map((s) => [s.id, s]));

  return (
    <div className="app-shell">
      <Toast toast={toast} />

      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="brand-wrap">
          <div className="brand-icon">
            <BookOpenCheck size={19} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="brand-title">{state.settings.businessName}</div>
            <div className="offline-dot" style={{ marginTop: 2 }}>
              <WifiOff size={10} /> Offline Ready
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`sidebar-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => handleNavigate(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {installPrompt && (
            <button className="btn btn-primary btn-sm" onClick={handleInstallApp}>
              <Download size={15} /> Install App
            </button>
          )}
          <button
            className="sidebar-btn"
            style={{ width: '100%' }}
            onClick={() => setShowSettings(true)}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="main-area">
        <header className="topbar">
          <div className="brand-wrap">
            <div className="brand-icon">
              <BookOpenCheck size={18} />
            </div>
            <div className="brand-title">{state.settings.businessName}</div>
          </div>

          <div className="row-wrap">
            {installPrompt && (
              <button className="btn btn-primary btn-sm" style={{ minHeight: 34 }} onClick={handleInstallApp}>
                <Download size={14} /> Install
              </button>
            )}
            <span className="offline-dot">
              <WifiOff size={10} /> Offline
            </span>
            <button
              className="icon-btn"
              onClick={() => handleNavigate('bills')}
              aria-label="Bills History"
              title="Bills & Payments History"
            >
              <FileText size={17} />
            </button>
            <button
              className="icon-btn"
              onClick={() => setShowSettings(true)}
              aria-label="Settings"
            >
              <Settings size={17} />
            </button>
          </div>
        </header>

        <main className="page-content">
          {tab === 'home' && (
            <DashboardView
              state={state}
              onNavigate={handleNavigate}
              onOpenShop={handleOpenShop}
              onOpenBill={(bill) =>
                setBillPreview({
                  mode: 'bill',
                  bill,
                  shop: shopsById.get(bill.shopId) || null,
                })
              }
              onOpenPaymentForShop={(shop) =>
                setPaymentModal({
                  shop,
                  bill: null,
                  suggestedAmount: shop.pending > 0 ? shop.pending : 0,
                })
              }
              onLoadDemo={() => runAction(() => api.loadDemo(), 'Sample data loaded!')}
            />
          )}

          {tab === 'analytics' && (
            <AnalyticsView
              state={state}
              onOpenShop={handleOpenShop}
              onNavigate={handleNavigate}
            />
          )}

          {tab === 'new-bill' && (
            <NewBillView
              shops={state.shops}
              items={state.items}
              currency={currency}
              preselectedShopId={newBillShopId}
              onCreateShop={(body) =>
                runAction(() => api.createShop(body), 'Shop added!')
              }
              onCreateItem={(body) =>
                runAction(() => api.createItem(body), 'Item saved!')
              }
              onCreateBill={(body) =>
                runAction(() => api.createBill(body), 'Bill generated!')
              }
              onBillCreated={async (bill, initialPaid) => {
                const fresh = await refresh();
                const updatedBill =
                  fresh.bills.find((b) => b.id === bill.id) || {
                    ...bill,
                    paidAmount: initialPaid,
                  };
                const shop = fresh.shops.find((s) => s.id === bill.shopId) || null;
                setBillPreview({ mode: 'bill', bill: updatedBill, shop });
              }}
            />
          )}

          {tab === 'shops' && (
            <ShopsView
              shops={state.shops}
              bills={state.bills}
              payments={state.payments}
              currency={currency}
              selectedShopId={selectedShopId}
              onSelectShop={setSelectedShopId}
              onCreateShop={(body) =>
                runAction(() => api.createShop(body), 'Shop added!')
              }
              onUpdateShop={(id, body) =>
                runAction(() => api.updateShop(id, body), 'Shop updated!')
              }
              onDeleteShop={(id, force) =>
                runAction(() => api.deleteShop(id, force), 'Shop deleted!')
              }
              onNewBillForShop={handleNewBillForShop}
              onOpenBill={(bill) =>
                setBillPreview({
                  mode: 'bill',
                  bill,
                  shop: shopsById.get(bill.shopId) || null,
                })
              }
              onOpenStatement={(shop, shopBills) =>
                setBillPreview({
                  mode: 'statement',
                  shop,
                  shopBills,
                  shopBalance: shop,
                })
              }
              onOpenPaymentForShop={(shop) =>
                setPaymentModal({
                  shop,
                  bill: null,
                  suggestedAmount: shop.pending > 0 ? shop.pending : 0,
                })
              }
              onOpenPaymentForBill={(shop, bill) =>
                setPaymentModal({
                  shop,
                  bill,
                  suggestedAmount: bill.pendingAmount,
                })
              }
              onDeletePayment={(id) =>
                runAction(() => api.deletePayment(id), 'Payment deleted!')
              }
            />
          )}

          {tab === 'items' && (
            <ItemsView
              items={state.items}
              currency={currency}
              onCreateItem={(body) =>
                runAction(() => api.createItem(body), 'Item added!')
              }
              onUpdateItem={(id, body) =>
                runAction(() => api.updateItem(id, body), 'Item updated!')
              }
              onDeleteItem={(id) =>
                runAction(() => api.deleteItem(id), 'Item deleted!')
              }
            />
          )}

          {tab === 'bills' && (
            <BillsView
              bills={state.bills}
              payments={state.payments}
              shops={state.shops}
              currency={currency}
              onOpenBill={(bill) =>
                setBillPreview({
                  mode: 'bill',
                  bill,
                  shop: shopsById.get(bill.shopId) || null,
                })
              }
              onOpenPaymentForBill={(shop, bill) =>
                setPaymentModal({
                  shop,
                  bill,
                  suggestedAmount: bill.pendingAmount,
                })
              }
              onDeleteBill={(id, force) =>
                runAction(() => api.deleteBill(id, force), 'Bill deleted!')
              }
              onDeletePayment={(id) =>
                runAction(() => api.deletePayment(id), 'Payment deleted!')
              }
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-btn ${tab === item.id ? 'active' : ''}`}
              onClick={() => handleNavigate(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {billPreview && (
        <BillPreviewModal
          mode={billPreview.mode}
          bill={billPreview.bill}
          shop={billPreview.shop}
          shopBills={billPreview.shopBills}
          shopBalance={billPreview.shopBalance}
          settings={state.settings}
          onClose={() => setBillPreview(null)}
          onCopy={(msg) => notify(msg)}
          onRecordPayment={() => {
            if (billPreview.mode === 'bill' && billPreview.shop) {
              setPaymentModal({
                shop: billPreview.shop,
                bill: billPreview.bill,
                suggestedAmount: billPreview.bill.pendingAmount,
              });
            } else if (billPreview.mode === 'statement' && billPreview.shop) {
              setPaymentModal({
                shop: billPreview.shop,
                bill: null,
                suggestedAmount: billPreview.shop.pending,
              });
            }
          }}
        />
      )}

      {paymentModal && (
        <PaymentModal
          shop={paymentModal.shop}
          bill={paymentModal.bill}
          suggestedAmount={paymentModal.suggestedAmount}
          currency={currency}
          onClose={() => setPaymentModal(null)}
          onSave={(body) =>
            runAction(() => api.recordPayment(body), 'Payment saved!')
          }
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={state.settings}
          hasData={
            state.shops.length > 0 ||
            state.items.length > 0 ||
            state.bills.length > 0
          }
          canInstall={Boolean(installPrompt)}
          onInstallApp={handleInstallApp}
          onClose={() => setShowSettings(false)}
          onSave={(body) =>
            runAction(() => api.updateSettings(body), 'Settings saved!')
          }
          onExport={() => api.exportBackup()}
          onImport={(data) =>
            runAction(() => api.importBackup(data), 'Backup restored!')
          }
          onLoadDemo={() =>
            runAction(() => api.loadDemo(), 'Sample data loaded!')
          }
          onClearAll={() =>
            runAction(() => api.clearAll(), 'All data cleared!')
          }
        />
      )}
    </div>
  );
}
