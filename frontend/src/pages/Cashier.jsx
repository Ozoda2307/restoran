import { useState } from 'react';
import { api } from '../api';
import { Alert, Badge, METHOD, Modal, Shell, money, printReceipt, useToast, usePolling } from '../components/ui.jsx';

const today = () => new Date().toISOString().slice(0, 10);

export default function Cashier() {
  const [tab, setTab] = useState('pay');
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reports, setReports] = useState([]);
  const [paying, setPaying] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [range, setRange] = useState({ date_from: today(), date_to: today(), note: '' });
  const [toast, toastNode] = useToast();

  const load = async () => {
    try {
      setOrders(await api('/cashier/orders'));
      setPayments(await api('/cashier/payments'));
      setReports(await api('/cashier/reports'));
    } catch (e) { toast(e.message); }
  };
  usePolling(load, 6000);

  const makeReport = async () => {
    try { await api('/cashier/reports', { method: 'POST', body: range }); toast('Hisobot shakllantirildi va bazaga yozildi', true); load(); }
    catch (e) { toast(e.message); }
  };

  const todayTotal = payments.filter((p) => p.paid_at.startsWith(today())).reduce((s, p) => s + p.amount, 0);

  return (
    <Shell title="Kassir paneli" tab={tab} setTab={setTab}
      tabs={[['pay', `To'lov kutayotganlar (${orders.length})`], ['payments', 'To\'lovlar tarixi'], ['reports', 'Hisobotlar']]}>
      {toastNode}

      {tab === 'pay' && (
        <div className="cards">
          {!orders.length && <p className="muted">To'lov kutayotgan buyurtma yo'q.</p>}
          {orders.map((o) => (
            <div className="card" key={o.id}>
              <div className="between"><h3>{o.table_number}-stol</h3><Badge status={o.status} /></div>
              <p className="code">Ofitsiant: {o.waiter_name}</p>
              <ul className="lines">{o.items.map((i) => <li key={i.id}><span>{i.name} × {i.quantity}</span><span>{money(i.price * i.quantity)}</span></li>)}</ul>
              <div className="between"><strong>Jami: {money(o.total)}</strong><button className="btn small" onClick={() => setPaying(o)}>To'lovni qabul qilish</button></div>
            </div>
          ))}
        </div>
      )}

      {tab === 'payments' && (
        <>
          <p className="muted">Bugungi tushum: <b>{money(todayTotal)}</b></p>
          <table className="tbl">
            <thead><tr><th>Chek</th><th>Stol</th><th>Summa</th><th>Turi</th><th>Vaqt</th><th></th></tr></thead>
            <tbody>{payments.map((p) => (
              <tr key={p.id}><td>{p.receipt_no}</td><td>{p.table_number}</td><td>{money(p.amount)}</td><td>{METHOD[p.method]}</td><td>{p.paid_at}</td>
                <td><button className="btn small ghost" onClick={async () => printReceipt(await api(`/cashier/receipts/${p.receipt_no}`))}>Chek</button></td></tr>
            ))}</tbody>
          </table>
        </>
      )}

      {tab === 'reports' && (
        <>
          <div className="card form-row">
            <label>Boshlanish<input type="date" value={range.date_from} onChange={(e) => setRange({ ...range, date_from: e.target.value })} /></label>
            <label>Tugash<input type="date" value={range.date_to} onChange={(e) => setRange({ ...range, date_to: e.target.value })} /></label>
            <label>Izoh<input value={range.note} onChange={(e) => setRange({ ...range, note: e.target.value })} /></label>
            <button className="btn" onClick={makeReport}>Hisobot shakllantirish</button>
          </div>
          <ReportsTable rows={reports} />
        </>
      )}

      {paying && <PayModal order={paying} onClose={() => setPaying(null)} onPaid={(r) => { setPaying(null); setReceipt(r); load(); }} />}
      {receipt && (
        <Modal title="To'lov qabul qilindi" onClose={() => setReceipt(null)}>
          <p>Chek raqami: <b>{receipt.receipt_no}</b></p>
          <p>Qaytim: <b>{money(receipt.change_amount)}</b></p>
          <button className="btn block" onClick={() => printReceipt(receipt)}>Chekni chop etish</button>
        </Modal>
      )}
    </Shell>
  );
}

export function ReportsTable({ rows }) {
  return (
    <div className="scroll-x">
      <table className="tbl">
        <thead><tr><th>№</th><th>Davr</th>{rows[0]?.cashier_name !== undefined && <th>Kassir</th>}<th>To'lovlar</th><th>Bekor</th><th>Naqd</th><th>Karta</th><th>O'tkazma</th><th>Jami</th><th>Yaratilgan</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td>{r.id}</td><td>{r.date_from} — {r.date_to}</td>{r.cashier_name !== undefined && <td>{r.cashier_name}</td>}
            <td>{r.orders_count}</td><td>{r.cancelled_count}</td><td>{money(r.total_cash)}</td><td>{money(r.total_card)}</td><td>{money(r.total_transfer)}</td>
            <td><b>{money(r.total_amount)}</b></td><td>{r.created_at}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function PayModal({ order, onClose, onPaid }) {
  const [method, setMethod] = useState('cash');
  const [received, setReceived] = useState(String(order.total));
  const [err, setErr] = useState('');
  const change = method === 'cash' ? Number(received || 0) - order.total : 0;

  const pay = async () => {
    setErr('');
    try { onPaid(await api(`/cashier/orders/${order.id}/pay`, { method: 'POST', body: { method, received: Number(received) } })); }
    catch (e) { setErr(e.message); }
  };

  return (
    <Modal title={`${order.table_number}-stol — to'lov`} onClose={onClose}>
      <p className="big">{money(order.total)}</p>
      <div className="seg">
        {Object.entries(METHOD).map(([k, v]) => <button key={k} className={method === k ? 'active' : ''} onClick={() => setMethod(k)}>{v}</button>)}
      </div>
      {method === 'cash' && (
        <>
          <label>Mijoz bergan summa<input type="number" value={received} onChange={(e) => setReceived(e.target.value)} /></label>
          <p>Qaytim: <b>{money(Math.max(0, change))}</b></p>
        </>
      )}
      <Alert msg={err} />
      <button className="btn block" onClick={pay}>To'lovni tasdiqlash</button>
    </Modal>
  );
}
