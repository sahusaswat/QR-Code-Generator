const express = require('express');
const Visit = require('../models/Visit');

const router = express.Router();

/** POST /api/visit - record a page visit (visitorId is a client-side generated UUID) */
router.post('/', async (req, res) => {
  try {
    const visitorId = String(req.body?.visitorId || '').slice(0, 64);
    if (!visitorId) return res.status(400).json({ message: 'visitorId required' });
    await Visit.track(visitorId);
    res.status(204).end();
  } catch (err) {
    console.error('[visit] failed:', err.message);
    res.status(500).json({ message: 'Could not record visit.' });
  }
});

module.exports = router;
