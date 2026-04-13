const axios = require('axios');
const config = require('../config');
const { buildAppToken } = require('./agoraToken');

const client = axios.create({
  baseURL: config.agora.baseUrl,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// Simple in-memory cache for the App Token (regenerate before expiry)
let cached = { token: null, expiresAt: 0 };

function getAppToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cached.token && cached.expiresAt - now > 60) {
    return cached.token;
  }
  const ttl = 3600;
  const token = buildAppToken(ttl);
  cached = { token, expiresAt: now + ttl };
  return token;
}

function authHeaders() {
  return { Authorization: `Bearer ${getAppToken()}` };
}

// Register a single user on Agora's chat server
async function registerUser({ username, password, nickname }) {
  const body = [{ username, password, nickname }];
  const { data } = await client.post('/users', body, { headers: authHeaders() });
  return data;
}

// Fetch user info (useful to check if user already exists)
async function getUser(username) {
  const { data } = await client.get(`/users/${encodeURIComponent(username)}`, {
    headers: authHeaders(),
  });
  return data;
}

module.exports = { registerUser, getUser, getAppToken };
