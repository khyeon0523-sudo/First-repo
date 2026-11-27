'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const CONFIG_PATH = path.join(ROOT, 'config.json');
const EXAMPLE_PATH = path.join(ROOT, 'config.example.json');

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(
      `config.json이 없어. config.example.json을 복사해서 config.json을 만들고 ` +
        `실제 경로로 바꿔줘. (${CONFIG_PATH})`
    );
  }
  const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
  const example = fs.existsSync(EXAMPLE_PATH)
    ? JSON.parse(fs.readFileSync(EXAMPLE_PATH, 'utf8'))
    : {};
  const config = { ...example, ...JSON.parse(raw) };
  if (!config.postingRoot) {
    throw new Error('config.json에 postingRoot가 없어.');
  }
  config.maxFoldersPerDay = config.maxFoldersPerDay || 2;
  return config;
}

module.exports = { loadConfig, ROOT };
