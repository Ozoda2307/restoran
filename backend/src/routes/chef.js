const router = require('express').Router();
const { db, log } = require('../db');
const { authRequired, allow } = require('../auth');
const { withItems, touch } = require('../orderService');

router.use(authRequired, allow('chef'));

// Oshxona navbati: yangi, tayyorlanayotgan va tayyor buyurtmalar
router.get('/orders', (req, res) => {
  const rows = db.prepare(`SELECT o.*, t.number AS table_number FROM orders o JOIN tables_ t ON t.id = o.table_id
    WHERE o.status IN ('new','preparing','ready') ORDER BY o.id ASC`).all();
  res.json(withItems(rows));
});

// Holatni o'zgartirish: new -> preparing -> ready
router.post('/orders/:id/status', (req, res) => {
  const { status } = req.body || {};
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!o) return res.status(404).json({ error: 'Buyurtma topilmadi' });
  const flow = { new: 'preparing', preparing: 'ready' };
  if (flow[o.status] !== status) return res.status(409).json({ error: `"${o.status}" holatidan "${status}" holatiga o'tib bo'lmaydi` });
  db.prepare('UPDATE orders SET status = ?, chef_id = ? WHERE id = ?').run(status, req.user.id, o.id);
  touch(o.id);
  log(req.user.id, 'ORDER_STATUS', `#${o.id} -> ${status}`);
  res.json({ ok: true });
});

module.exports = router;
