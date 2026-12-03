const router = require('express').Router();
const { db, log } = require('../db');
const { authRequired, allow } = require('../auth');
const { getOrder, withItems, touch } = require('../orderService');

router.use(authRequired, allow('cashier'));

// To'lov kutayotgan buyurtmalar (yetkazilgan yoki tayyor)
router.get('/orders', (req, res) => {
  const rows = db.prepare(`SELECT o.*, t.number AS table_number, w.full_name AS waiter_name
    FROM orders o JOIN tables_ t ON t.id = o.table_id JOIN users w ON w.id = o.waiter_id
    WHERE o.status IN ('ready','served') ORDER BY o.id ASC`).all();
  res.json(withItems(rows));
});

router.post('/orders/:id/pay', (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Buyurtma topilmadi' });
  if (!['ready', 'served'].includes(o.status)) return res.status(409).json({ error: 'Bu buyurtma to\'lovga tayyor emas' });
  const { method, received } = req.body || {};
  if (!['cash', 'card', 'transfer'].includes(method)) return res.status(400).json({ error: 'To\'lov turini tanlang' });
  const got = method === 'cash' ? Math.round(Number(received)) : o.total;
  if (!got || got < o.total) return res.status(400).json({ error: 'Qabul qilingan summa yetarli emas' });

  const receipt = `CH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(o.id).padStart(5, '0')}`;
  db.transaction(() => {
    db.prepare('INSERT INTO payments (order_id, cashier_id, method, amount, received, change_amount, receipt_no) VALUES (?,?,?,?,?,?,?)')
      .run(o.id, req.user.id, method, o.total, got, got - o.total, receipt);
    db.prepare("UPDATE orders SET status='paid' WHERE id=?").run(o.id);
    db.prepare("UPDATE tables_ SET status='free' WHERE id=?").run(o.table_id);
    touch(o.id);
  })();
  log(req.user.id, 'PAYMENT', `${receipt}, ${o.total} (${method})`);
  res.json(receipt && getReceipt(receipt));
});

function getReceipt(receiptNo) {
  const p = db.prepare(`SELECT p.*, u.full_name AS cashier_name FROM payments p JOIN users u ON u.id = p.cashier_id WHERE p.receipt_no = ?`).get(receiptNo);
  if (!p) return null;
  return { ...p, order: getOrder(p.order_id) };
}

// Chek chiqarib berish
router.get('/receipts/:receiptNo', (req, res) => {
  const r = getReceipt(req.params.receiptNo);
  if (!r) return res.status(404).json({ error: 'Chek topilmadi' });
  res.json(r);
});

router.get('/payments', (req, res) => {
  res.json(db.prepare(`SELECT p.*, o.code, t.number AS table_number FROM payments p
    JOIN orders o ON o.id = p.order_id JOIN tables_ t ON t.id = o.table_id
    WHERE p.cashier_id = ? ORDER BY p.id DESC LIMIT 100`).all(req.user.id));
});

// Hisobotni shakllantirish va bazaga yozish
router.post('/reports', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const { date_from = today, date_to = today, note = '' } = req.body || {};
  const to = date_to + ' 23:59:59';
  const pay = db.prepare(`SELECT method, COUNT(*) c, COALESCE(SUM(amount),0) s FROM payments WHERE paid_at BETWEEN ? AND ? GROUP BY method`).all(date_from, to);
  const sum = (m) => (pay.find((p) => p.method === m) || { s: 0 }).s;
  const cancelled = db.prepare("SELECT COUNT(*) c FROM orders WHERE status='cancelled' AND created_at BETWEEN ? AND ?").get(date_from, to).c;
  const count = pay.reduce((a, p) => a + p.c, 0);
  const r = db.prepare(`INSERT INTO reports (cashier_id, date_from, date_to, orders_count, cancelled_count, total_cash, total_card, total_transfer, total_amount, note)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(req.user.id, date_from, date_to, count, cancelled, sum('cash'), sum('card'), sum('transfer'), sum('cash') + sum('card') + sum('transfer'), note);
  log(req.user.id, 'REPORT_CREATE', `${date_from}..${date_to}`);
  res.status(201).json(db.prepare('SELECT * FROM reports WHERE id = ?').get(r.lastInsertRowid));
});

router.get('/reports', (req, res) => {
  res.json(db.prepare('SELECT * FROM reports WHERE cashier_id = ? ORDER BY id DESC').all(req.user.id));
});

module.exports = router;
