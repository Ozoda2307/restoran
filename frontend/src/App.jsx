import { Navigate, Route, Routes } from 'react-router-dom';
import { ROLE_HOME, useAuth } from './auth.jsx';
import PublicMenu from './pages/PublicMenu.jsx';
import OrderStatus from './pages/OrderStatus.jsx';
import Login from './pages/Login.jsx';
import Admin from './pages/Admin.jsx';
import Waiter from './pages/Waiter.jsx';
import Chef from './pages/Chef.jsx';
import Cashier from './pages/Cashier.jsx';

// Har bir panelga faqat o'z roli kira oladi
function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-msg">Yuklanmoqda…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicMenu />} />
      <Route path="/holat" element={<OrderStatus />} />
      <Route path="/login" element={<Login />} />
      <Route path="/admin" element={<Guard role="admin"><Admin /></Guard>} />
      <Route path="/waiter" element={<Guard role="waiter"><Waiter /></Guard>} />
      <Route path="/chef" element={<Guard role="chef"><Chef /></Guard>} />
      <Route path="/cashier" element={<Guard role="cashier"><Cashier /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
