const mongoose = require('mongoose');

const qrSchema = new mongoose.Schema(
  {
    shortId: { type: String, required: true, unique: true, index: true },
    targetUrl: { type: String, required: true },
    // '7d' | '15d' | '30d' | 'never' | 'custom'
    expiryType: { type: String, default: 'never' },
    expiresAt: { type: Date, default: null },
    scans: { type: Number, default: 0 },
    style: {
      fg: { type: String, default: '#111827' },
      bg: { type: String, default: '#ffffff' },
      eyeColor: { type: String, default: '' },
      dotStyle: { type: String, default: 'rounded' },
      eyeStyle: { type: String, default: 'rounded' },
      logoData: { type: String, default: '' },
      centerText: { type: String, default: '' },
      caption: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('QrCode', qrSchema);
