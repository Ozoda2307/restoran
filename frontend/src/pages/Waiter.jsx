import { useState } from 'react';
import { api } from '../api';
import { Alert, Badge, Modal, Shell, money, useToast, usePolling } from '../components/ui.jsx';

export default function Waiter() {
  const [tab, setTab] = useState('tables');
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [history, setHistory] = useState([]);
  const [menu, setMenu] = useState([]);
  const [editor, setEditor] = useState(null); // {table?, order?}
  const [toast, toastNode] = useToast();

  const load = async () => {
    try {
      const [t, o, m] = await Promise.all([api('/waiter/tables'), api('/waiter/orders'), api('/waiter/menu')]);
      setTables(t); setOrders(o); setMenu(m);
      if (tab === 'history') setHistory(await api('/waiter/orders/history'));
    } catch (e) { toast(e.message); }
  };
  usePolling(load, 5000);

  const act = async (fn, okMsg) => {
    try { await fn(); toast(okMsg, true); load(); } catch (e) { toast(e.message); }
  };

  const orderOf = (t) => orders.find((o) => o.id === t.active_order_id);

  return (
    <Shell title="Ofitsiant paneli" tab={tab} setTab={(k) => { setTab(k); if (k === 'history') api('/waiter/orders/history').then(setHistory); }}
      tabs={[['tables', 'Stollar'], ['orders', `Mening buyurtmalarim (${orders.length})`], ['history', 'Tarix']]}>
      {toastNode}

      {tab === 'tables' && (
        <>
          <p className="muted">Bo'sh stolni tanlab, yangi buyurtma oching.</p>
          <div className="table-grid">
            {tables.map((t) => {
              const o = orderOf(t);
              return (
                <button key={t.id} className={`table-card ${t.status}`}
                  onClick={() => (t.status === 'free' ? setEditor({ table: t }) : o ? setTab('orders') : toast('Bu stol boshqa ofitsiantda band'))}>
                  <strong>{t.number}</strong>
                  <span>{t.seats} o'rinli</span>
                  <em>{t.status === 'free' ? 'Bo\'sh' : o ? STATUS_TXT[o.status] : 'Band'}</em>
                </button>
              );
            })}
          </div>
        </>
      )}

      {tab === 'orders' && (
        <div className="cards">
          {!orders.length && <p className="muted">Faol buyurtmalar yo'q.</p>}
          {orders.map((o) => (
            <div className="card" key={o.id}>
              <div className="between"><h3>{o.table_number}-stol</h3><Badge status={o.status} /></div>
              <p className="code">Mijoz kodi: <b>{o.code}</b></p>
              <ul className="lines">{o.items.map((i) => <li key={i.id}><span>{i.name} × {i.quantity}</span><span>{money(i.price * i.quantity)}</span></li>)}</ul>
              {o.note && <p className="note">Izoh: {o.note}</p>}
              <div className="between"><strong>Jami: {money(o.total)}</strong>
                <div className="btn-row">
                  {o.status === 'new' && <>
                    <button className="btn small ghost" onClick={() => setEditor({ order: o })}>Tahrirlash</button>
                    <button className="btn small danger" onClick={() => { if (confirm('Buyurtma bekor qilinsinmi?')) act(() => api(`/waiter/orders/${o.id}/cancel`, { method: 'POST', body: {} }), 'Buyurtma bekor qilindi'); }}>Bekor qilish</button>
                  </>}
                  {o.status === 'ready' && <button className="btn small" onClick={() => act(() => api(`/waiter/orders/${o.id}/served`, { method: 'POST', body: {} }), 'Yetkazildi deb belgilandi')}>Mijozga yetkazildi</button>}
                  {o.status === 'served' && <small className="muted">Kassada to'lov kutilmoqda</small>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'history' && (
        <table className="tbl">
          <thead><tr><th>№</th><th>Stol</th><th>Jami</th><th>Holat</th><th>Vaqt</th></tr></thead>
          <tbody>{history.map((o) => <tr key={o.id}><td>{o.code}</td><td>{o.table_number}</td><td>{money(o.total)}</td><td><Badge status={o.status} /></td><td>{o.updated_at}</td></tr>)}</tbody>
        </table>
      )}

      {editor && <OrderEditor {...editor} menu={menu} onClose={() => setEditor(null)} onDone={(m) => { setEditor(null); toast(m, true); load(); }} />}
    </Shell>
  );
}

const STATUS_TXT = { new: 'Yangi', preparing: 'Tayyorlanmoqda', ready: 'Tayyor!', served: 'To\'lov kutilmoqda' };

function OrderEditor({ table, order, menu, onClose, onDone }) {
  const [qty, setQty] = useState(() => Object.fromEntries((order?.items || []).map((i) => [i.menu_item_id, i.quantity])));
  const [note, setNote] = useState(order?.note || '');
  const [err, setErr] = useState('');
  const all = menu.flatMap((c) => c.items);
  const lines = Object.entries(qty).filter(([, q]) => q > 0).map(([id, q]) => ({ menu_item_id: Number(id), quantity: q }));
  const total = lines.reduce((s, l) => s + all.find((i) => i.id === l.menu_item_id).price * l.quantity, 0);
  const set = (id, d) => setQty((p) => ({ ...p, [id]: Math.max(0, Math.min(50, (p[id] || 0) + d)) }));

  const save = async () => {
    setErr('');
    try {
      if (order) await api(`/waiter/orders/${order.id}`, { method: 'PUT', body: { items: lines, note } });
      else await api('/waiter/orders', { method: 'POST', body: { table_id: table.id, items: lines, note } });
      onDone(order ? 'Buyurtma yangilandi' : 'Buyurtma oshxonaga yuborildi');
    } catch (e) { setErr(e.message); }
  };

  return (
    <Modal wide title={order ? `${order.table_number}-stol buyurtmasini tahrirlash` : `${table.number}-stol uchun yangi buyurtma`} onClose={onClose}>
      <div className="picker">
        {menu.map((c) => (
          <div key={c.id}>
            <h4>{c.name}</h4>
            {c.items.map((i) => (
              <div className="pick-row" key={i.id}>
                <span>{i.name}<small>{money(i.price)}</small></span>
                <div className="qty">
                  <button onClick={() => set(i.id, -1)}>−</button>
                  <b>{qty[i.id] || 0}</b>
                  <button onClick={() => set(i.id, 1)}>+</button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <label>Izoh (oshpaz uchun)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Masalan: achchiq bo'lmasin" /></label>
      <Alert msg={err} />
      <div className="between">
        <strong>Jami: {money(total)}</strong>
        <button className="btn" disabled={!lines.length} onClick={save}>{order ? 'Saqlash' : 'Oshxonaga yuborish'}</button>
      </div>
    </Modal>
  );
}
