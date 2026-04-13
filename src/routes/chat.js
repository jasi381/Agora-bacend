const express = require('express');
const config = require('../config');
const { buildUserToken, buildAppToken } = require('../lib/agoraToken');
const { registerUser, getUser } = require('../lib/agoraChatClient');

const router = express.Router();

// POST /chat/register
// Body: { username, password, nickname? }
// Registers the user on Agora and returns a ready-to-use user token.
router.post('/register', async (req, res) => {
  const { username, password, nickname } = req.body || {};
  if (!username || !password) {
    return res
      .status(400)
      .json({ success: false, error: 'username and password are required' });
  }

  try {
    const result = await registerUser({
      username,
      password,
      nickname: nickname || username,
    });

    const userToken = buildUserToken(username);

    return res.json({
      success: true,
      appKey: config.agora.appKey,
      user: result.entities?.[0] || null,
      userToken,
      expiresInSeconds: 24 * 3600,
    });
  } catch (err) {
    const status = err.response?.status || 500;
    const data = err.response?.data || { message: err.message };
    return res.status(status).json({ success: false, error: data });
  }
});

// POST /chat/token
// Body: { username }
// Issues a fresh user token for an already-registered user.
router.post('/token', (req, res) => {
  const { username } = req.body || {};
  if (!username) {
    return res.status(400).json({ success: false, error: 'username is required' });
  }
  const userToken = buildUserToken(username);
  res.json({
    success: true,
    appKey: config.agora.appKey,
    userToken,
    expiresInSeconds: 24 * 3600,
  });
});

// GET /chat/users/:username — look up a user on Agora
router.get('/users/:username', async (req, res) => {
  try {
    const data = await getUser(req.params.username);
    res.json({ success: true, data });
  } catch (err) {
    const status = err.response?.status || 500;
    const data = err.response?.data || { message: err.message };
    res.status(status).json({ success: false, error: data });
  }
});

// GET /chat/app-token — debug helper, returns a freshly minted server App Token
router.get('/app-token', (_req, res) => {
  res.json({ success: true, appToken: buildAppToken(3600), expiresInSeconds: 3600 });
});

module.exports = router;
