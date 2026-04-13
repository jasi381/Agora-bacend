require('dotenv').config();

const required = [
  'AGORA_APP_ID',
  'AGORA_APP_CERTIFICATE',
  'AGORA_APP_KEY',
  'AGORA_CHAT_HOST',
  'JWT_SECRET',
];

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required env var: ${key}`);
  }
}

const appKey = process.env.AGORA_APP_KEY;
const [orgName, appName] = appKey.split('#');
if (!orgName || !appName) {
  throw new Error(`AGORA_APP_KEY must be in "orgName#appName" format, got: ${appKey}`);
}

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  agora: {
    appId: process.env.AGORA_APP_ID,
    appCertificate: process.env.AGORA_APP_CERTIFICATE,
    appKey,
    orgName,
    appName,
    chatHost: process.env.AGORA_CHAT_HOST,
    baseUrl: `https://${process.env.AGORA_CHAT_HOST}/${orgName}/${appName}`,
  },
};
