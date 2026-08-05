import type { InvoiceRecord } from '../types/invoice';

const DATABASE_NAME = 'fatoraty-local';
const DATABASE_VERSION = 1;
const INVOICE_STORE = 'invoices';
const WORKSPACE_STORE = 'workspace';
const DRAFT_KEY = 'current-invoice';
const FALLBACK_KEY = 'fatoraty-invoices-v1';
const FALLBACK_DRAFT_KEY = 'fatoraty-draft-v1';

interface DraftEntry {
  id: string;
  invoice: InvoiceRecord;
}

function canUseIndexedDb(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(INVOICE_STORE)) {
        database.createObjectStore(INVOICE_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(WORKSPACE_STORE)) {
        database.createObjectStore(WORKSPACE_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function withStore<T>(
  storeName: typeof INVOICE_STORE | typeof WORKSPACE_STORE,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(storeName, mode);
        const request = action(transaction.objectStore(storeName));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => database.close();
        transaction.onerror = () => {
          database.close();
          reject(transaction.error);
        };
      })
  );
}

function getFallbackInvoices(): InvoiceRecord[] {
  try {
    const value = window.localStorage.getItem(FALLBACK_KEY);
    return value ? (JSON.parse(value) as InvoiceRecord[]) : [];
  } catch {
    return [];
  }
}

function saveFallbackInvoices(invoices: InvoiceRecord[]): void {
  try {
    // Image data can exceed localStorage limits; IndexedDB is the normal path.
    const compact = invoices.map(({ sourceImage: _image, ...invoice }) => invoice);
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(compact));
  } catch {
    // Keeping the app usable is more important than surfacing a storage implementation error.
  }
}

export async function getSavedInvoices(): Promise<InvoiceRecord[]> {
  if (canUseIndexedDb()) {
    try {
      const records = await withStore<InvoiceRecord[]>(INVOICE_STORE, 'readonly', (store) => store.getAll());
      return records.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch {
      // Fall through to the lightweight browser fallback.
    }
  }
  return getFallbackInvoices().sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function saveInvoiceRecord(invoice: InvoiceRecord): Promise<void> {
  if (canUseIndexedDb()) {
    try {
      await withStore<IDBValidKey>(INVOICE_STORE, 'readwrite', (store) => store.put(invoice));
      return;
    } catch {
      // Fall back below.
    }
  }
  const invoices = getFallbackInvoices();
  const index = invoices.findIndex((stored) => stored.id === invoice.id);
  if (index >= 0) invoices[index] = invoice;
  else invoices.unshift(invoice);
  saveFallbackInvoices(invoices);
}

export async function removeInvoiceRecord(id: string): Promise<void> {
  if (canUseIndexedDb()) {
    try {
      await withStore<undefined>(INVOICE_STORE, 'readwrite', (store) => store.delete(id));
      return;
    } catch {
      // Fall back below.
    }
  }
  saveFallbackInvoices(getFallbackInvoices().filter((invoice) => invoice.id !== id));
}

export async function loadDraftInvoice(): Promise<InvoiceRecord | null> {
  if (canUseIndexedDb()) {
    try {
      const record = await withStore<DraftEntry | undefined>(WORKSPACE_STORE, 'readonly', (store) => store.get(DRAFT_KEY));
      return record?.invoice ?? null;
    } catch {
      // Fall through to the fallback store.
    }
  }

  try {
    const value = window.localStorage.getItem(FALLBACK_DRAFT_KEY);
    const record = value ? (JSON.parse(value) as DraftEntry) : null;
    return record?.invoice ?? null;
  } catch {
    return null;
  }
}

export async function saveDraftInvoice(invoice: InvoiceRecord): Promise<void> {
  const draft: DraftEntry = { id: DRAFT_KEY, invoice };
  if (canUseIndexedDb()) {
    try {
      await withStore<IDBValidKey>(WORKSPACE_STORE, 'readwrite', (store) => store.put(draft));
      return;
    } catch {
      // Fall through to a compact fallback below.
    }
  }

  try {
    const { sourceImage: _image, ...compact } = invoice;
    window.localStorage.setItem(FALLBACK_DRAFT_KEY, JSON.stringify({ id: DRAFT_KEY, invoice: compact }));
  } catch {
    // No-op: the active React state still remains available for the current session.
  }
}

export async function clearDraftInvoice(): Promise<void> {
  if (canUseIndexedDb()) {
    try {
      await withStore<undefined>(WORKSPACE_STORE, 'readwrite', (store) => store.delete(DRAFT_KEY));
      return;
    } catch {
      // Fall through.
    }
  }
  try {
    window.localStorage.removeItem(FALLBACK_DRAFT_KEY);
  } catch {
    // No-op.
  }
}
