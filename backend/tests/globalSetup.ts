// Runs once before all tests: rebuild the TEST database from empty
// (drop schema -> all migrations -> seed). Also proves migrations work from scratch.
export default async function setup() {
  process.env.NODE_ENV = 'test';
  const { resetDatabase } = await import('../src/db/reset');
  const { pool } = await import('../src/db/pool');
  await resetDatabase(() => {});
  await pool.end();
}
