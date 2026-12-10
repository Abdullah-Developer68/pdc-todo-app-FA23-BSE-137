'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { validateTitle, parseId, MAX_TITLE_LENGTH } = require('../src/validate');

test('validateTitle trims whitespace', () => {
  assert.strictEqual(validateTitle('  Buy milk  '), 'Buy milk');
});

test('validateTitle rejects empty and non-text titles', () => {
  assert.throws(() => validateTitle('   '), /cannot be empty/);
  assert.throws(() => validateTitle(undefined), /must be text/);
  assert.throws(() => validateTitle(42), /must be text/);
});

test('validateTitle rejects titles that are too long', () => {
  assert.throws(() => validateTitle('x'.repeat(MAX_TITLE_LENGTH + 1)), /at most/);
  assert.strictEqual(validateTitle('x'.repeat(MAX_TITLE_LENGTH)).length, MAX_TITLE_LENGTH);
});

test('parseId accepts positive integers only', () => {
  assert.strictEqual(parseId('7'), 7);
  for (const bad of ['0', '-1', 'abc', '1.5', '12abc']) {
    assert.throws(() => parseId(bad), /Invalid todo id/);
  }
});
