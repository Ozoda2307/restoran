import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ROLE_HOME, useAuth } from '../auth.jsx';
import { Alert } from '../components/ui.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try { const u = await login(f.username, f.password); nav(ROLE_HOME[u.role]); }
    catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="login-page">
      <div className="login-side">
        <h1>Dasturxon</h1>
        <p>Restoran buyurtmalarini boshqarish axborot tizimi</p>
        <ul>
          <li>Ofitsiant — stol va buyurtmalar</li>
          <li>Oshpaz — oshxona navbati</li>
          <li>Kassir — to'lov, chek, hisobot</li>
          <li>Administrator — foydalanuvchilar va menyu</li>
        </ul>
      </div>
      <form className="login-form" onSubmit={submit}>
        <h2>Tizimga kirish</h2>
        <label>Login<input autoFocus value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></label>
        <label>Parol<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        <Alert msg={err} />
        <button className="btn block" disabled={busy}>{busy ? 'Kirilmoqda…' : 'Kirish'}</button>
        <Link to="/" className="muted center">← Mijoz menyusiga qaytish</Link>
      </form>
    </div>
  );
}
