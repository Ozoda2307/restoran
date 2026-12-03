import { useState } from 'react';
import { api } from '../api';
import { Badge, Shell, useToast, usePolling } from '../components/ui.jsx';

export default function Chef() {
  const [orders, setOrders] = useState([]);
  const [toast, toastNode] = useToast();

  const load = () => api('/chef/orders').then(setOrders).catch((e) => toast(e.message));
  usePolling(load, 4000);

  const setStatus = async (id, status) => {
    try { await api(`/chef/orders/${id}/status`, { method: 'POST', body: { status } }); load(); }
    catch (e) { toast(e.message); }
  };

  const col = (st, title) => (
    <section className="col">
      <h3>{title} <span className="count">{orders.filter((o) => o.status === st).length}</span></h3>
      {orders.filter((o) => o.status === st).map((o) => (
        <div className="card ticket" key={o.id}>
          <div className="between"><h3>{o.table_number}-stol</h3><small className="muted">{o.created_at.slice(11, 16)}</small></div>
          <ul className="lines">{o.items.map((i) => <li key={i.id}><span><b>{i.quantity}×</b> {i.name}</span></li>)}</ul>
          {o.note && <p className="note">Izoh: {o.note}</p>}
          {st === 'new' && <button className="btn block" onClick={() => setStatus(o.id, 'preparing')}>Tayyorlashni boshlash</button>}
          {st === 'preparing' && <button className="btn block ok" onClick={() => setStatus(o.id, 'ready')}>Tayyor — tasdiqlash</button>}
          {st === 'ready' && <Badge status="ready" />}
        </div>
      ))}
    </section>
  );

  return (
    <Shell title="Oshpaz paneli">
      {toastNode}
      <div className="kanban">
        {col('new', 'Yangi buyurtmalar')}
        {col('preparing', 'Tayyorlanmoqda')}
        {col('ready', 'Tayyor (yetkazilishi kutilmoqda)')}
      </div>
    </Shell>
  );
}
