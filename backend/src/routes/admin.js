const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { db, log } = require('../db');
const { authRequired, allow } = require('../auth');

router.use(authRequired, allow('admin'));

const ROLES = ['admin', 'waiter', 'chef', 'cashier'];

// ---------- Foydalanuvchilar ----------
router.get('/users', (req, res) => {
  res.json(db.prepare('SELECT id, full_name, username, role, phone, is_active, created_at FROM users ORDER BY id').all());
});

router.post('/users', (req, res) => {
  const { full_name, username, password, role, phone } = req.body || {};
  if (!full_name || !username || !password || !ROLES.includes(role)) return res.status(400).json({ error: 'Barcha maydonlarni to\'g\'ri to\'ldiring' });
  if (password.length < 6) return res.status(400).json({ error: 'Parol kamida 6 belgi bo\'lsin' });
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) return res.status(409).json({ error: 'Bu login band' });
  const r = db.prepare('INSERT INTO users (full_name, username, password_hash, role, phone) VALUES (?,?,?,?,?)')
    .run(full_name, username.trim(), bcrypt.hashSync(password, 10), role, phone || '');
  log(req.user.id, 'USER_CREATE', `${username} (${role})`);
  res.status(201).json({ id: r.lastInsertRowid });
});

router.put('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const { full_name, role, phone, is_active } = req.body || {};
  if (role && !ROLES.includes(role)) return res.status(400).json({ error: 'Noto\'g\'ri rol' });
  if (id === req.user.id && (is_active === false || is_active === 0 || (role && role !== 'admin'))) {
    return res.status(400).json({ error: 'O\'z hisobingizni bloklay yoki rolini o\'zgartira olmaysiz' });
  }
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!u) return res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
  db.prepare('UPDATE users SET full_name=?, role=?, phone=?, is_active=? WHERE id=?').run(
    full_name ?? u.full_name, role ?? u.role, phone ?? u.phone, is_active === undefined ? u.is_active : is_active ? 1 : 0, id);
  log(req.user.id, 'USER_UPDATE', u.username);
  res.json({ ok: true });
});

// Login-parol berish / tiklash
router.post('/users/:id/reset-password', (req, res) => {
  const { password } = req.body || {};
  if (!password || password.length < 6) return res.status(400).json({ error: 'Parol kamida 6 belgi bo\'lsin' });
  const u = db.prepare('SELECT username FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(password, 10), req.params.id);
  log(req.user.id, 'PASSWORD_RESET', u.username);
  res.json({ ok: true });
});

router.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'O\'zingizni o\'chira olmaysiz' });
  const u = db.prepare('SELECT username FROM users WHERE id = ?').get(id);
  if (!u) return res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
  try {
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  } catch {
    db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(id);
    log(req.user.id, 'USER_DEACTIVATE', u.username);
    return res.json({ ok: true, note: 'Buyurtmalari bor, shuning uchun bloklandi' });
  }
  log(req.user.id, 'USER_DELETE', u.username);
  res.json({ ok: true });
});

// ---------- Menyu ----------
router.get('/menu', (req, res) => {
  res.json({
    categories: db.prepare('SELECT * FROM categories ORDER BY sort_order, id').all(),
    items: db.prepare('SELECT * FROM menu_items ORDER BY category_id, id').all(),
  });
});

router.post('/categories', (req, res) => {
  const { name, sort_order } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Kategoriya nomini kiriting' });
  try {
    const r = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?,?)').run(name, sort_order || 0);
    log(req.user.id, 'CATEGORY_CREATE', name);
    res.status(201).json({ id: r.lastInsertRowid });
  } catch { res.status(409).json({ error: 'Bunday kategoriya mavjud' }); }
});

router.delete('/categories/:id', (req, res) => {
  if (db.prepare('SELECT 1 FROM menu_items WHERE category_id = ?').get(req.params.id)) {
    return res.status(400).json({ error: 'Avval kategoriyadagi taomlarni o\'chiring' });
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  log(req.user.id, 'CATEGORY_DELETE', req.params.id);
  res.json({ ok: true });
});

router.post('/menu-items', (req, res) => {
  const { category_id, name, description, price, prep_minutes } = req.body || {};
  if (!category_id || !name || price === undefined || Number(price) < 0) return res.status(400).json({ error: 'Kategoriya, nom va narxni kiriting' });
  const r = db.prepare('INSERT INTO menu_items (category_id, name, description, price, prep_minutes) VALUES (?,?,?,?,?)')
    .run(category_id, name, description || '', Math.round(Number(price)), prep_minutes || 10);
  log(req.user.id, 'MENU_CREATE', name);
  res.status(201).json({ id: r.lastInsertRowid });
});

router.put('/menu-items/:id', (req, res) => {
  const m = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'Taom topilmadi' });
  const b = req.body || {};
  db.prepare('UPDATE menu_items SET category_id=?, name=?, description=?, price=?, prep_minutes=?, is_available=? WHERE id=?').run(
    b.category_id ?? m.category_id, b.name ?? m.name, b.description ?? m.description,
    b.price === undefined ? m.price : Math.round(Number(b.price)), b.prep_minutes ?? m.prep_minutes,
    b.is_available === undefined ? m.is_available : b.is_available ? 1 : 0, m.id);
  log(req.user.id, 'MENU_UPDATE', m.name);
  res.json({ ok: true });
});

router.delete('/menu-items/:id', (req, res) => {
  const m = db.prepare('SELECT name FROM menu_items WHERE id = ?').get(req.params.id);
  if (!m) return res.status(404).json({ error: 'Taom topilmadi' });
  try {
    db.prepare('DELETE FROM menu_items WHERE id = ?').run(req.params.id);
  } catch {
    db.prepare('UPDATE menu_items SET is_available = 0 WHERE id = ?').run(req.params.id);
    log(req.user.id, 'MENU_HIDE', m.name);
    return res.json({ ok: true, note: 'Buyurtmalarda ishlatilgani uchun menyudan yashirildi' });
  }
  log(req.user.id, 'MENU_DELETE', m.name);
  res.json({ ok: true });
});

// ---------- Stollar ----------
router.get('/tables', (req, res) => res.json(db.prepare('SELECT * FROM tables_ ORDER BY number').all()));

router.post('/tables', (req, res) => {
  const { number, seats } = req.body || {};
  if (!number) return res.status(400).json({ error: 'Stol raqamini kiriting' });
  try {
    db.prepare('INSERT INTO tables_ (number, seats) VALUES (?,?)').run(number, seats || 4);
    log(req.user.id, 'TABLE_CREATE', String(number));
    res.status(201).json({ ok: true });
  } catch { res.status(409).json({ error: 'Bu raqamli stol mavjud' }); }
});

router.delete('/tables/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM tables_ WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch { res.status(400).json({ error: 'Bu stolda buyurtmalar tarixi bor, o\'chirib bo\'lmaydi' }); }
});

// ---------- Hisobotlar ----------
router.get('/stats', (req, res) => {
  const from = req.query.from || '0000-01-01';
  const to = (req.query.to || '9999-12-31') + ' 23:59:59';
  const range = [from, to];
  const summary = db.prepare(`SELECT
      COUNT(*) AS orders_count,
      SUM(status='paid') AS paid_count,
      SUM(status='cancelled') AS cancelled_count,
      COALESCE(SUM(CASE WHEN status='paid' THEN total END),0) AS revenue
    FROM orders WHERE created_at BETWEEN ? AND ?`).get(...range);
  const byDay = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue
    FROM orders WHERE status='paid' AND created_at BETWEEN ? AND ? GROUP BY day ORDER BY day DESC LIMIT 31`).all(...range);
  const topItems = db.prepare(`SELECT oi.name, SUM(oi.quantity) AS qty, SUM(oi.quantity*oi.price) AS revenue
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE o.status='paid' AND o.created_at BETWEEN ? AND ? GROUP BY oi.name ORDER BY qty DESC LIMIT 10`).all(...range);
  const byWaiter = db.prepare(`SELECT u.full_name, COUNT(*) AS orders, COALESCE(SUM(o.total),0) AS revenue
    FROM orders o JOIN users u ON u.id = o.waiter_id
    WHERE o.status='paid' AND o.created_at BETWEEN ? AND ? GROUP BY u.id ORDER BY revenue DESC`).all(...range);
  const byMethod = db.prepare(`SELECT p.method, COUNT(*) AS cnt, SUM(p.amount) AS amount
    FROM payments p WHERE p.paid_at BETWEEN ? AND ? GROUP BY p.method`).all(...range);
  res.json({ summary, byDay, topItems, byWaiter, byMethod });
});

router.get('/reports', (req, res) => {
  res.json(db.prepare(`SELECT r.*, u.full_name AS cashier_name FROM reports r JOIN users u ON u.id = r.cashier_id ORDER BY r.id DESC`).all());
});

router.get('/orders', (req, res) => {
  res.json(db.prepare(`SELECT o.*, t.number AS table_number, u.full_name AS waiter_name
    FROM orders o JOIN tables_ t ON t.id=o.table_id JOIN users u ON u.id=o.waiter_id ORDER BY o.id DESC LIMIT 200`).all());
});

router.get('/logs', (req, res) => {
  res.json(db.prepare(`SELECT l.*, u.username FROM audit_logs l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT 200`).all());
});

module.exports = router;
