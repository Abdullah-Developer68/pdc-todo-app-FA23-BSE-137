'use strict';

const path = require('path');
const fs = require('fs');
const express = require('express');
const { validateTitle, parseId } = require('./validate');

function readBuildInfo() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build-info.json'), 'utf8'));
  } catch {
    return { version: 'dev', buildNumber: 'local' };
  }
}

function createApp(db) {
  const app = express();
  const buildInfo = readBuildInfo();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', async (req, res) => {
    try {
      const info = await db.serverInfo();
      res.json({
        status: 'ok',
        database: 'connected',
        postgres: info.version,
        dbName: info.database,
        build: buildInfo,
      });
    } catch (err) {
      res.status(503).json({ status: 'error', database: 'unreachable', error: err.message });
    }
  });

  app.get('/api/todos', async (req, res, next) => {
    try {
      res.json(await db.listTodos());
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/todos', async (req, res, next) => {
    let title;
    try {
      title = validateTitle(req.body && req.body.title);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    try {
      res.status(201).json(await db.createTodo(title));
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/todos/:id', async (req, res, next) => {
    let id;
    try {
      id = parseId(req.params.id);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    if (typeof (req.body && req.body.done) !== 'boolean') {
      return res.status(400).json({ error: 'done must be true or false' });
    }
    try {
      const todo = await db.setDone(id, req.body.done);
      if (!todo) {
        return res.status(404).json({ error: 'Todo not found' });
      }
      res.json(todo);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/todos/:id', async (req, res, next) => {
    let id;
    try {
      id = parseId(req.params.id);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    try {
      const deleted = await db.deleteTodo(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Todo not found' });
      }
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
