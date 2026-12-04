import { createLocalStore } from './lib/localStore.js';

const store = createLocalStore();

export const api = {
  getState: async () => store.getDashboardState(),
  updateSettings: async (body) => store.updateSettings(body),

  createItem: async (body) => store.createItem(body),
  updateItem: async (id, body) => store.updateItem(id, body),
  deleteItem: async (id) => store.deleteItem(id),

  createShop: async (body) => store.createShop(body),
  updateShop: async (id, body) => store.updateShop(id, body),
  deleteShop: async (id, force = false) => store.deleteShop(id, force),

  createBill: async (body) => store.createBill(body),
  deleteBill: async (id, force = false) => store.deleteBill(id, force),

  recordPayment: async (body) => store.recordPayment(body),
  deletePayment: async (id) => store.deletePayment(id),

  exportBackup: () => store.exportData(),
  importBackup: async (body) => store.importData(body),
  loadDemo: async () => store.loadDemoData(),
  clearAll: async () => store.clearAllData(),
};
