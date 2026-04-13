const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

function ensureFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify({ users: [] }, null, 2));
  }
}

function readAll() {
  ensureFile();
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
  } catch {
    return { users: [] };
  }
}

function writeAll(db) {
  ensureFile();
  fs.writeFileSync(USERS_FILE, JSON.stringify(db, null, 2));
}

function findByUsername(username) {
  const db = readAll();
  return db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
}

function createUser({ username, passwordHash, nickname }) {
  const db = readAll();
  const user = {
    id: crypto.randomUUID(),
    username,
    passwordHash,
    nickname: nickname || username,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  writeAll(db);
  return user;
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

module.exports = { findByUsername, createUser, publicUser };
