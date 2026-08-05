import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { analyzeInvoiceImage } from '../services/ocrService';
import {
  clearDraftInvoice,
  loadDraftInvoice,
  removeInvoiceRecord,
  saveDraftInvoice,
  saveInvoiceRecord
} from '../services/invoiceStorage';
import type { InvoiceRecord, OcrProgress } from '../types/invoice';
import { dataUrlToFile, fileToDataUrl } from '../utils/file';
import { createId } from '../utils/id';

interface OcrState {
  isProcessing: boolean;
  progress: OcrProgress | null;
  error: string | null;
}

export interface InvoiceWorkspaceValue {
  currentInvoice: InvoiceRecord | null;
  isRestoring: boolean;
  ocrState: OcrState;
  beginInvoice: (file: File) => Promise<InvoiceRecord>;
  updateInvoice: (update: Partial<InvoiceRecord> | ((invoice: InvoiceRecord) => InvoiceRecord)) => void;
  analyzeCurrentInvoice: () => Promise<InvoiceRecord | null>;
  saveCurrentInvoice: () => Promise<InvoiceRecord | null>;
  loadInvoice: (invoice: InvoiceRecord) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  discardCurrentInvoice: () => Promise<void>;
  clearOcrError: () => void;
}

export const InvoiceWorkspaceContext = createContext<InvoiceWorkspaceValue | null>(null);

export function InvoiceWorkspaceProvider({ children }: { children: ReactNode }): JSX.Element {
  const [currentInvoice, setCurrentInvoice] = useState<InvoiceRecord | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [ocrState, setOcrState] = useState<OcrState>({ isProcessing: false, progress: null, error: null });
  const currentRef = useRef<InvoiceRecord | null>(null);

  useEffect(() => {
    currentRef.current = currentInvoice;
  }, [currentInvoice]);

  useEffect(() => {
    let mounted = true;
    loadDraftInvoice()
      .then((draft) => {
        if (mounted && draft) setCurrentInvoice(draft);
      })
      .finally(() => {
        if (mounted) setIsRestoring(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const persistDraft = useCallback((invoice: InvoiceRecord) => {
    void saveDraftInvoice(invoice);
  }, []);

  const beginInvoice = useCallback(async (file: File) => {
    const sourceImage = await fileToDataUrl(file);
    const now = new Date().toISOString();
    const invoice: InvoiceRecord = {
      id: createId('invoice'),
      status: 'preview',
      createdAt: now,
      updatedAt: now,
      sourceImage,
      sourceFileName: file.name,
      items: []
    };
    currentRef.current = invoice;
    setCurrentInvoice(invoice);
    persistDraft(invoice);
    setOcrState({ isProcessing: false, progress: null, error: null });
    return invoice;
  }, [persistDraft]);

  const updateInvoice = useCallback((update: Partial<InvoiceRecord> | ((invoice: InvoiceRecord) => InvoiceRecord)) => {
    const previous = currentRef.current;
    if (!previous) return;
    const next = typeof update === 'function'
      ? update(previous)
      : { ...previous, ...update };
    const dated = { ...next, updatedAt: new Date().toISOString() };
    currentRef.current = dated;
    setCurrentInvoice(dated);
    persistDraft(dated);
  }, [persistDraft]);

  const analyzeCurrentInvoice = useCallback(async (): Promise<InvoiceRecord | null> => {
    const source = currentRef.current;
    if (!source?.sourceImage) {
      setOcrState({ isProcessing: false, progress: null, error: 'أضف صورة فاتورة أولًا.' });
      return null;
    }

    setOcrState({ isProcessing: true, progress: { stage: 'reading', progress: 0 }, error: null });
    try {
      const image = await dataUrlToFile(source.sourceImage, source.sourceFileName);
      const result = await analyzeInvoiceImage(image, (progress) => {
        setOcrState((state) => ({ ...state, progress }));
      });
      const next: InvoiceRecord = {
        ...source,
        status: 'review',
        updatedAt: new Date().toISOString(),
        invoiceNumber: result.invoiceNumber,
        invoiceDate: result.invoiceDate,
        supplier: result.supplier,
        items: result.items,
        totals: result.totals,
        extractedText: result.extractedText,
        ocrConfidence: result.confidence,
        ocrProvider: result.provider,
        ocrWarnings: result.warnings
      };
      currentRef.current = next;
      setCurrentInvoice(next);
      persistDraft(next);
      setOcrState({ isProcessing: false, progress: { stage: 'preparing', progress: 1 }, error: null });
      return next;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحليل صورة الفاتورة.';
      setOcrState({ isProcessing: false, progress: null, error: message });
      return null;
    }
  }, [persistDraft]);

  const saveCurrentInvoice = useCallback(async (): Promise<InvoiceRecord | null> => {
    const source = currentRef.current;
    if (!source) return null;
    const invoice = { ...source, updatedAt: new Date().toISOString() };
    currentRef.current = invoice;
    setCurrentInvoice(invoice);
    await saveInvoiceRecord(invoice);
    persistDraft(invoice);
    return invoice;
  }, [persistDraft]);

  const loadInvoice = useCallback(async (invoice: InvoiceRecord) => {
    currentRef.current = invoice;
    setCurrentInvoice(invoice);
    await saveDraftInvoice(invoice);
    setOcrState({ isProcessing: false, progress: null, error: null });
  }, []);

  const deleteInvoice = useCallback(async (id: string) => {
    await removeInvoiceRecord(id);
    if (currentRef.current?.id === id) {
      currentRef.current = null;
      setCurrentInvoice(null);
      await clearDraftInvoice();
    }
  }, []);

  const discardCurrentInvoice = useCallback(async () => {
    currentRef.current = null;
    setCurrentInvoice(null);
    setOcrState({ isProcessing: false, progress: null, error: null });
    await clearDraftInvoice();
  }, []);

  const clearOcrError = useCallback(() => {
    setOcrState((state) => ({ ...state, error: null }));
  }, []);

  const value = useMemo<InvoiceWorkspaceValue>(() => ({
    currentInvoice,
    isRestoring,
    ocrState,
    beginInvoice,
    updateInvoice,
    analyzeCurrentInvoice,
    saveCurrentInvoice,
    loadInvoice,
    deleteInvoice,
    discardCurrentInvoice,
    clearOcrError
  }), [
    currentInvoice,
    isRestoring,
    ocrState,
    beginInvoice,
    updateInvoice,
    analyzeCurrentInvoice,
    saveCurrentInvoice,
    loadInvoice,
    deleteInvoice,
    discardCurrentInvoice,
    clearOcrError
  ]);

  return <InvoiceWorkspaceContext.Provider value={value}>{children}</InvoiceWorkspaceContext.Provider>;
}
