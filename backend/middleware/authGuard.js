const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');

module.exports = (req, res, next) => {
  const match = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '');
  if (!match) return res.status(401).json({ success: false, message: 'Bearer token required' });
  try {
    const { id, role } = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
    req.user = { id, role };
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
  next();
};
