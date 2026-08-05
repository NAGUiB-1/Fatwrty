import { useContext } from 'react';
import { InvoiceWorkspaceContext, type InvoiceWorkspaceValue } from '../context/InvoiceWorkspaceContext';

export function useInvoiceWorkspace(): InvoiceWorkspaceValue {
  const context = useContext(InvoiceWorkspaceContext);
  if (!context) throw new Error('useInvoiceWorkspace must be used inside InvoiceWorkspaceProvider.');
  return context;
}
