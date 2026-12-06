const UNIT_MS = {
  seconds: 1000,
  minutes: 60 * 1000,
  hours: 60 * 60 * 1000,
  days: 24 * 60 * 60 * 1000,
  weeks: 7 * 24 * 60 * 60 * 1000,
  months: 30 * 24 * 60 * 60 * 1000, // approximated as 30 days
};

const PRESETS = {
  '7d': 7 * UNIT_MS.days,
  '15d': 15 * UNIT_MS.days,
  '30d': 30 * UNIT_MS.days,
};

/**
 * Computes an expiry Date from the request payload.
 * payload: { type: '7d'|'15d'|'30d'|'never'|'custom', amount?: number, unit?: string }
 * Returns { expiresAt: Date|null, error?: string }
 */
function computeExpiry(payload = {}) {
  const { type } = payload;

  if (!type || type === 'never') return { expiresAt: null };
  if (type === 'custom') {
    const amount = Number(payload.amount);
    const unit = String(payload.unit || '');
    if (!Number.isFinite(amount) || amount <= 0) return { error: 'Custom expiry amount must be a positive number.' };
    if (amount > 100000) return { error: 'Custom expiry amount is too large.' };
    if (!UNIT_MS[unit]) return { error: 'Invalid expiry unit.' };
    return { expiresAt: new Date(Date.now() + amount * UNIT_MS[unit]) };
  }

  if (PRESETS[type]) return { expiresAt: new Date(Date.now() + PRESETS[type]) };
  return { error: 'Invalid expiry type.' };
}

module.exports = { computeExpiry, UNIT_MS };
