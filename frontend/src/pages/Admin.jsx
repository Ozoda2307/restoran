import { useEffect, useState } from 'react';
import { api } from '../api';
import { Alert, Badge, Modal, Shell, money, useToast } from '../components/ui.jsx';
import { ROLE_NAME } from '../auth.jsx';
import { ReportsTable } from './Cashier.jsx';

export default function Admin() {
  const [tab, setTab] = useState('stats');
  return (
    <Shell title="Administrator paneli" tab={tab} setTab={setTab}
      tabs={[['stats', 'Statistika'], ['users', 'Foydalanuvchilar'], ['menu', 'Menyu'], ['tables', 'Stollar'], ['reports', 'Kassir hisobotlari'], ['orders', 'Buyurtmalar'], ['logs', 'Jurnal']]}>
      {tab === 'stats' && <Stats />}
      {tab === 'users' && <Users />}
      {tab === 'menu' && <MenuAdmin />}
      {tab === 'tables' && <TablesAdmin />}
      {tab === 'reports' && <AllReports />}
      {tab === 'orders' && <AllOrders />}
      {tab === 'logs' && <Logs />}
    </Shell>
  );
}

function useLoad(path) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const reload = () => api(path).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { reload(); }, [path]);
  return [data, reload, err];
}

function Stats() {
  const [range, setRange] = useState({ from: '', to: '' });
  const qs = `?from=${range.from}&to=${range.to}`;
  const [s, , err] = useLoad(`/admin/stats${qs}`);
  if (err) return <Alert msg={err} />;
  if (!s) return <p className="muted">Yuklanmoqda…</p>;
  const max = Math.max(1, ...s.byDay.map((d) => d.revenue));
  return (
    <>
      <div className="card form-row">
        <label>Dan<input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
        <label>Gacha<input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
      </div>
      <div className="kpis">
        <div><small>Tushum</small><b>{money(s.summary.revenue)}</b></div>
        <div><small>Jami buyurtmalar</small><b>{s.summary.orders_count}</b></div>
        <div><small>To'langan</small><b>{s.summary.paid_count || 0}</b></div>
        <div><small>Bekor qilingan</small><b>{s.summary.cancelled_count || 0}</b></div>
      </div>
      <div className="grid2">
        <div className="card"><h3>Kunlik tushum</h3>
          {s.byDay.map((d) => (
            <div className="bar-row" key={d.day}><span>{d.day}</span><div className="bar"><i style={{ width: `${(d.revenue / max) * 100}%` }} /></div><b>{money(d.revenue)}</b></div>
          ))}
          {!s.byDay.length && <p className="muted">Ma'lumot yo'q</p>}
        </div>
        <div className="card"><h3>Eng ko'p sotilgan taomlar</h3>
          <table className="tbl"><tbody>{s.topItems.map((i) => <tr key={i.name}><td>{i.name}</td><td>{i.qty} ta</td><td className="r">{money(i.revenue)}</td></tr>)}</tbody></table>
        </div>
        <div className="card"><h3>Ofitsiantlar bo'yicha</h3>
          <table className="tbl"><tbody>{s.byWaiter.map((w) => <tr key={w.full_name}><td>{w.full_name}</td><td>{w.orders} ta</td><td className="r">{money(w.revenue)}</td></tr>)}</tbody></table>
        </div>
        <div className="card"><h3>To'lov turlari</h3>
          <table className="tbl"><tbody>{s.byMethod.map((m) => <tr key={m.method}><td>{{ cash: 'Naqd', card: 'Karta', transfer: 'O\'tkazma' }[m.method]}</td><td>{m.cnt} ta</td><td className="r">{money(m.amount)}</td></tr>)}</tbody></table>
        </div>
      </div>
    </>
  );
}

function Users() {
  const [users, reload, err] = useLoad('/admin/users');
  const [form, setForm] = useState(null);
  const [pw, setPw] = useState(null);
  const [toast, toastNode] = useToast();

  const call = async (fn, ok) => { try { const r = await fn(); toast(r?.note || ok, true); reload(); return true; } catch (e) { toast(e.message); return false; } };

  return (
    <>
      {toastNode}
      <div className="between"><h2>Foydalanuvchilar</h2><button className="btn" onClick={() => setForm({ role: 'waiter' })}>+ Foydalanuvchi qo'shish</button></div>
      <Alert msg={err} />
      <div className="scroll-x">
        <table className="tbl">
          <thead><tr><th>F.I.Sh.</th><th>Login</th><th>Rol</th><th>Telefon</th><th>Holat</th><th></th></tr></thead>
          <tbody>{(users || []).map((u) => (
            <tr key={u.id}><td>{u.full_name}</td><td>{u.username}</td><td>{ROLE_NAME[u.role]}</td><td>{u.phone}</td>
              <td>{u.is_active ? 'Faol' : 'Bloklangan'}</td>
              <td className="btn-row">
                <button className="btn small ghost" onClick={() => setForm(u)}>Tahrirlash</button>
                <button className="btn small ghost" onClick={() => setPw(u)}>Parol</button>
                <button className="btn small danger" onClick={() => confirm(`${u.username} o'chirilsinmi?`) && call(() => api(`/admin/users/${u.id}`, { method: 'DELETE' }), 'O\'chirildi')}>O'chirish</button>
              </td></tr>
          ))}</tbody>
        </table>
      </div>

      {form && <UserForm init={form} onClose={() => setForm(null)} onSave={async (f) => {
        const ok = await call(() => (f.id ? api(`/admin/users/${f.id}`, { method: 'PUT', body: f }) : api('/admin/users', { method: 'POST', body: f })), 'Saqlandi');
        if (ok) setForm(null);
      }} />}
      {pw && <PwForm user={pw} onClose={() => setPw(null)} onSave={async (p) => {
        const ok = await call(() => api(`/admin/users/${pw.id}/reset-password`, { method: 'POST', body: { password: p } }), 'Yangi parol berildi');
        if (ok) setPw(null);
      }} />}
    </>
  );
}

function UserForm({ init, onClose, onSave }) {
  const [f, setF] = useState({ full_name: '', username: '', password: '', phone: '', is_active: 1, ...init });
  const edit = !!init.id;
  return (
    <Modal title={edit ? 'Foydalanuvchini tahrirlash' : 'Yangi foydalanuvchi'} onClose={onClose}>
      <label>F.I.Sh.<input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
      <label>Login<input value={f.username} disabled={edit} onChange={(e) => setF({ ...f, username: e.target.value })} /></label>
      {!edit && <label>Parol (kamida 6 belgi)<input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>}
      <label>Rol<select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
        {Object.entries(ROLE_NAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>Telefon<input value={f.phone || ''} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      {edit && <label className="check"><input type="checkbox" checked={!!f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked ? 1 : 0 })} /> Faol (kira oladi)</label>}
      <button className="btn block" onClick={() => onSave(f)}>Saqlash</button>
    </Modal>
  );
}

function PwForm({ user, onClose, onSave }) {
  const [p, setP] = useState('');
  return (
    <Modal title={`${user.username} uchun yangi parol`} onClose={onClose}>
      <label>Yangi parol<input value={p} onChange={(e) => setP(e.target.value)} placeholder="Kamida 6 belgi" /></label>
      <button className="btn block" onClick={() => onSave(p)}>Parolni o'rnatish</button>
    </Modal>
  );
}

function MenuAdmin() {
  const [data, reload, err] = useLoad('/admin/menu');
  const [item, setItem] = useState(null);
  const [cat, setCat] = useState('');
  const [toast, toastNode] = useToast();
  const call = async (fn, ok) => { try { const r = await fn(); toast(r?.note || ok, true); reload(); return true; } catch (e) { toast(e.message); return false; } };
  if (!data) return <Alert msg={err} />;

  return (
    <>
      {toastNode}
      <div className="between">
        <h2>Menyu</h2>
        <div className="btn-row">
          <input placeholder="Yangi kategoriya" value={cat} onChange={(e) => setCat(e.target.value)} />
          <button className="btn ghost" onClick={async () => { if (cat && await call(() => api('/admin/categories', { method: 'POST', body: { name: cat } }), 'Kategoriya qo\'shildi')) setCat(''); }}>Qo'shish</button>
          <button className="btn" onClick={() => setItem({ category_id: data.categories[0]?.id })}>+ Taom</button>
        </div>
      </div>
      {data.categories.map((c) => (
        <section key={c.id} className="card">
          <div className="between"><h3>{c.name}</h3>
            <button className="btn small danger" onClick={() => confirm('Kategoriya o\'chirilsinmi?') && call(() => api(`/admin/categories/${c.id}`, { method: 'DELETE' }), 'O\'chirildi')}>Kategoriyani o'chirish</button></div>
          <table className="tbl">
            <tbody>{data.items.filter((i) => i.category_id === c.id).map((i) => (
              <tr key={i.id} className={i.is_available ? '' : 'dim'}>
                <td>{i.name}</td><td>{money(i.price)}</td><td>{i.prep_minutes} daq.</td>
                <td className="btn-row">
                  <button className="btn small ghost" onClick={() => call(() => api(`/admin/menu-items/${i.id}`, { method: 'PUT', body: { is_available: !i.is_available } }), 'Yangilandi')}>{i.is_available ? 'Yashirish' : 'Ko\'rsatish'}</button>
                  <button className="btn small ghost" onClick={() => setItem(i)}>Tahrirlash</button>
                  <button className="btn small danger" onClick={() => confirm('Taom o\'chirilsinmi?') && call(() => api(`/admin/menu-items/${i.id}`, { method: 'DELETE' }), 'O\'chirildi')}>O'chirish</button>
                </td></tr>
            ))}</tbody>
          </table>
        </section>
      ))}
      {item && <ItemForm init={item} cats={data.categories} onClose={() => setItem(null)} onSave={async (f) => {
        const ok = await call(() => (f.id ? api(`/admin/menu-items/${f.id}`, { method: 'PUT', body: f }) : api('/admin/menu-items', { method: 'POST', body: f })), 'Saqlandi');
        if (ok) setItem(null);
      }} />}
    </>
  );
}

function ItemForm({ init, cats, onClose, onSave }) {
  const [f, setF] = useState({ name: '', description: '', price: '', prep_minutes: 10, ...init });
  return (
    <Modal title={init.id ? 'Taomni tahrirlash' : 'Yangi taom'} onClose={onClose}>
      <label>Kategoriya<select value={f.category_id} onChange={(e) => setF({ ...f, category_id: Number(e.target.value) })}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Nomi<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>Tavsif<input value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <label>Narxi (so'm)<input type="number" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
      <label>Tayyorlash vaqti (daqiqa)<input type="number" value={f.prep_minutes} onChange={(e) => setF({ ...f, prep_minutes: Number(e.target.value) })} /></label>
      <button className="btn block" onClick={() => onSave(f)}>Saqlash</button>
    </Modal>
  );
}

function TablesAdmin() {
  const [tables, reload] = useLoad('/admin/tables');
  const [n, setN] = useState({ number: '', seats: 4 });
  const [toast, toastNode] = useToast();
  const call = async (fn) => { try { await fn(); reload(); } catch (e) { toast(e.message); } };
  return (
    <>
      {toastNode}
      <div className="card form-row">
        <label>Stol raqami<input type="number" value={n.number} onChange={(e) => setN({ ...n, number: e.target.value })} /></label>
        <label>O'rinlar<input type="number" value={n.seats} onChange={(e) => setN({ ...n, seats: e.target.value })} /></label>
        <button className="btn" onClick={() => call(async () => { await api('/admin/tables', { method: 'POST', body: { number: Number(n.number), seats: Number(n.seats) } }); setN({ number: '', seats: 4 }); })}>Stol qo'shish</button>
      </div>
      <div className="table-grid">
        {(tables || []).map((t) => (
          <div key={t.id} className={`table-card ${t.status}`}>
            <strong>{t.number}</strong><span>{t.seats} o'rinli</span>
            <button className="btn small danger" onClick={() => call(() => api(`/admin/tables/${t.id}`, { method: 'DELETE' }))}>O'chirish</button>
          </div>
        ))}
      </div>
    </>
  );
}

function AllReports() {
  const [rows] = useLoad('/admin/reports');
  return <><h2>Kassirlar shakllantirgan hisobotlar</h2>{rows && (rows.length ? <ReportsTable rows={rows} /> : <p className="muted">Hali hisobot yo'q.</p>)}</>;
}

function AllOrders() {
  const [rows] = useLoad('/admin/orders');
  return (
    <div className="scroll-x"><table className="tbl">
      <thead><tr><th>Kod</th><th>Stol</th><th>Ofitsiant</th><th>Jami</th><th>Holat</th><th>Yaratilgan</th></tr></thead>
      <tbody>{(rows || []).map((o) => <tr key={o.id}><td>{o.code}</td><td>{o.table_number}</td><td>{o.waiter_name}</td><td>{money(o.total)}</td><td><Badge status={o.status} /></td><td>{o.created_at}</td></tr>)}</tbody>
    </table></div>
  );
}

function Logs() {
  const [rows] = useLoad('/admin/logs');
  return (
    <div className="scroll-x"><table className="tbl">
      <thead><tr><th>Vaqt</th><th>Foydalanuvchi</th><th>Amal</th><th>Tafsilot</th></tr></thead>
      <tbody>{(rows || []).map((l) => <tr key={l.id}><td>{l.created_at}</td><td>{l.username || '—'}</td><td>{l.action}</td><td>{l.details}</td></tr>)}</tbody>
    </table></div>
  );
}
