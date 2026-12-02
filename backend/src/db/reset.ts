import { env } from '../config/env';
import { pool } from './pool';
import { runMigrations } from './migrate';
import { runSeed } from './seed';

/**
 * DEVELOPMENT ONLY: drops every table, then migrates and seeds from scratch.
 * Proves the database can be rebuilt from an empty state.
 */
export async function resetDatabase(log = console.log, seed = true): Promise<void> {
  if (env.isProduction) {
    throw new Error('db:reset is disabled when NODE_ENV=production');
  }
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  log('  dropped and recreated schema public');
  await runMigrations(log);
  if (seed) await runSeed(log);
}

if (require.main === module) {
  console.log('Resetting database...');
  resetDatabase()
    .then(() => console.log('Done.'))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
