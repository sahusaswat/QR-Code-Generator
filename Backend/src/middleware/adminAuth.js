const jwt = require('jsonwebtoken');

/** Verifies the Bearer token issued by /api/admin/login */
module.exports = function adminAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required.' });

  try {
    const secret = process.env.JWT_SECRET || 'dev-secret-change-me';
    req.admin = jwt.verify(token, secret);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session. Please log in again.' });
  }
};
