import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'chatter_super_secret_jwt_key_2026';

export function authenticateJwt(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Missing Authorization header' });
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (_err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

export const verifyToken = authenticateJwt;
export default authenticateJwt;
