'use strict';

const fs = require('fs');
const path = require('path');

const STATE_FILENAME = '.draft-state.json';

const STEPS = [
  'guard-installed',
  'title-set',
  'body-typed',
  'photos-uploaded',
  'thumbnail-set',
  'tags-set',
  'temp-saved',
  'verified',
];

function statePath(folderPath) {
  return path.join(folderPath, STATE_FILENAME);
}

function loadState(folderPath) {
  const p = statePath(folderPath);
  if (!fs.existsSync(p)) {
    return { completedSteps: [], updatedAt: null };
  }
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    return { completedSteps: [], updatedAt: null };
  }
}

function markStepDone(folderPath, step) {
  if (!STEPS.includes(step)) {
    throw new Error(`알 수 없는 단계: ${step}`);
  }
  const state = loadState(folderPath);
  if (!state.completedSteps.includes(step)) {
    state.completedSteps.push(step);
  }
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(statePath(folderPath), JSON.stringify(state, null, 2), 'utf8');
  return state;
}

function isStepDone(folderPath, step) {
  return loadState(folderPath).completedSteps.includes(step);
}

function describeProgress(folderPath) {
  const state = loadState(folderPath);
  const done = state.completedSteps || [];
  const remaining = STEPS.filter((s) => !done.includes(s));
  return {
    done,
    remaining,
    finished: remaining.length === 0,
    updatedAt: state.updatedAt,
  };
}

module.exports = { STEPS, loadState, markStepDone, isStepDone, describeProgress, statePath };
