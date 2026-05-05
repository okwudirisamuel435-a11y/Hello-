const API_BASE = 'http://localhost:3000/api';

function getToken() {
  return localStorage.getItem('token');
}

function setToken(token) {
  localStorage.setItem('token', token);
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location = 'login.html';
}

function checkAuth() {
  if (!getToken()) {
    window.location = 'login.html';
  }
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizePhone = phone => (phone || '').replace(/[^\d+]/g, '');
const africanPhoneCodes = [
  '20','211','212','213','216','218','220','221','222','223','224','225','226','227','228','229',
  '230','231','232','233','234','235','236','237','238','239','240','241','242','243','244','245',
  '246','248','249','250','251','252','253','254','255','256','257','258','260','261','262','263',
  '264','265','266','267','268','269','27','290','291','297','298','299','240'
];

function isValidEmail(email) {
  return emailRegex.test(email);
}

function isValidAfricanPhone(phone) {
  const normalized = normalizePhone(phone);
  if (!normalized) return false;
  if (normalized.startsWith('0')) {
    return /^0\d{9,10}$/.test(normalized);
  }
  const digits = normalized.startsWith('+') ? normalized.slice(1) : normalized;
  return africanPhoneCodes.some(code => digits.startsWith(code) && digits.length >= code.length + 5 && digits.length <= code.length + 12);
}

function showPageMessage(message, type = 'error') {
  const box = document.getElementById('messageBox');
  if (!box) {
    alert(message);
    return;
  }
  box.textContent = message;
  box.className = `message-box ${type}`;
  box.style.display = 'block';
}

async function sendEmailVerification(event) {
  event.preventDefault();
  const username = document.getElementById('username').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const button = event.target;

  if (!username || !email || !password) {
    showPageMessage('Username, email, and password are required.');
    return;
  }

  if (!isValidEmail(email)) {
    showPageMessage('This is not a valid email address.');
    return;
  }

  // Show loading state
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Sending...';

  try {
    const response = await fetch(`${API_BASE}/auth/send-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, type: 'email' })
    });
    const data = await response.json();
    if (response.ok) {
      showPageMessage('Verification email sent. Check your inbox.', 'success');
      if (data.previewURL) {
        console.log('Email preview:', data.previewURL);
      }
      localStorage.setItem('pendingIdentifier', email);
    } else {
      showPageMessage(data.message || 'Unable to send verification email.');
      button.disabled = false;
      button.textContent = originalText;
    }
  } catch (error) {
    console.error('Error:', error);
    showPageMessage('Verification email failed to send.');
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function completeEmailRegistration(event) {
  event.preventDefault();
  const identifier = localStorage.getItem('pendingIdentifier') || document.getElementById('email').value.trim();
  const code = document.getElementById('verificationCode').value.trim();

  if (!identifier || !code) {
    showPageMessage('Email and verification code are required.');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, code })
    });
    const data = await response.json();
    if (response.ok) {
      localStorage.removeItem('pendingIdentifier');
      window.location = 'login.html';
    } else {
      showPageMessage(data.message || 'Registration failed.');
    }
  } catch (error) {
    console.error('Error:', error);
    showPageMessage('Registration failed.');
  }
}

async function sendPhoneVerification(event) {
  event.preventDefault();
  const username = document.getElementById('username').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const password = document.getElementById('password').value;
  const email = document.getElementById('email').value.trim();
  const button = event.target;

  if (!username || !phone || !password) {
    showPageMessage('Username, phone number, and password are required.');
    return;
  }

  if (!isValidAfricanPhone(phone)) {
    showPageMessage('This is not a valid African phone number. Use a Nigerian or African format.');
    return;
  }

  if (email && !isValidEmail(email)) {
    showPageMessage('The optional email address is not valid.');
    return;
  }

  // Show loading state
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Sending...';

  try {
    const response = await fetch(`${API_BASE}/auth/send-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, phone, password, email: email || null, type: 'phone' })
    });
    const data = await response.json();
    if (response.ok) {
      showPageMessage('Verification code sent to your phone.', 'success');
      if (data.previewMessage) {
        console.log('SMS preview:', data.previewMessage);
      }
      localStorage.setItem('pendingIdentifier', normalizePhone(phone));
    } else {
      showPageMessage(data.message || 'Unable to send SMS code.');
      button.disabled = false;
      button.textContent = originalText;
    }
  } catch (error) {
    console.error('Error:', error);
    showPageMessage('Failed to send SMS code.');
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function completePhoneRegistration(event) {
  event.preventDefault();
  const identifier = localStorage.getItem('pendingIdentifier') || normalizePhone(document.getElementById('phone').value.trim());
  const code = document.getElementById('verificationCode').value.trim();

  if (!identifier || !code) {
    showPageMessage('Phone number and verification code are required.');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, code })
    });
    const data = await response.json();
    if (response.ok) {
      localStorage.removeItem('pendingIdentifier');
      window.location = 'login.html';
    } else {
      showPageMessage(data.message || 'Registration failed.');
    }
  } catch (error) {
    console.error('Error:', error);
    showPageMessage('Registration failed.');
  }
}

async function completeRegistration(event) {
  event.preventDefault();
  const email = localStorage.getItem('pendingEmail') || document.getElementById('email').value.trim();
  const code = document.getElementById('verificationCode').value.trim();

  if (!email || !code) {
    alert('Email and verification code are required.');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await response.json();
    if (response.ok) {
      alert('Registration complete. Please login.');
      localStorage.removeItem('pendingEmail');
      window.location = 'login.html';
    } else {
      alert(data.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Registration failed.');
  }
}

async function login(event) {
  event.preventDefault();
  const identifier = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    const data = await response.json();
    if (response.ok) {
      setToken(data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      window.location = 'dashboard.html';
    } else {
      alert(data.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Login failed.');
  }
}

async function forgotPassword(event) {
  event.preventDefault();
  const email = document.getElementById('email').value.trim();
  if (!email) {
    alert('Enter your registered email first.');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/forgot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await response.json();
    if (response.ok) {
      alert('Password reset email sent.');
    } else {
      alert(data.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Password reset failed.');
  }
}

async function resetPassword(event) {
  event.preventDefault();
  const token = new URLSearchParams(window.location.search).get('token');
  const newPassword = document.getElementById('newPassword').value;

  if (!token) {
    alert('Reset token missing from URL.');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword })
    });
    const data = await response.json();
    if (response.ok) {
      alert('Password reset successful. Please login.');
      window.location = 'login.html';
    } else {
      alert(data.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Reset failed.');
  }
}

async function deposit(event) {
  event.preventDefault();
  const amount = document.getElementById('amount').value;
  const button = event.target;

  if (!amount || parseFloat(amount) <= 0) {
    alert('Please enter a valid amount.');
    return;
  }

  // Show loading state
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Processing...';

  try {
    const response = await fetch(`${API_BASE}/transactions/deposit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': getToken()
      },
      body: JSON.stringify({ amount })
    });
    const data = await response.json();
    if (response.ok) {
      alert('Deposit successful: $' + data.balance);
      // Clear the form
      document.getElementById('amount').value = '';
      // Update localStorage with new balance
      const user = JSON.parse(localStorage.getItem('user'));
      if (user) {
        user.balance = data.balance;
        localStorage.setItem('user', JSON.stringify(user));
      }
      // Refresh dashboard display
      loadDashboard();
      button.disabled = false;
      button.textContent = originalText;
    } else {
      alert(data.message || 'Deposit failed.');
      button.disabled = false;
      button.textContent = originalText;
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Deposit failed.');
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function withdraw(event) {
  event.preventDefault();
  const amount = document.getElementById('amount').value;
  try {
    const response = await fetch(`${API_BASE}/transactions/withdraw`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': getToken()
      },
      body: JSON.stringify({ amount })
    });
    const data = await response.json();
    if (response.ok) {
      alert('Withdrawal successful: $' + data.balance);
      loadDashboard();
    } else {
      alert(data.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Withdrawal failed.');
  }
}

async function getTransactions() {
  try {
    const response = await fetch(`${API_BASE}/transactions`, {
      headers: { 'Authorization': getToken() }
    });
    const data = await response.json();
    if (response.ok) {
      const list = document.getElementById('transactionList');
      if (list) {
        list.innerHTML = data.map(t => `<li>${t.type}: $${t.amount} on ${new Date(t.date).toLocaleDateString()}</li>`).join('');
      }
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

async function getProfile() {
  try {
    const response = await fetch(`${API_BASE}/profile`, {
      headers: { 'Authorization': getToken() }
    });
    const data = await response.json();
    if (response.ok) {
      const usernameInput = document.getElementById('username');
      const emailInput = document.getElementById('email');
      const balanceText = document.getElementById('balance');
      if (usernameInput) usernameInput.value = data.username;
      if (emailInput) emailInput.value = data.email;
      if (balanceText) balanceText.innerText = '$' + data.balance;
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

async function updateProfile(event) {
  event.preventDefault();
  const username = document.getElementById('username').value;
  const email = document.getElementById('email').value;
  try {
    const response = await fetch(`${API_BASE}/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': getToken()
      },
      body: JSON.stringify({ username, email })
    });
    const data = await response.json();
    if (response.ok) {
      alert('Profile updated.');
      localStorage.setItem('user', JSON.stringify(data.user));
    } else {
      alert(data.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Update failed.');
  }
}

async function getSuggestions() {
  try {
    const response = await fetch(`${API_BASE}/earning/suggestions`, {
      headers: { 'Authorization': getToken() }
    });
    const data = await response.json();
    if (response.ok) {
      const list = document.getElementById('suggestionsList');
      if (list) {
        list.innerHTML = data.map(s => `<li><strong>${s.title}</strong>: ${s.description}</li>`).join('');
      }
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

function updateDashboardUser(user) {
  const welcome = document.getElementById('welcome');
  const balance = document.getElementById('balance');
  if (welcome) welcome.innerText = `Welcome, ${user.username}!`;
  if (balance) balance.innerText = '$' + user.balance;
}

async function loadDashboard() {
  try {
    // Fetch fresh profile data from backend
    const response = await fetch(`${API_BASE}/profile`, {
      headers: { 'Authorization': getToken() }
    });
    if (response.ok) {
      const user = await response.json();
      localStorage.setItem('user', JSON.stringify(user));
      updateDashboardUser(user);
    } else {
      // Fallback to localStorage
      const user = JSON.parse(localStorage.getItem('user'));
      if (user) updateDashboardUser(user);
    }
  } catch (error) {
    console.error('Error fetching profile:', error);
    // Fallback to localStorage
    const user = JSON.parse(localStorage.getItem('user'));
    if (user) updateDashboardUser(user);
  }
  getTransactions();
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.location.pathname.endsWith('login.html')) {
    const emailInput = document.getElementById('email');
    if (emailInput) emailInput.focus();
  }

  if (window.location.pathname.endsWith('dashboard.html')) {
    checkAuth();
    loadDashboard();
  }

  if (window.location.pathname.endsWith('profile.html')) {
    checkAuth();
    getProfile();
  }

  if (window.location.pathname.endsWith('earning_suggestions.html')) {
    checkAuth();
    getSuggestions();
  }

  if (window.location.pathname.endsWith('reset.html')) {
    const token = getQueryParam('token');
    if (!token) {
      alert('Password reset token is missing.');
      window.location = 'login.html';
    }
  }
});