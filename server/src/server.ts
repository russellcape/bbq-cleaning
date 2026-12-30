import { createApp } from './app.ts';
import { connect } from './db/client.ts';

const PORT = Number(process.env.PORT) || 3000;
// Only reachable from this computer unless HOST is set.
const HOST = process.env.HOST || '127.0.0.1';

const { db } = connect(process.env.DATABASE_URL);

createApp(db).listen(PORT, HOST, (err) => {
  if (err) {
    console.error(`Could not start the server: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running at http://${HOST}:${PORT}`);
});
