const router = require('express').Router();
const { db, log } = require('../db');
const { authRequired, allow } = require('../auth');
const { newCode, getOrder, withItems, buildItems, touch } = require('../orderService');

router.use(authRequired, allow('waiter'));

router.get('/menu', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order, id').all();
  const items = db.prepare('SELECT * FROM menu_items WHERE is_available = 1 ORDER BY id').all();
  res.json(categories.map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id) })));
});

// Stollar holati (band/bo'sh)
router.get('/tables', (req, res) => {
  res.json(db.prepare(`SELECT t.*, (SELECT o.id FROM orders o WHERE o.table_id = t.id AND o.status NOT IN ('paid','cancelled') ORDER BY o.id DESC LIMIT 1) AS active_order_id
    FROM tables_ t ORDER BY t.number`).all());
});

// Ofitsiantning faol buyurtmalari
router.get('/orders', (req, res) => {
  const rows = db.prepare(`SELECT o.*, t.number AS table_number FROM orders o JOIN tables_ t ON t.id = o.table_id
    WHERE o.waiter_id = ? AND o.status NOT IN ('paid','cancelled') ORDER BY o.id DESC`).all(req.user.id);
  res.json(withItems(rows));
});

router.get('/orders/history', (req, res) => {
  const rows = db.prepare(`SELECT o.*, t.number AS table_number FROM orders o JOIN tables_ t ON t.id = o.table_id
    WHERE o.waiter_id = ? AND o.status IN ('paid','cancelled') ORDER BY o.id DESC LIMIT 50`).all(req.user.id);
  res.json(withItems(rows));
});

// Stolni belgilash + buyurtma qabul qilish
router.post('/orders', (req, res) => {
  try {
    const { table_id, items, note } = req.body || {};
    const table = db.prepare('SELECT * FROM tables_ WHERE id = ?').get(table_id);
    if (!table) return res.status(400).json({ error: 'Stolni tanlang' });
    if (table.status === 'occupied') return res.status(409).json({ error: `${table.number}-stol band` });
    const { rows, total } = buildItems(items);

    const create = db.transaction(() => {
      const code = newCode();
      const r = db.prepare('INSERT INTO orders (code, table_id, waiter_id, note, total) VALUES (?,?,?,?,?)')
        .run(code, table.id, req.user.id, note || '', total);
      const ins = db.prepare('INSERT INTO order_items (order_id, menu_item_id, name, price, quantity) VALUES (?,?,?,?,?)');
      rows.forEach((x) => ins.run(r.lastInsertRowid, x.menu_item_id, x.name, x.price, x.quantity));
      db.prepare("UPDATE tables_ SET status = 'occupied' WHERE id = ?").run(table.id);
      return r.lastInsertRowid;
    });
    const id = create();
    log(req.user.id, 'ORDER_CREATE', `#${id}, stol ${table.number}`);
    res.status(201).json(getOrder(id));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

function ownOrder(req, res) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!o) { res.status(404).json({ error: 'Buyurtma topilmadi' }); return null; }
  if (o.waiter_id !== req.user.id) { res.status(403).json({ error: 'Bu sizning buyurtmangiz emas' }); return null; }
  return o;
}

// Buyurtmani tahrirlash (oshpaz boshlamaguncha)
router.put('/orders/:id', (req, res) => {
  const o = ownOrder(req, res);
  if (!o) return;
  if (o.status !== 'new') return res.status(409).json({ error: 'Oshpaz tayyorlashni boshlagan, tahrirlab bo\'lmaydi' });
  try {
    const { items, note } = req.body || {};
    const { rows, total } = buildItems(items);
    db.transaction(() => {
      db.prepare('DELETE FROM order_items WHERE order_id = ?').run(o.id);
      const ins = db.prepare('INSERT INTO order_items (order_id, menu_item_id, name, price, quantity) VALUES (?,?,?,?,?)');
      rows.forEach((x) => ins.run(o.id, x.menu_item_id, x.name, x.price, x.quantity));
      db.prepare('UPDATE orders SET total = ?, note = ? WHERE id = ?').run(total, note ?? o.note, o.id);
      touch(o.id);
    })();
    log(req.user.id, 'ORDER_EDIT', `#${o.id}`);
    res.json(getOrder(o.id));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Bekor qilish
router.post('/orders/:id/cancel', (req, res) => {
  const o = ownOrder(req, res);
  if (!o) return;
  if (o.status !== 'new') return res.status(409).json({ error: 'Faqat yangi buyurtmani bekor qilish mumkin' });
  db.transaction(() => {
    db.prepare("UPDATE orders SET status='cancelled', cancel_reason=? WHERE id=?").run((req.body && req.body.reason) || 'Ofitsiant bekor qildi', o.id);
    db.prepare("UPDATE tables_ SET status='free' WHERE id=?").run(o.table_id);
    touch(o.id);
  })();
  log(req.user.id, 'ORDER_CANCEL', `#${o.id}`);
  res.json({ ok: true });
});

// Tayyor taomni mijozga yetkazildi deb belgilash
router.post('/orders/:id/served', (req, res) => {
  const o = ownOrder(req, res);
  if (!o) return;
  if (o.status !== 'ready') return res.status(409).json({ error: 'Buyurtma hali tayyor emas' });
  db.prepare("UPDATE orders SET status='served' WHERE id=?").run(o.id);
  touch(o.id);
  log(req.user.id, 'ORDER_SERVED', `#${o.id}`);
  res.json({ ok: true });
});

module.exports = router;
