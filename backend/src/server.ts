import { app } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseHealth, closeDatabase } from './config/prisma.js';

export const server = app.listen(env.PORT, '0.0.0.0', async () => {
  console.log(`🚀 知趣 ZHIQ API listening on http://0.0.0.0:${env.PORT} (${env.NODE_ENV})`);
  const db = await checkDatabaseHealth();
  console.log(
    db.connected
      ? `[DATABASE] zhiq_local connected (${db.latencyMs}ms)`
      : `[DATABASE] connection unavailable`
  );
});

process.on('SIGTERM', async () => {
  server.close();
  await closeDatabase();
  process.exit(0);
});
