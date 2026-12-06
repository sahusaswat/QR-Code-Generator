const express = require('express');
const QrCode = require('../models/QrCode');
const { buildQrSvg, svgToPng, sanitizeStyle } = require('../services/qrSvg');
const { computeExpiry } = require('../utils/expiry');
const { newShortId } = require('../utils/id');

const router = express.Router();

function validTargetUrl(raw) {
  try {
    const u = new URL(raw);
    return (u.protocol === 'http:' || u.protocol === 'https:') && raw.length <= 2048;
  } catch {
    return false;
  }
}

/** POST /api/qr/preview - renders an SVG for the live preview without saving anything */
router.post('/preview', (req, res) => {
  try {
    const base = process.env.QR_BASE_URL || 'http://localhost:5000';
    const svg = buildQrSvg(`${base}/r/preview`, req.body.style || {});
    res.json({ svg });
  } catch (err) {
    console.error('[qr] preview failed:', err.message);
    res.status(400).json({ message: 'Could not render preview.' });
  }
});

/** POST /api/qr - create a QR code */
router.post('/', async (req, res) => {
  try {
    const { url, expiry = {}, style = {} } = req.body || {};

    if (!validTargetUrl(url)) {
      return res.status(400).json({ message: 'Please enter a valid http(s) link.' });
    }

    const { expiresAt, error } = computeExpiry(expiry);
    if (error) return res.status(400).json({ message: error });

    const doc = await QrCode.create({
      shortId: newShortId(),
      targetUrl: url,
      expiryType: expiry.type || 'never',
      expiresAt,
      style: sanitizeStyle(style),
    });

    const base = process.env.QR_BASE_URL || 'http://localhost:5000';
    res.status(201).json({
      id: doc.shortId,
      targetUrl: doc.targetUrl,
      shortUrl: `${base}/r/${doc.shortId}`,
      expiresAt: doc.expiresAt,
      createdAt: doc.createdAt,
    });
  } catch (err) {
    console.error('[qr] create failed:', err.message);
    res.status(500).json({ message: 'Could not create the QR code.' });
  }
});

/** GET /api/qr/:id/image?format=png|svg&download=1 */
router.get('/:id/image', async (req, res) => {
  try {
    const doc = await QrCode.findOne({ shortId: req.params.id });
    if (!doc) return res.status(404).json({ message: 'QR code not found.' });

    const base = process.env.QR_BASE_URL || 'http://localhost:5000';
    const svg = buildQrSvg(`${base}/r/${doc.shortId}`, doc.style);
    const wantPng = (req.query.format || 'png') === 'png';

    if (wantPng) {
      const png = await svgToPng(svg);
      if (!png) return res.status(500).json({ message: 'PNG rendering is unavailable on this server.' });
      res.setHeader('Content-Type', 'image/png');
      if (req.query.download) {
        res.setHeader('Content-Disposition', `attachment; filename="qrfly-${doc.shortId}.png"`);
      }
      return res.send(png);
    }

    res.setHeader('Content-Type', 'image/svg+xml');
    if (req.query.download) {
      res.setHeader('Content-Disposition', `attachment; filename="qrfly-${doc.shortId}.svg"`);
    }
    res.send(svg);
  } catch (err) {
    console.error('[qr] image failed:', err.message);
    res.status(500).json({ message: 'Could not render the QR image.' });
  }
});

module.exports = router;
