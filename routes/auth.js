require('dotenv').config();
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const twilio = require('twilio');
const { v4: uuidv4 } = require('uuid');
const {
  state,
  users,
  resetTokens,
  pendingRegistrations,
  magicTokens,
  phoneRegistrationIps,
  ipSignupCount,
  saveState,
  resetAllData
} = require('../data');
const router = express.Router();

let transporterPromise;
const getTransporter = async () => {
  if (transporterPromise) return transporterPromise;

  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    transporterPromise = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  } else {
    transporterPromise = nodemailer.createTestAccount().then(account =>
      nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
          user: account.user,
          pass: account.pass
        }
      })
    );
  }

  return transporterPromise;
};

const sendEmail = async ({ to, subject, html }) => {
  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || 'Earnify <no-reply@earnify.com>',
    to,
    subject,
    html
  });
  const previewURL = nodemailer.getTestMessageUrl(info);
  if (previewURL) {
    console.log('Email preview URL:', previewURL);
  }
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return { previewURL };
  }
  return {};
};

const normalizeIp = req => req.headers['x-forwarded-for'] || req.ip;

const isValidEmail = email => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const africanCountryCodes = [
  '20','211','212','213','216','218','220','221','222','223','224','225','226','227','228','229',
  '230','231','232','233','234','235','236','237','238','239','240','241','242','243','244','245',
  '246','248','249','250','251','252','253','254','255','256','257','258','260','261','262','263',
  '264','265','266','267','268','269','27','290','291','297','298','299','240'
];

const normalizePhone = phone => (phone || '').replace(/[^\d+]/g, '');

const isValidAfricanPhone = phone => {
  const normalized = normalizePhone(phone);
  if (!normalized) return false;
  if (normalized.startsWith('0')) {
    return /^0\d{9,10}$/.test(normalized);
  }
  if (normalized.startsWith('+')) {
    const digits = normalized.slice(1);
    return africanCountryCodes.some(code => digits.startsWith(code) && digits.length >= code.length + 5 && digits.length <= code.length + 12);
  }
  return africanCountryCodes.some(code => normalized.startsWith(code) && normalized.length >= code.length + 5 && normalized.length <= code.length + 12);
};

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

const sendSms = async ({ to, message }) => {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    try {
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      const sms = await client.messages.create({
        body: message,
        from: process.env.TWILIO_FROM_NUMBER,
        to
      });
      return { sid: sms.sid };
    } catch (error) {
      console.error('Twilio SMS error:', error);
    }
  }

  console.log(`SMS preview for ${to}: ${message}`);
  return { preview: `SMS preview sent to ${to}` };
};

router.post('/send-verification', async (req, res) => {
  const { username, email, password, phone, type } = req.body;
  const ip = normalizeIp(req);

  if (!username || !password || !type) {
    return res.status(400).json({ message: 'Username, password, and registration type are required.' });
  }

  if (!['email', 'phone'].includes(type)) {
    return res.status(400).json({ message: 'Registration type must be email or phone.' });
  }

  if (state.websiteSettings.maintenanceMode) {
    return res.status(503).json({ message: 'Registration is temporarily disabled for maintenance.' });
  }

  if (!state.websiteSettings.allowRegistrations) {
    return res.status(403).json({ message: 'New registrations are currently disabled.' });
  }

  if (type === 'email') {
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (users.find(u => u.email === email)) {
      return res.status(400).json({ message: 'Email already registered.' });
    }
  }

  if (type === 'phone') {
    if (!phone || !isValidAfricanPhone(phone)) {
      return res.status(400).json({ message: 'Please enter a valid African phone number.' });
    }
    if (users.find(u => u.phone === normalizePhone(phone))) {
      return res.status(400).json({ message: 'Phone number already registered.' });
    }
    if (ipSignupCount[ip] >= 1 && phoneRegistrationIps[normalizePhone(phone)] !== ip) {
      return res.status(400).json({ message: 'Only one phone signup is allowed per IP address.' });
    }
  }

  const identifier = type === 'email' ? email : normalizePhone(phone);
  const existingPending = pendingRegistrations[identifier];
  if (existingPending && existingPending.expires > Date.now()) {
    return res.status(400).json({ message: 'A verification code was already sent. Check your inbox or phone.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const magicToken = type === 'email' ? uuidv4() : null;
  const expires = Date.now() + 15 * 60 * 1000;

  pendingRegistrations[identifier] = {
    username,
    email: email || null,
    passwordHash,
    phone: type === 'phone' ? normalizePhone(phone) : phone || null,
    ip,
    code,
    magicToken,
    expires,
    type
  };

  if (magicToken) {
    magicTokens[magicToken] = identifier;
  }

  saveState();

  if (type === 'email') {
    let message = `<p>Hello ${username},</p>`;
    message += `<p>Your Earnify verification code is <strong>${code}</strong>. Enter it on the registration page to complete signup.</p>`;
    message += `<p>Or click this magic link to verify automatically:</p>`;
    message += `<p><a href="${process.env.BASE_URL || 'http://localhost:3000'}/api/auth/magic?token=${magicToken}">Verify my account</a></p>`;
    message += `<p>This code expires in 15 minutes.</p>`;

    const emailResult = await sendEmail({
      to: email,
      subject: 'Earnify verification code',
      html: message
    });

    return res.json({
      message: 'Verification email sent.',
      previewURL: emailResult.previewURL || null
    });
  }

  const smsResult = await sendSms({
    to: normalizePhone(phone),
    message: `Your Earnify verification code is ${code}. It expires in 15 minutes.`
  });

  return res.json({
    message: 'Verification code sent to your phone.',
    previewMessage: smsResult.preview || null
  });
});

router.post('/reset-all', (req, res) => {
  resetAllData();
  res.json({ message: 'All users and pending registrations have been cleared.' });
});

router.get('/magic', async (req, res) => {
  const token = req.query.token;
  if (!token) {
    return res.status(400).send('<h1>Missing token</h1>');
  }

  const identifier = magicTokens[token];
  if (!identifier) {
    return res.status(400).send('<h1>Invalid or expired magic link</h1>');
  }

  const pending = pendingRegistrations[identifier];
  if (!pending || pending.expires < Date.now()) {
    return res.status(400).send('<h1>Verification expired. Please resend verification email.</h1>');
  }

  if (pending.email && users.find(u => u.email === pending.email)) {
    return res.send('<h1>Your email is already verified. Please <a href="/login.html">login</a>.</h1>');
  }

  if (pending.phone) {
    phoneRegistrationIps[pending.phone] = pending.ip;
    ipSignupCount[pending.ip] = (ipSignupCount[pending.ip] || 0) + 1;
  }

  const user = {
    id: uuidv4(),
    username: pending.username,
    email: pending.email,
    password: pending.passwordHash,
    phone: pending.phone,
    balance: 0,
    blocked: false,
    signInCount: 0,
    lastLogin: null,
    emailVerified: true,
    phoneVerified: Boolean(pending.phone),
    ip: pending.ip,
    createdAt: new Date().toISOString()
  };
  users.push(user);
  delete pendingRegistrations[identifier];
  delete magicTokens[token];
  saveState();
  logActivity(user.id, 'registration', 'Registered via magic link');

  return res.send('<h1>Email verified! Your account is ready. <a href="/login.html">Login</a></h1>');
});

router.post('/register', async (req, res) => {
  const { identifier, code } = req.body;
  const pending = pendingRegistrations[identifier];

  if (!pending) {
    return res.status(400).json({ message: 'No pending registration found for this identifier.' });
  }

  if (pending.expires < Date.now()) {
    delete pendingRegistrations[identifier];
    return res.status(400).json({ message: 'Verification code expired. Please request a new code.' });
  }

  if (pending.code !== code) {
    return res.status(400).json({ message: 'Invalid verification code.' });
  }

  if (pending.type === 'email' && users.find(u => u.email === pending.email)) {
    return res.status(400).json({ message: 'Email already registered.' });
  }
  if (pending.type === 'phone' && users.find(u => u.phone === pending.phone)) {
    return res.status(400).json({ message: 'Phone already registered.' });
  }

  if (pending.phone) {
    phoneRegistrationIps[pending.phone] = pending.ip;
    ipSignupCount[pending.ip] = (ipSignupCount[pending.ip] || 0) + 1;
  }

  const user = {
    id: uuidv4(),
    username: pending.username,
    email: pending.email,
    password: pending.passwordHash,
    phone: pending.phone,
    balance: 0,
    blocked: false,
    signInCount: 0,
    lastLogin: null,
    emailVerified: pending.type === 'email',
    phoneVerified: pending.type === 'phone',
    ip: pending.ip,
    createdAt: new Date().toISOString()
  };
  users.push(user);
  delete pendingRegistrations[identifier];
  saveState();
  logActivity(user.id, 'registration', `Registered with ${pending.type}`);

  res.status(201).json({ message: 'User registered successfully.' });
});

router.post('/login', async (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ message: 'Identifier and password are required.' });
  }

  let user = null;
  if (isValidEmail(identifier)) {
    user = users.find(u => u.email === identifier);
  } else {
    user = users.find(u => u.phone === normalizePhone(identifier));
  }

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  if (user.blocked) {
    return res.status(403).json({ message: 'This account has been blocked. Contact admin.' });
  }

  if ((user.email && !user.emailVerified) || (user.phone && !user.phoneVerified)) {
    return res.status(403).json({ message: 'Your account is not yet verified.' });
  }

  user.signInCount = (user.signInCount || 0) + 1;
  user.lastLogin = new Date().toISOString();
  saveState();
  logActivity(user.id, 'login', `Signed in with ${user.email ? 'email' : 'phone'}`);

  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'secretkey', { expiresIn: '1h' });
  res.json({ token, user: { id: user.id, username: user.username, email: user.email, phone: user.phone, balance: user.balance } });
});

router.post('/forgot', (req, res) => {
  const { email } = req.body;
  const user = users.find(u => u.email === email);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }
  const resetToken = uuidv4();
  resetTokens[resetToken] = { userId: user.id, expires: Date.now() + 15 * 60 * 1000 };
  saveState();
  const resetUrl = `${process.env.BASE_URL || 'http://localhost:3000'}/reset.html?token=${resetToken}`;
  sendEmail({
    to: email,
    subject: 'Earnify password reset',
    html: `<p>Click <a href="${resetUrl}">here</a> to reset your password.</p>`
  });
  res.json({ message: 'Password reset email sent' });
});

router.post('/reset', async (req, res) => {
  const { token, newPassword } = req.body;
  const record = resetTokens[token];
  if (!record || record.expires < Date.now()) {
    return res.status(400).json({ message: 'Invalid or expired reset token' });
  }
  const user = users.find(u => u.id === record.userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }
  user.password = await bcrypt.hash(newPassword, 10);
  delete resetTokens[token];
  saveState();
  res.json({ message: 'Password reset successfully' });
});

module.exports = router;