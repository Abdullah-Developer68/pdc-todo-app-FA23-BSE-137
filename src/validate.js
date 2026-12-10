'use strict';

const MAX_TITLE_LENGTH = 200;

/**
 * Checks a todo title sent by the browser and returns the cleaned value.
 * Throws an Error with a user friendly message when the title is not valid.
 */
function validateTitle(title) {
  if (typeof title !== 'string') {
    throw new Error('Title must be text');
  }
  const clean = title.trim();
  if (clean.length === 0) {
    throw new Error('Title cannot be empty');
  }
  if (clean.length > MAX_TITLE_LENGTH) {
    throw new Error(`Title must be at most ${MAX_TITLE_LENGTH} characters`);
  }
  return clean;
}

function parseId(value) {
  const id = Number.parseInt(value, 10);
  if (!Number.isInteger(id) || id <= 0 || String(id) !== String(value)) {
    throw new Error('Invalid todo id');
  }
  return id;
}

module.exports = { validateTitle, parseId, MAX_TITLE_LENGTH };
