const express = require('express');
const jwt = require('jsonwebtoken');
const { users, state, saveState } = require('../data');
const { v4: uuidv4 } = require('uuid');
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

// Get profile
router.get('/', verifyToken, (req, res) => {
  const user = users.find(u => u.id === req.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ id: user.id, username: user.username, email: user.email, balance: user.balance });
});

// Update profile
router.put('/', verifyToken, (req, res) => {
  const { username, email } = req.body;
  const user = users.find(u => u.id === req.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  user.username = username || user.username;
  user.email = email || user.email;
  logActivity(req.userId, 'profile_update', 'Updated profile details');
  saveState();
  res.json({ message: 'Profile updated', user: { id: user.id, username: user.username, email: user.email, balance: user.balance } });
});

module.exports = router;