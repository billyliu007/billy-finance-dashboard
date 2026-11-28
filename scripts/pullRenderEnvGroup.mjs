#!/usr/bin/env node
// Pull selected secrets from a Render env group into a local .env file.
// Values are written to the file only — never printed.
//
// Usage:
//   RENDER_API_KEY=<token> node scripts/pullRenderEnvGroup.mjs [--group netpulse-secrets] [--env-file backend/.env] [--keys A,B]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const API = 'https://api.render.com/v1';
const DEFAULT_KEYS = [
  'GOOGLE_OAUTH_CLIENT_ID',
  'GOOGLE_OAUTH_CLIENT_SECRET',
  'APPLE_CLIENT_ID',
  'APPLE_CLIENT_SECRET',
  'FINNHUB_API_KEY',
  'SNAPSHOT_CRON_TOKEN',
  'API_TOKEN_PEPPER',
];

const arg = (flag, def) => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? def : String(process.argv[i + 1] || '').trim();
};

const token = process.env.RENDER_API_KEY;
if (!token) {
  console.error('Set RENDER_API_KEY (Render dashboard → Account Settings → API Keys).');
  process.exit(1);
}
const groupName = arg('--group', 'netpulse-secrets');
const envFile = resolve(arg('--env-file', 'backend/.env'));
const keys = arg('--keys', DEFAULT_KEYS.join(',')).split(',').map((k) => k.trim()).filter(Boolean);

async function get(path) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Render API ${path} → HTTP ${res.status}`);
  return res.json();
}

const list = await get(`/env-groups?name=${encodeURIComponent(groupName)}&limit=100`);
const groups = (Array.isArray(list) ? list : []).map((x) => x.envGroup || x);
const group = groups.find((g) => g.name === groupName);
if (!group) {
  console.error(`Env group "${groupName}" not found. Available: ${groups.map((g) => g.name).join(', ') || '(none)'}`);
  process.exit(1);
}
const detail = await get(`/env-groups/${group.id}`);
const vars = (detail.envVars || detail.envGroup?.envVars || []).map((v) => v.envVar || v);
const remote = Object.fromEntries(vars.map((v) => [v.key, v.value]));

let text = readFileSync(envFile, 'utf8');
const updated = [];
const missing = [];
for (const key of keys) {
  const value = remote[key];
  if (value === undefined || value === null || value === '') {
    missing.push(key);
    continue;
  }
  const line = `${key}=${value}`;
  const re = new RegExp(`^#?\\s*${key}=.*$`, 'm');
  text = re.test(text) ? text.replace(re, () => line) : `${text.replace(/\n?$/, '\n')}${line}\n`;
  updated.push(key);
}
writeFileSync(envFile, text);
console.log(`Updated in ${envFile}: ${updated.join(', ') || '(none)'}`);
if (missing.length) console.log(`Not found in group "${groupName}": ${missing.join(', ')}`);
