const express = require('express');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { sign } = require('../lib/jwt');
const { findByUsername, createUser, publicUser } = require('../lib/userStore');
const { buildUserToken } = require('../lib/agoraToken');
const { registerUser } = require('../lib/agoraChatClient');

const router = express.Router();

const USERNAME_RE = /^[a-zA-Z0-9_-]{3,32}$/;
const CHAT_TOKEN_TTL = 24 * 3600;

function buildChatPayload(username) {
  return {
    appKey: config.agora.appKey,
    userId: username,
    userToken: buildUserToken(username, CHAT_TOKEN_TTL),
    expiresInSeconds: CHAT_TOKEN_TTL,
  };
}

// POST /auth/signup
// Body: { username, password, nickname? }
// 1. Validates + checks local store
// 2. Registers the user on Agora Chat (REST /users)
// 3. Persists hashed password locally
// 4. Returns app JWT + Agora chat credentials in one response
router.post('/signup', async (req, res) => {
  const { username, password, nickname } = req.body || {};

  if (!username || !password) {
    return res
      .status(400)
      .json({ success: false, error: 'username and password are required' });
  }
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({
      success: false,
      error: 'username must be 3-32 chars, alphanumeric / _ / - only',
    });
  }
  if (password.length < 6) {
    return res
      .status(400)
      .json({ success: false, error: 'password must be at least 6 characters' });
  }

  if (findByUsername(username)) {
    return res.status(409).json({ success: false, error: 'username already taken' });
  }

  // 1. Register on Agora first. If Agora says the user already exists we treat it as OK.
  try {
    await registerUser({ username, password, nickname: nickname || username });
  } catch (err) {
    const status = err.response?.status;
    const body = err.response?.data;
    const alreadyExists =
      status === 400 &&
      typeof body?.error_description === 'string' &&
      /exists/i.test(body.error_description);

    if (!alreadyExists) {
      return res.status(status || 500).json({
        success: false,
        error: body || { message: err.message },
        hint: 'Agora registration failed',
      });
    }
  }

  // 2. Persist locally
  const passwordHash = await bcrypt.hash(password, 10);
  const user = createUser({ username, passwordHash, nickname });

  // 3. Issue app JWT + Agora chat credentials
  const authToken = sign({ sub: user.id, username: user.username });
  return res.status(201).json({
    success: true,
    user: publicUser(user),
    authToken,
    chat: buildChatPayload(user.username),
  });
});

// POST /auth/signin
// Body: { username, password }
// Verifies local credentials, then issues a fresh Agora user token + app JWT.
router.post('/signin', async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res
      .status(400)
      .json({ success: false, error: 'username and password are required' });
  }

  const user = findByUsername(username);
  if (!user) {
    return res.status(401).json({ success: false, error: 'invalid credentials' });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ success: false, error: 'invalid credentials' });
  }

  const authToken = sign({ sub: user.id, username: user.username });
  return res.json({
    success: true,
    user: publicUser(user),
    authToken,
    chat: buildChatPayload(user.username),
  });
});

module.exports = router;
