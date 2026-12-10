'use strict';

const db = require('./db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  await db.init();
  const server = createApp(db).listen(PORT, () => {
    console.log(`PDC Todo app listening on port ${PORT}`);
  });

  const shutdown = () => {
    server.close(() => db.pool.end().then(() => process.exit(0)));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
