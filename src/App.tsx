import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { InvoiceWorkspaceProvider } from './context/InvoiceWorkspaceContext';
import { useInvoiceWorkspace } from './hooks/useInvoiceWorkspace';
import { AnalysisPage } from './pages/AnalysisPage';
import { HomePage } from './pages/HomePage';
import { PreviewPage } from './pages/PreviewPage';
import { ReviewPage } from './pages/ReviewPage';

function ScrollToTop(): null {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return null;
}

function RestoringWorkspace(): JSX.Element {
  return (
    <main className="page-frame flex min-h-[100svh] items-center justify-center">
      <div className="surface flex items-center gap-3 p-5 text-[0.78rem] font-extrabold text-ink">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-ink/20 border-t-ink" aria-hidden="true" />
        جاري تجهيز فاتورتي…
      </div>
    </main>
  );
}

function WorkspaceRoutes(): JSX.Element {
  const { isRestoring } = useInvoiceWorkspace();
  if (isRestoring) return <RestoringWorkspace />;

  return (
    <div className="app-shell">
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/preview" element={<PreviewPage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/analysis" element={<AnalysisPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App(): JSX.Element {
  return (
    <InvoiceWorkspaceProvider>
      <WorkspaceRoutes />
    </InvoiceWorkspaceProvider>
  );
}
