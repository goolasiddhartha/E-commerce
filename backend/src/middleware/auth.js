const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function protect(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized('Not authorized, no token');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw ApiError.unauthorized('Not authorized, invalid or expired token');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Not authorized, user no longer exists');
  req.user = user;
  next();
}

async function optionalAuth(req, res, next) {
  if (!req.headers.authorization) return next();
  try {
    await protect(req, res, () => {});
  } catch {
    req.user = undefined;
  }
  next();
}

function admin(req, _res, next) {
  if (req.user?.role !== 'admin') throw ApiError.forbidden('Admin access required');
  next();
}

module.exports = { protect, optionalAuth, admin, signToken };
