const { db } = require('./db');

function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    let c = '';
    for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
    if (!db.prepare('SELECT 1 FROM orders WHERE code = ?').get(c)) return c;
  }
}

function getOrder(id) {
  const o = db.prepare(`SELECT o.*, t.number AS table_number, w.full_name AS waiter_name, c.full_name AS chef_name
    FROM orders o JOIN tables_ t ON t.id = o.table_id JOIN users w ON w.id = o.waiter_id
    LEFT JOIN users c ON c.id = o.chef_id WHERE o.id = ?`).get(id);
  if (!o) return null;
  o.items = db.prepare('SELECT id, menu_item_id, name, price, quantity FROM order_items WHERE order_id = ?').all(id);
  return o;
}

function withItems(orders) {
  const stmt = db.prepare('SELECT id, menu_item_id, name, price, quantity FROM order_items WHERE order_id = ?');
  return orders.map((o) => ({ ...o, items: stmt.all(o.id) }));
}

// items: [{menu_item_id, quantity}] -> tekshirilgan qatorlar va jami summa
function buildItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new Error('Buyurtmada kamida bitta taom bo\'lishi kerak');
  const rows = [];
  let total = 0;
  for (const it of items) {
    const qty = Math.floor(Number(it.quantity));
    if (!qty || qty < 1 || qty > 50) throw new Error('Miqdor 1 dan 50 gacha bo\'lishi kerak');
    const m = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(it.menu_item_id);
    if (!m) throw new Error('Menyuda bunday taom yo\'q');
    if (!m.is_available) throw new Error(`"${m.name}" hozir mavjud emas`);
    rows.push({ menu_item_id: m.id, name: m.name, price: m.price, quantity: qty });
    total += m.price * qty;
  }
  return { rows, total };
}

function touch(id) {
  db.prepare("UPDATE orders SET updated_at = datetime('now','localtime') WHERE id = ?").run(id);
}

module.exports = { newCode, getOrder, withItems, buildItems, touch };
