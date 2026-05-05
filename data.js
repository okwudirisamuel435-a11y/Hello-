const fs = require('fs');
const path = require('path');

const storagePath = path.join(__dirname, 'data.json');

const initialState = {
  users: [],
  transactions: [],
  resetTokens: {},
  verificationCodes: {},
  magicTokens: {},
  pendingRegistrations: {},
  phoneRegistrationIps: {},
  ipSignupCount: {},
  activityLogs: [],
  websiteSettings: {
    allowRegistrations: true,
    maintenanceMode: false
  }
};

let state = initialState;

const loadState = () => {
  try {
    if (fs.existsSync(storagePath)) {
      const raw = fs.readFileSync(storagePath, 'utf8');
      const loaded = JSON.parse(raw);
      state = { ...initialState, ...loaded };
    } else {
      saveState();
    }
  } catch (error) {
    console.error('Failed to load storage:', error);
    state = initialState;
    saveState();
  }
};

const saveState = () => {
  try {
    fs.writeFileSync(storagePath, JSON.stringify(state, null, 2), 'utf8');
  } catch (error) {
    console.error('Failed to save storage:', error);
  }
};

const resetAllData = () => {
  Object.keys(initialState).forEach(key => {
    state[key] = JSON.parse(JSON.stringify(initialState[key]));
  });
  saveState();
};

loadState();

module.exports = {
  state,
  users: state.users,
  transactions: state.transactions,
  resetTokens: state.resetTokens,
  verificationCodes: state.verificationCodes,
  magicTokens: state.magicTokens,
  pendingRegistrations: state.pendingRegistrations,
  phoneRegistrationIps: state.phoneRegistrationIps,
  ipSignupCount: state.ipSignupCount,
  saveState,
  resetAllData
};