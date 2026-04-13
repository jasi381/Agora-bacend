const express = require('express');
const config = require('../config');
const { buildUserToken, buildAppToken } = require('../lib/agoraToken');
const { getUser } = require('../lib/agoraChatClient');
const { requireAuth } = require('../lib/jwt');

const router = express.Router();

const CHAT_TOKEN_TTL = 24 * 3600;

// POST /chat/refresh-token  (authenticated)
// Re-issues a fresh Agora user token for the currently signed-in user.
router.post('/refresh-token', requireAuth, (req, res) => {
  const username = req.user.username;
  res.json({
    success: true,
    chat: {
      appKey: config.agora.appKey,
      userId: username,
      userToken: buildUserToken(username, CHAT_TOKEN_TTL),
      expiresInSeconds: CHAT_TOKEN_TTL,
    },
  });
});

// GET /chat/users/:username — look up a user on Agora (debug helper)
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
