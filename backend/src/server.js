const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('./db');
require('./seed')();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/public', require('./routes/public'));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/waiter', require('./routes/waiter'));
app.use('/api/chef', require('./routes/chef'));
app.use('/api/cashier', require('./routes/cashier'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Topilmadi' }));

// Production: frontend/dist ni xizmat qilish
const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server xatosi' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server http://localhost:${PORT} manzilida ishlamoqda`));
