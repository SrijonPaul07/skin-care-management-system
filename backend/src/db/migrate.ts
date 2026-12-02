import fs from 'node:fs';
import path from 'node:path';
import { pool } from './pool';

/**
 * Simple migration runner.
 * Applies every .sql file in database/migrations in name order, once.
 * Applied files are recorded in the schema_migrations table.
 * Each file runs in its own transaction, so a failing file leaves no trace.
 */
export const MIGRATIONS_DIR = path.resolve(__dirname, '../../../database/migrations');

export async function runMigrations(log = console.log): Promise<string[]> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename    VARCHAR(255) PRIMARY KEY,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const applied = new Set(
    (await pool.query<{ filename: string }>('SELECT filename FROM schema_migrations')).rows.map(
      (r) => r.filename,
    ),
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      await client.query('COMMIT');
      log(`  applied ${file}`);
      newlyApplied.push(file);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
    } finally {
      client.release();
    }
  }

  if (newlyApplied.length === 0) log('  database is already up to date');
  return newlyApplied;
}

// Run directly: npm run db:migrate
if (require.main === module) {
  console.log('Running migrations...');
  runMigrations()
    .then(() => console.log('Done.'))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
