const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const QrCode = require('../models/QrCode');
const Visit = require('../models/Visit');
const adminAuth = require('../middleware/adminAuth');

const router = express.Router();

function sign(admin) {
  const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
  return jwt.sign({ id: admin._id, username: admin.username }, secret, { expiresIn: '7d' });
}

/** GET /api/admin/status - does an admin account exist yet? */
router.get('/status', async (req, res) => {
  try {
    const count = await Admin.countDocuments();
    res.json({ hasAdmin: count > 0 });
  } catch (err) {
    res.status(500).json({ message: 'Could not check admin status.' });
  }
});

/** POST /api/admin/register - only allowed while no admin exists (first-run setup) */
router.post('/register', async (req, res) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!/^[a-z0-9_]{3,32}$/.test(username)) {
      return res.status(400).json({ message: 'Username must be 3-32 characters (letters, numbers, underscore).' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const count = await Admin.countDocuments();
    if (count > 0) {
      return res.status(403).json({ message: 'An admin already exists. Please log in instead.' });
    }

    const admin = await Admin.create({
      username,
      passwordHash: await bcrypt.hash(password, 10),
    });

    res.status(201).json({ token: sign(admin), username: admin.username });
  } catch (err) {
    console.error('[admin] register failed:', err.message);
    res.status(500).json({ message: 'Could not create the admin account.' });
  }
});

/** POST /api/admin/login */
router.post('/login', async (req, res) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const admin = await Admin.findOne({ username });
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    res.json({ token: sign(admin), username: admin.username });
  } catch (err) {
    console.error('[admin] login failed:', err.message);
    res.status(500).json({ message: 'Could not log in.' });
  }
});

/** GET /api/admin/stats - usage dashboard (protected) */
router.get('/stats', adminAuth, async (req, res) => {
  try {
    const now = new Date();

    const [
      totalQrCodes,
      activeQrCodes,
      scansAgg,
      uniqueVisitors,
      visitsAgg,
      dailyQrAgg,
      recentQrs,
    ] = await Promise.all([
      QrCode.countDocuments({}),
      QrCode.countDocuments({ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }),
      QrCode.aggregate([{ $group: { _id: null, total: { $sum: '$scans' } } }]),
      Visit.countDocuments({}),
      Visit.aggregate([{ $group: { _id: null, total: { $sum: '$visits' } } }]),
      QrCode.aggregate([
        {
          $match: {
            createdAt: { $gte: new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      QrCode.find({}).sort({ createdAt: -1 }).limit(10).select('shortId targetUrl expiresAt scans createdAt -_id'),
    ]);

    // Fill in the last 14 days so the chart always has a full range
    const byDay = Object.fromEntries(dailyQrAgg.map((d) => [d._id, d.count]));
    const daily = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      daily.push({ date: key, count: byDay[key] || 0 });
    }

    res.json({
      totalQrCodes,
      activeQrCodes,
      expiredQrCodes: totalQrCodes - activeQrCodes,
      totalScans: scansAgg[0]?.total || 0,
      uniqueVisitors,
      totalVisits: visitsAgg[0]?.total || 0,
      daily,
      recent: recentQrs.map((q) => ({
        id: q.shortId,
        targetUrl: q.targetUrl,
        expiresAt: q.expiresAt,
        scans: q.scans,
        createdAt: q.createdAt,
      })),
    });
  } catch (err) {
    console.error('[admin] stats failed:', err.message);
    res.status(500).json({ message: 'Could not load stats.' });
  }
});

module.exports = router;
