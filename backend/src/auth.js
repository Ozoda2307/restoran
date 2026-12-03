const jwt = require('jsonwebtoken');
const { db } = require('./db');

const SECRET = process.env.JWT_SECRET || 'restoran-maxfiy-kalit-ozgartiring';

function sign(user) {
  return jwt.sign({ id: user.id, role: user.role }, SECRET, { expiresIn: '12h' });
}

// Token tekshiruvi
function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Tizimga kirish talab qilinadi' });
  try {
    const payload = jwt.verify(token, SECRET);
    const user = db.prepare('SELECT id, full_name, username, role, is_active FROM users WHERE id = ?').get(payload.id);
    if (!user || !user.is_active) return res.status(401).json({ error: 'Foydalanuvchi topilmadi yoki bloklangan' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Sessiya muddati tugagan, qaytadan kiring' });
  }
}

// Rol bo'yicha ruxsat: faqat ko'rsatilgan rollar o'tadi
function allow(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bu bo\'limga kirishga ruxsatingiz yo\'q' });
    }
    next();
  };
}

module.exports = { sign, authRequired, allow };
