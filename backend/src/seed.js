const bcrypt = require('bcryptjs');
const { db } = require('./db');

function seed() {
  const count = db.prepare('SELECT COUNT(*) c FROM users').get().c;
  if (count > 0) return false;

  const addUser = db.prepare('INSERT INTO users (full_name, username, password_hash, role, phone) VALUES (?,?,?,?,?)');
  const users = [
    ['Bosh Administrator', 'admin', 'admin123', 'admin', '+998901112233'],
    ['Aziz Karimov', 'ofitsiant1', 'ofit123', 'waiter', '+998901000001'],
    ['Dilnoza Yusupova', 'ofitsiant2', 'ofit123', 'waiter', '+998901000002'],
    ['Rustam Oshpaz', 'oshpaz1', 'oshpaz123', 'chef', '+998901000003'],
    ['Malika Kassir', 'kassir1', 'kassir123', 'cashier', '+998901000004'],
  ];
  users.forEach(([n, u, p, r, ph]) => addUser.run(n, u, bcrypt.hashSync(p, 10), r, ph));

  const cats = ['Birinchi taomlar', 'Ikkinchi taomlar', 'Kabob va grill', 'Salatlar', 'Ichimliklar', 'Shirinliklar'];
  const addCat = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?,?)');
  cats.forEach((c, i) => addCat.run(c, i + 1));

  const addItem = db.prepare('INSERT INTO menu_items (category_id, name, description, price, prep_minutes) VALUES (?,?,?,?,?)');
  const items = [
    [1, 'Mastava', 'Guruchli, sabzavotli an\'anaviy sho\'rva', 28000, 12],
    [1, 'Lag\'mon', 'Qo\'lda cho\'zilgan lag\'mon, mol go\'shti bilan', 35000, 15],
    [1, 'Sho\'rva', 'Mol go\'shtli to\'liq sho\'rva', 32000, 12],
    [1, 'Mosh-xo\'rda', 'Mosh va guruch, qatiq bilan', 26000, 10],
    [2, 'Osh (Palov)', 'Devzira guruchli to\'y palovi', 42000, 15],
    [2, 'Manti', '5 dona, bug\'da pishirilgan', 30000, 20],
    [2, 'Dimlama', 'Go\'sht va sabzavotlardan dimlangan taom', 45000, 25],
    [3, 'Shashlik (mol go\'shti)', '1 shish, ko\'mirda pishirilgan', 22000, 15],
    [3, 'Tovuq kabob', '1 shish', 18000, 15],
    [3, 'Lyulya kabob', '1 shish', 20000, 15],
    [4, 'Achichuk', 'Pomidor va piyozli salat', 12000, 5],
    [4, 'Toshkent salati', 'Mol go\'shti, turp va sabzi bilan', 25000, 8],
    [5, 'Choy (qora/ko\'k)', 'Choynak', 8000, 3],
    [5, 'Kompot', 'Uy kompoti, 0.5 l', 10000, 2],
    [5, 'Coca-Cola', '0.5 l', 12000, 1],
    [5, 'Mineral suv', '0.5 l', 7000, 1],
    [6, 'Chak-chak', 'An\'anaviy asal bilan', 18000, 3],
    [6, 'Medovik', 'Tort bo\'lagi', 22000, 3],
  ];
  items.forEach((i) => addItem.run(...i));

  const addTable = db.prepare('INSERT INTO tables_ (number, seats) VALUES (?,?)');
  for (let n = 1; n <= 12; n++) addTable.run(n, n <= 6 ? 4 : n <= 10 ? 6 : 8);

  console.log('Boshlang\'ich ma\'lumotlar yaratildi.');
  return true;
}

if (require.main === module) seed();
module.exports = seed;
