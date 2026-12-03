const router = require('express').Router();
const { db } = require('../db');

// Mijoz uchun: login-parolsiz menyu
router.get('/menu', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order, id').all();
  const items = db.prepare('SELECT id, category_id, name, description, price, prep_minutes, is_available FROM menu_items ORDER BY id').all();
  res.json(categories.map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id) })));
});

// Mijoz uchun: buyurtma holatini kod bilan tekshirish
router.get('/order/:code', (req, res) => {
  const o = db.prepare(`SELECT o.id, o.code, o.status, o.total, o.created_at, o.updated_at, t.number AS table_number
    FROM orders o JOIN tables_ t ON t.id = o.table_id WHERE o.code = ?`).get(req.params.code.trim().toUpperCase());
  if (!o) return res.status(404).json({ error: 'Bunday buyurtma topilmadi' });
  o.items = db.prepare('SELECT name, quantity, price FROM order_items WHERE order_id = ?').all(o.id);
  res.json(o);
});

module.exports = router;
