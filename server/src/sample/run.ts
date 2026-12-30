import { connect } from '../db/client.ts';
import { uploadDir } from '../uploadDir.ts';
import { addSampleData, clearSampleData, NotEmptyError } from './sample.ts';

const action = process.argv[2];
if (action !== 'add' && action !== 'clear') {
  console.error('Use "npm run sample:add" or "npm run sample:clear".');
  process.exit(1);
}

const { pool, db } = connect(process.env.DATABASE_URL);
try {
  if (action === 'add') {
    console.log(`Added ${await addSampleData(db, uploadDir)} sample customers.`);
  } else {
    const removed = await clearSampleData(db, uploadDir);
    console.log(removed ? `Removed ${removed} sample customers.` : 'There was no sample data.');
  }
} catch (err) {
  if (!(err instanceof NotEmptyError)) throw err;
  console.error('Nothing was added: the database already has requests.');
  console.error('To start the sample data over, run "npm run sample:clear" first.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
