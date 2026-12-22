const env = require('./config/env');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');

async function start() {
  await connectDB(env.mongoUri);
  console.log(`MongoDB connected: ${env.mongoUri.replace(/\/\/[^@]*@/, '//***@')}`);

  const server = app.listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
