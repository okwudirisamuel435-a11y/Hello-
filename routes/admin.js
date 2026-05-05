const express = require('express');
const jwt = require('jsonwebtoken');
const {
  state,
  users,
  transactions,
  pendingRegistrations,
  phoneRegistrationIps,
  ipSignupCount,
  saveState
} = require('../data');

const router = express.Router();
const ADMIN_USER = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'password123';
const JWT_SECRET = process.env.JWT_SECRET || 'secretkey';

const verifyAdminToken = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(403).json({ message: 'No token provided' });

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: 'Unauthorized' });
    if (decoded.role !== 'admin') return res.status(403).json({ message: 'Forbidden' });
    req.admin = decoded;
    next();
  });
};

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || username !== ADMIN_USER || password !== ADMIN_PASS) {
    return res.status(401).json({ message: 'Invalid admin credentials' });
  }

  const token = jwt.sign({ role: 'admin', username }, JWT_SECRET, { expiresIn: '2h' });
  res.json({ token });
});

router.get('/users', verifyAdminToken, (req, res) => {
  const safeUsers = users.map(user => ({
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    balance: user.balance,
    blocked: !!user.blocked,
    signInCount: user.signInCount || 0,
    lastLogin: user.lastLogin || null,
    createdAt: user.createdAt || null,
    verified: !!(user.emailVerified || user.phoneVerified),
    ip: user.ip
  }));
  res.json(safeUsers);
});

router.get('/transactions', verifyAdminToken, (req, res) => {
  res.json(transactions);
});

router.get('/activity', verifyAdminToken, (req, res) => {
  res.json(state.activityLogs || []);
});

router.get('/settings', verifyAdminToken, (req, res) => {
  res.json(state.websiteSettings || {});
});

router.post('/settings', verifyAdminToken, (req, res) => {
  const { allowRegistrations, maintenanceMode } = req.body;
  if (typeof allowRegistrations === 'boolean') {
    state.websiteSettings.allowRegistrations = allowRegistrations;
  }
  if (typeof maintenanceMode === 'boolean') {
    state.websiteSettings.maintenanceMode = maintenanceMode;
  }
  saveState();
  res.json({ message: 'Settings updated.', websiteSettings: state.websiteSettings });
});

router.post('/users/:id/block', verifyAdminToken, (req, res) => {
  const user = users.find(u => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }
  user.blocked = true;
  saveState();
  res.json({ message: 'User blocked.' });
});

router.post('/users/:id/unblock', verifyAdminToken, (req, res) => {
  const user = users.find(u => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }
  user.blocked = false;
  saveState();
  res.json({ message: 'User unblocked.' });
});

router.delete('/users/:id', verifyAdminToken, (req, res) => {
  const index = users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: 'User not found.' });
  }
  users.splice(index, 1);
  saveState();
  res.json({ message: 'User deleted.' });
});

router.get('/stats', verifyAdminToken, (req, res) => {
  const totalUsers = users.length;
  const totalTransactions = transactions.length;
  const totalDeposits = transactions.filter(tx => tx.type === 'deposit').reduce((sum, tx) => sum + tx.amount, 0);
  const totalWithdrawals = transactions.filter(tx => tx.type === 'withdraw').reduce((sum, tx) => sum + tx.amount, 0);
  const blockedUsers = users.filter(u => u.blocked).length;
  const totalSignIns = users.reduce((sum, user) => sum + (user.signInCount || 0), 0);

  res.json({
    totalUsers,
    totalTransactions,
    totalDeposits,
    totalWithdrawals,
    blockedUsers,
    totalSignIns,
    pendingRegistrations: Object.keys(pendingRegistrations).length,
    ipSignupCount,
    phoneRegistrationIps,
    websiteSettings: state.websiteSettings || {}
  });
});

module.exports = router;
