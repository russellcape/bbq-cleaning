import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/source-sans-3';
import './index.css';
import { App } from './App.tsx';
import { LanguageProvider } from './i18n/language.tsx';

// Loaded only when needed, so customers never download the admin page.
const AdminApp = lazy(() => import('./admin/AdminApp.tsx'));
const isAdmin = /^\/admin\/?$/.test(location.pathname);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    {isAdmin ? (
      <Suspense>
        <AdminApp />
      </Suspense>
    ) : (
      <LanguageProvider>
        <App />
      </LanguageProvider>
    )}
  </StrictMode>,
);
