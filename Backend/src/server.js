require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const qrRoutes = require('./routes/qr');
const visitRoutes = require('./routes/visit');
const adminRoutes = require('./routes/admin');
const redirectRoutes = require('./routes/redirect');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '6mb' })); // generous limit for base64 logos

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/qr', qrRoutes);
app.use('/api/visit', visitRoutes);
app.use('/api/admin', adminRoutes);
app.use('/', redirectRoutes);

// JSON 404 for unknown API routes
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ message: 'Not found.' });
  }
  res.status(404).send('Not found');
});

// Central error handler
app.use((err, req, res, next) => {
  console.error('[server] unhandled error:', err.message);
  if (res.headersSent) return next(err);
  res.status(500).json({ message: 'Internal server error.' });
});

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[server] QRFly backend running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[server] failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
