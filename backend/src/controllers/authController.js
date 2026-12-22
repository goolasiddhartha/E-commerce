const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../middleware/auth');

async function register(req, res) {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');
  const user = await User.create({ name, email, password });
  res.status(201).json({ user, token: signToken(user) });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw ApiError.unauthorized('Invalid email or password');
  res.json({ user, token: signToken(user) });
}

async function me(req, res) {
  res.json({ user: req.user });
}

async function updateMe(req, res) {
  const { name, email, currentPassword, newPassword, shippingAddress } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (email && email !== user.email) {
    if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');
    user.email = email;
  }
  if (name) user.name = name;
  if (shippingAddress) user.shippingAddress = shippingAddress;
  if (newPassword) {
    if (!(await user.matchPassword(currentPassword))) throw ApiError.badRequest('Current password is incorrect');
    user.password = newPassword;
  }

  await user.save();
  res.json({ user, token: signToken(user) });
}

module.exports = { register, login, me, updateMe };
