const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();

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

// Get earning suggestions
router.get('/suggestions', verifyToken, (req, res) => {
  const suggestions = [
    { id: 1, title: 'Invest in Stocks', description: 'Start with index funds for long-term growth.' },
    { id: 2, title: 'Freelance Work', description: 'Use your skills to earn extra income online.' },
    { id: 3, title: 'Start a Side Business', description: 'Turn your hobby into a profitable venture.' }
  ];
  res.json(suggestions);
});

module.exports = router;