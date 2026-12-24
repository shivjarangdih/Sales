import { Routes, Route, Navigate } from 'react-router-dom';
import StorefrontPage from './pages/StorefrontPage';
import AdminPage from './pages/AdminPage';
import DesignerPage from './pages/DesignerPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StorefrontPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/vendor" element={<AdminPage defaultMode="vendor" />} />
      <Route path="/designer" element={<DesignerPage />} />
      <Route path="/admin.html" element={<Navigate to="/admin" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
