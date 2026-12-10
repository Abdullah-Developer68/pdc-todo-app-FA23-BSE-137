'use strict';

const { Pool } = require('pg');

// Connection settings come from the standard PGHOST, PGPORT, PGUSER,
// PGPASSWORD and PGDATABASE environment variables set on the container.
const pool = new Pool({ max: 5 });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function init(retries = 30) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS todos (
          id          SERIAL PRIMARY KEY,
          title       VARCHAR(200) NOT NULL,
          done        BOOLEAN      NOT NULL DEFAULT FALSE,
          created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
        )`);
      console.log('Connected to PostgreSQL, todos table is ready');
      return;
    } catch (err) {
      console.log(`Database not ready (attempt ${attempt}/${retries}): ${err.message}`);
      await sleep(2000);
    }
  }
  throw new Error('Could not connect to the database');
}

async function listTodos() {
  const { rows } = await pool.query(
    'SELECT id, title, done, created_at FROM todos ORDER BY id');
  return rows;
}

async function createTodo(title) {
  const { rows } = await pool.query(
    'INSERT INTO todos (title) VALUES ($1) RETURNING id, title, done, created_at', [title]);
  return rows[0];
}

async function setDone(id, done) {
  const { rows } = await pool.query(
    'UPDATE todos SET done = $2 WHERE id = $1 RETURNING id, title, done, created_at', [id, done]);
  return rows[0] || null;
}

async function deleteTodo(id) {
  const { rowCount } = await pool.query('DELETE FROM todos WHERE id = $1', [id]);
  return rowCount > 0;
}

async function serverInfo() {
  const { rows } = await pool.query(
    "SELECT current_setting('server_version') AS version, current_database() AS database");
  return rows[0];
}

module.exports = { init, listTodos, createTodo, setDone, deleteTodo, serverInfo, pool };
