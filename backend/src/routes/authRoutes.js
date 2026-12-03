const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { db, log } = require('../db');
const { sign, authRequired } = require('../auth');

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Login va parolni kiriting' });
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username).trim());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Login yoki parol noto\'g\'ri' });
  }
  if (!user.is_active) return res.status(403).json({ error: 'Hisobingiz bloklangan' });
  log(user.id, 'LOGIN', user.username);
  res.json({
    token: sign(user),
    user: { id: user.id, full_name: user.full_name, username: user.username, role: user.role },
  });
});

router.get('/me', authRequired, (req, res) => res.json(req.user));

router.post('/change-password', authRequired, (req, res) => {
  const { old_password, new_password } = req.body || {};
  if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'Yangi parol kamida 6 belgi bo\'lsin' });
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(old_password || '', u.password_hash)) return res.status(400).json({ error: 'Eski parol noto\'g\'ri' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(new_password, 10), u.id);
  log(u.id, 'PASSWORD_CHANGE');
  res.json({ ok: true });
});

module.exports = router;
