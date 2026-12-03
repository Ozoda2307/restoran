import { useEffect, useState } from 'react';
import { api } from '../api';
import { Alert, Badge, PublicBar, money } from '../components/ui.jsx';

const STEPS = [['new', 'Qabul qilindi'], ['preparing', 'Tayyorlanmoqda'], ['ready', 'Tayyor'], ['served', 'Yetkazildi'], ['paid', 'To\'landi']];

// Mijoz uchun: buyurtma kodi orqali holatni tekshirish
export default function OrderStatus() {
  const [code, setCode] = useState('');
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState('');

  const check = async (c = code) => {
    setErr('');
    try { setOrder(await api(`/public/order/${encodeURIComponent(c.trim())}`)); }
    catch (e) { setOrder(null); setErr(e.message); }
  };

  useEffect(() => {
    if (!order || ['paid', 'cancelled'].includes(order.status)) return;
    const t = setInterval(() => check(order.code), 6000);
    return () => clearInterval(t);
  }, [order]);

  const idx = order ? STEPS.findIndex(([k]) => k === order.status) : -1;

  return (
    <div className="public">
      <PublicBar />
      <div className="status-box">
        <h1>Buyurtma holati</h1>
        <p className="muted">Ofitsiant bergan 5 belgili buyurtma kodini kiriting.</p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); check(); }}>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Masalan: K7M2P" maxLength={5} />
          <button className="btn">Tekshirish</button>
        </form>
        <Alert msg={err} />
        {order && (
          <div className="card">
            <div className="between">
              <h3>{order.table_number}-stol · {order.code}</h3>
              <Badge status={order.status} />
            </div>
            {order.status !== 'cancelled' && (
              <ol className="steps">
                {STEPS.map(([k, label], i) => <li key={k} className={i <= idx ? 'done' : ''}>{label}</li>)}
              </ol>
            )}
            <table className="tbl">
              <tbody>
                {order.items.map((i, n) => <tr key={n}><td>{i.name}</td><td>× {i.quantity}</td><td className="r">{money(i.price * i.quantity)}</td></tr>)}
                <tr><td colSpan="2"><strong>Jami</strong></td><td className="r"><strong>{money(order.total)}</strong></td></tr>
              </tbody>
            </table>
            <small className="muted">Oxirgi yangilanish: {order.updated_at}</small>
          </div>
        )}
      </div>
    </div>
  );
}
