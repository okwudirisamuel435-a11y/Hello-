const express = require('express');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { users, transactions, state, saveState } = require('../data');
const router = express.Router();

const logActivity = (userId, action, details) => {
  state.activityLogs.push({
    id: uuidv4(),
    userId,
    action,
    details,
    timestamp: new Date().toISOString()
  });
  saveState();
};

// Middleware to verify token
const verifyToken = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(403).json({ message: 'No token provided' });
  jwt.verify(token, 'secretkey', (err, decoded) => {
    if (err) return res.status(401).json({ message: 'Unauthorized' });
    req.userId = decoded.id;
    next();
  });
};

// Deposit
router.post('/deposit', verifyToken, (req, res) => {
  const { amount } = req.body;
  const user = users.find(u => u.id === req.userId);
  user.balance += parseFloat(amount);
  transactions.push({ id: uuidv4(), userId: req.userId, type: 'deposit', amount: parseFloat(amount), date: new Date() });
  logActivity(req.userId, 'deposit', `Deposited $${parseFloat(amount).toFixed(2)}`);
  saveState();
  res.json({ message: 'Deposit successful', balance: user.balance });
});

// Withdraw
router.post('/withdraw', verifyToken, (req, res) => {
  const { amount } = req.body;
  const user = users.find(u => u.id === req.userId);
  if (user.balance < parseFloat(amount)) {
    return res.status(400).json({ message: 'Insufficient balance' });
  }
  user.balance -= parseFloat(amount);
  transactions.push({ id: uuidv4(), userId: req.userId, type: 'withdraw', amount: parseFloat(amount), date: new Date() });
  logActivity(req.userId, 'withdraw', `Withdrew $${parseFloat(amount).toFixed(2)}`);
  saveState();
  res.json({ message: 'Withdrawal successful', balance: user.balance });
});

// Get transactions
router.get('/', verifyToken, (req, res) => {
  const userTransactions = transactions.filter(t => t.userId === req.userId);
  res.json(userTransactions);
});

module.exports = router;