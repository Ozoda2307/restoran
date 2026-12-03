import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLE_NAME, useAuth } from '../auth.jsx';

export const money = (n) => `${Number(n || 0).toLocaleString('ru-RU')} so'm`;

export const STATUS = {
  new: ['Yangi', 'st-new'],
  preparing: ['Tayyorlanmoqda', 'st-prep'],
  ready: ['Tayyor', 'st-ready'],
  served: ['Yetkazildi', 'st-served'],
  paid: ['To\'langan', 'st-paid'],
  cancelled: ['Bekor qilingan', 'st-cancel'],
};
export const METHOD = { cash: 'Naqd', card: 'Karta', transfer: 'O\'tkazma' };

export const Badge = ({ status }) => <span className={`badge ${STATUS[status][1]}`}>{STATUS[status][0]}</span>;

// Panel uchun umumiy ramka: yuqori qator + nom + chiqish
export function Shell({ title, tabs, tab, setTab, children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">Dasturxon <span>/ {title}</span></div>
        <div className="who">
          <div>
            <strong>{user.full_name}</strong>
            <small>{ROLE_NAME[user.role]}</small>
          </div>
          <button className="btn ghost" onClick={() => { logout(); nav('/login'); }}>Chiqish</button>
        </div>
      </header>
      {tabs && (
        <nav className="tabs">
          {tabs.map(([k, label]) => (
            <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{label}</button>
          ))}
        </nav>
      )}
      <main className="content">{children}</main>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Yopish">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Alert({ msg, ok }) {
  if (!msg) return null;
  return <div className={`alert ${ok ? 'ok' : 'err'}`}>{msg}</div>;
}

// Davriy yangilanish (oshxona, ofitsiant, kassir oynalari uchun)
export function usePolling(fn, ms = 5000) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    ref.current();
    const t = setInterval(() => ref.current(), ms);
    return () => clearInterval(t);
  }, [ms]);
}

export function useToast() {
  const [msg, setMsg] = useState(null);
  const show = (text, ok = false) => { setMsg({ text, ok }); setTimeout(() => setMsg(null), 3500); };
  const node = msg ? <div className={`toast ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</div> : null;
  return [show, node];
}

export const PublicBar = () => (
  <header className="pub-bar">
    <Link to="/" className="brand">Dasturxon</Link>
    <nav>
      <Link to="/">Menyu</Link>
      <Link to="/holat">Buyurtma holati</Link>
      <Link to="/login" className="btn small">Xodimlar kirishi</Link>
    </nav>
  </header>
);

export function printReceipt(r) {
  const o = r.order;
  const rows = o.items.map((i) => `<tr><td>${i.name} × ${i.quantity}</td><td style="text-align:right">${money(i.price * i.quantity)}</td></tr>`).join('');
  const w = window.open('', '_blank', 'width=380,height=620');
  w.document.write(`<html><head><title>${r.receipt_no}</title><style>
    body{font-family:monospace;padding:14px;width:300px;font-size:13px}
    h2{text-align:center;margin:0 0 4px} p{margin:2px 0;text-align:center}
    table{width:100%;border-collapse:collapse;margin:10px 0} td{padding:3px 0}
    hr{border:0;border-top:1px dashed #000}</style></head><body>
    <h2>DASTURXON</h2><p>Restoran</p><hr/>
    <p style="text-align:left">Chek: ${r.receipt_no}</p>
    <p style="text-align:left">Sana: ${r.paid_at}</p>
    <p style="text-align:left">Stol: ${o.table_number} | Ofitsiant: ${o.waiter_name}</p>
    <p style="text-align:left">Kassir: ${r.cashier_name}</p><hr/>
    <table>${rows}</table><hr/>
    <table><tr><td><b>JAMI</b></td><td style="text-align:right"><b>${money(r.amount)}</b></td></tr>
    <tr><td>To'lov turi</td><td style="text-align:right">${METHOD[r.method]}</td></tr>
    <tr><td>Qabul qilindi</td><td style="text-align:right">${money(r.received)}</td></tr>
    <tr><td>Qaytim</td><td style="text-align:right">${money(r.change_amount)}</td></tr></table><hr/>
    <p>Rahmat! Yana kutib qolamiz.</p>
    <script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}
