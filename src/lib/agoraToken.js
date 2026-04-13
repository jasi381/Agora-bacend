const { ChatTokenBuilder } = require('agora-token');
const config = require('../config');

const { appId, appCertificate } = config.agora;

// App Token: used server-side to call Agora Chat REST APIs
function buildAppToken(expireSeconds = 3600) {
  return ChatTokenBuilder.buildAppToken(appId, appCertificate, expireSeconds);
}

// User Token: returned to the Android client for ChatClient.loginWithToken()
function buildUserToken(userUuid, expireSeconds = 24 * 3600) {
  return ChatTokenBuilder.buildUserToken(
    appId,
    appCertificate,
    userUuid,
    expireSeconds
  );
}

module.exports = { buildAppToken, buildUserToken };
