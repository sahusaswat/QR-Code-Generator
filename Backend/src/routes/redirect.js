const express = require('express');
const QrCode = require('../models/QrCode');

const router = express.Router();

function page(title, message, hint) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${title} - QRFly</title>
<style>
  :root { color-scheme: light dark; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    font-family: "Inter", "Segoe UI", system-ui, sans-serif;
    background: #f7f8fa; color: #0f172a;
  }
  @media (prefers-color-scheme: dark) {
    body { background: #0b0f1a; color: #e6eaf2; }
    .card { background: #111726 !important; border-color: #232c40 !important; }
  }
  .card {
    max-width: 420px; margin: 24px; padding: 40px 36px; text-align: center;
    background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;
    box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
  }
  .mark {
    width: 44px; height: 44px; margin: 0 auto 20px; border-radius: 12px;
    background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff;
    display: grid; place-items: center; font-weight: 800; font-size: 18px;
  }
  h1 { font-size: 22px; margin: 0 0 8px; }
  p { font-size: 15px; line-height: 1.6; opacity: 0.75; margin: 0; }
  .hint { margin-top: 18px; font-size: 13px; opacity: 0.55; }
</style>
</head>
<body>
  <div class="card">
    <div class="mark">Q</div>
    <h1>${title}</h1>
    <p>${message}</p>
    ${hint ? `<p class="hint">${hint}</p>` : ''}
  </div>
</body>
</html>`;
}

/** GET /r/:id - redirect to the target, or show a friendly expired/not-found page */
router.get('/r/:id', async (req, res) => {
  try {
    const doc = await QrCode.findOne({ shortId: String(req.params.id) });

    if (!doc) {
      return res
        .status(404)
        .send(page('QR code not found', 'This QR code does not exist or was removed.', 'If you believe this is a mistake, contact the person who shared it.'));
    }

    if (doc.expiresAt && doc.expiresAt.getTime() <= Date.now()) {
      return res
        .status(410)
        .send(
          page(
            'This QR code has expired',
            'The link behind this QR code is no longer active because its expiry time has passed.',
            `It expired on ${doc.expiresAt.toUTCString()}.`
          )
        );
    }

    await QrCode.updateOne({ _id: doc._id }, { $inc: { scans: 1 } });
    res.redirect(302, doc.targetUrl);
  } catch (err) {
    console.error('[redirect] failed:', err.message);
    res.status(500).send(page('Something went wrong', 'An unexpected error occurred. Please try again.'));
  }
});

module.exports = router;
