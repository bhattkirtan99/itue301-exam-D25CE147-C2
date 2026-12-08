import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookParcelPage from './pages/BookParcelPage';
import MyParcelsPage from './pages/MyParcelsPage';
import './style.css';

const AgentPanel = lazy(() => import('./pages/AgentPanel'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NavBar />
        <main className="container content">
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route element={<ProtectedRoute role="customer" />}>
              <Route path="/book" element={<BookParcelPage />} />
              <Route path="/my-parcels" element={<MyParcelsPage />} />
            </Route>
            <Route element={<ProtectedRoute role="agent" />}>
              <Route path="/agent" element={<Suspense fallback={<p role="status">Loading agent tools…</p>}><AgentPanel /></Suspense>} />
            </Route>
            <Route path="/admin" element={<ProtectedRoute role="admin" />}>
              <Route index element={<Suspense fallback={<p role="status">Loading overview…</p>}><AgentPanel /></Suspense>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
