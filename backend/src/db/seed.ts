import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PoolClient } from 'pg';
import { pool, withTransaction } from './pool';

/**
 * Seeds the database:
 *  1. reference + catalog data from database/seed/*.sql
 *  2. one admin and three demo users (passwords come from .env, never hard-coded)
 *     with profiles, allergies, products, routines, progress and appointments.
 * Running it twice is safe: existing users are skipped.
 */
const SEED_DIR = path.resolve(__dirname, '../../../database/seed');

interface DemoUser {
  fullName: string;
  email: string;
  gender: 'FEMALE' | 'MALE';
  dob: string;
  skinType: string;
  notes: string;
  concerns: [string, number][];
  allergies: string[];
  products: { name: string; status: string; rating: number | null; daysAgo: number }[];
  morning: string[];
  night: string[];
  /** overall scores, oldest first, one record every 10 days */
  scores: number[];
}

const demoUsers: DemoUser[] = [
  {
    fullName: 'Ayesha Rahman',
    email: 'ayesha@example.com',
    gender: 'FEMALE',
    dob: '2002-04-11',
    skinType: 'Combination',
    notes: 'Oily T-zone, breakouts before exams.',
    concerns: [['Acne', 4], ['Oiliness', 3], ['Dark spots', 2]],
    allergies: ['Fragrance'],
    products: [
      { name: 'Clarifying Gel Cleanser', status: 'FINISHED', rating: 2, daysAgo: 90 },
      { name: 'Gentle Foam Cleanser', status: 'CURRENT', rating: 4, daysAgo: 45 },
      { name: 'Niacinamide 10% Serum', status: 'CURRENT', rating: 5, daysAgo: 45 },
      { name: 'Mineral Shield SPF 50', status: 'CURRENT', rating: 4, daysAgo: 40 },
      { name: 'Blemish Spot Gel', status: 'PAUSED', rating: 3, daysAgo: 30 },
    ],
    morning: ['Gentle Foam Cleanser', 'Niacinamide 10% Serum', 'Oil-Free Water Gel', 'Mineral Shield SPF 50'],
    night: ['Gentle Foam Cleanser', 'Hyaluronic Water Serum', 'Blemish Spot Gel'],
    scores: [2, 2, 3, 3, 4, 4],
  },
  {
    fullName: 'Rahim Chowdhury',
    email: 'rahim@example.com',
    gender: 'MALE',
    dob: '1999-09-23',
    skinType: 'Dry',
    notes: 'Skin gets flaky in winter.',
    concerns: [['Dryness', 4], ['Uneven texture', 2]],
    allergies: ['Alcohol Denat.'],
    products: [
      { name: 'Gentle Foam Cleanser', status: 'CURRENT', rating: 5, daysAgo: 60 },
      { name: 'Barrier Repair Cream', status: 'CURRENT', rating: 5, daysAgo: 60 },
      { name: 'Hyaluronic Water Serum', status: 'CURRENT', rating: 4, daysAgo: 30 },
    ],
    morning: ['Gentle Foam Cleanser', 'Hyaluronic Water Serum', 'Mineral Shield SPF 50'],
    night: ['Gentle Foam Cleanser', 'Barrier Repair Cream'],
    scores: [2, 3, 3, 3, 4],
  },
  {
    fullName: 'Nadia Islam',
    email: 'nadia@example.com',
    gender: 'FEMALE',
    dob: '2001-01-30',
    skinType: 'Sensitive',
    notes: 'Cheeks turn red with new products.',
    concerns: [['Redness', 4], ['Sensitivity', 4]],
    allergies: ['Fragrance', 'Tea Tree Oil'],
    products: [
      { name: 'Calm Cica Moisturizer', status: 'CURRENT', rating: 5, daysAgo: 50 },
      { name: 'Redness Relief Cream', status: 'CURRENT', rating: 4, daysAgo: 25 },
      { name: 'Hydra Balance Toner', status: 'DISCONTINUED', rating: 2, daysAgo: 80 },
    ],
    morning: ['Gentle Foam Cleanser', 'Calm Cica Moisturizer', 'Mineral Shield SPF 50'],
    night: ['Gentle Foam Cleanser', 'Redness Relief Cream', 'Calm Cica Moisturizer'],
    scores: [3, 2, 3, 4],
  },
];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.startsWith('choose_')) {
    throw new Error(`Set ${name} in backend/.env before seeding.`);
  }
  return value;
}

async function insertUser(
  client: PoolClient,
  fullName: string,
  email: string,
  passwordHash: string,
  role: 'USER' | 'ADMIN',
  extra: { gender?: string; dob?: string } = {},
): Promise<number | null> {
  const res = await client.query<{ id: number }>(
    `INSERT INTO users (full_name, email, password_hash, role, gender, date_of_birth)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [fullName, email, passwordHash, role, extra.gender ?? null, extra.dob ?? null],
  );
  return res.rows[0]?.id ?? null;
}

async function seedDemoUser(client: PoolClient, u: DemoUser, userId: number, index: number) {
  await client.query(
    `INSERT INTO skin_profiles (user_id, skin_type_id, notes)
     SELECT $1, id, $3 FROM skin_types WHERE name = $2`,
    [userId, u.skinType, u.notes],
  );

  for (const [concern, severity] of u.concerns) {
    await client.query(
      `INSERT INTO user_skin_concerns (user_id, concern_id, severity)
       SELECT $1, id, $3 FROM skin_concerns WHERE name = $2`,
      [userId, concern, severity],
    );
  }

  for (const ingredient of u.allergies) {
    await client.query(
      `INSERT INTO user_allergies (user_id, ingredient_id)
       SELECT $1, id FROM ingredients WHERE name = $2`,
      [userId, ingredient],
    );
  }

  for (const p of u.products) {
    await client.query(
      `INSERT INTO user_products (user_id, product_id, start_date, end_date, status, frequency, rating)
       SELECT $1, id,
              CURRENT_DATE - $3::int,
              CASE WHEN $4 IN ('FINISHED','DISCONTINUED') THEN CURRENT_DATE - ($3::int / 3) END,
              $4, 'Daily', $5
       FROM products WHERE name = $2`,
      [userId, p.name, p.daysAgo, p.status, p.rating],
    );
  }

  const routines: [string, 'MORNING' | 'NIGHT', string[]][] = [
    ['Morning Routine', 'MORNING', u.morning],
    ['Night Routine', 'NIGHT', u.night],
  ];
  for (const [name, type, steps] of routines) {
    const r = await client.query<{ id: number }>(
      `INSERT INTO routines (user_id, name, routine_type) VALUES ($1, $2, $3) RETURNING id`,
      [userId, name, type],
    );
    for (let i = 0; i < steps.length; i++) {
      await client.query(
        `INSERT INTO routine_products (routine_id, product_id, step_order, frequency)
         SELECT $1, id, $3, 'Daily' FROM products WHERE name = $2`,
        [r.rows[0].id, steps[i], i + 1],
      );
    }
  }

  const n = u.scores.length;
  for (let i = 0; i < n; i++) {
    const score = u.scores[i];
    await client.query(
      `INSERT INTO progress_records
         (user_id, recorded_date, acne_severity, dryness_level, oiliness_level,
          redness_level, overall_condition_score, notes)
       VALUES ($1, CURRENT_DATE - $2::int, $3, $4, $5, $6, $7, $8)`,
      [
        userId,
        (n - 1 - i) * 10,
        Math.max(1, 6 - score),
        Math.max(1, 5 - score),
        Math.max(1, 5 - score),
        Math.max(1, 5 - score),
        score,
        i === n - 1 ? 'Latest check-in' : null,
      ],
    );
  }

  // One past completed visit and one upcoming request per user.
  // Times differ per user so no two appointments share a slot.
  const pastTime = ['10:00', '11:30', '14:00'][index % 3];
  const futureTime = ['10:30', '12:00', '15:30'][index % 3];
  await client.query(
    `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason, status)
     VALUES ($1, CURRENT_DATE - 20, $2, 'Routine review', 'COMPLETED')`,
    [userId, pastTime],
  );
  await client.query(
    `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason, status)
     VALUES ($1, CURRENT_DATE + $2::int, $3, $4, $5)`,
    [
      userId,
      3 + index * 2,
      futureTime,
      index === 0 ? 'Breakouts are not improving' : 'Follow-up on new routine',
      index === 1 ? 'CONFIRMED' : 'REQUESTED',
    ],
  );
}

export async function runSeed(log = console.log): Promise<void> {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@scms.local').toLowerCase();
  const adminPassword = requireEnv('SEED_ADMIN_PASSWORD');
  const demoPassword = requireEnv('SEED_DEMO_PASSWORD');

  const files = fs.readdirSync(SEED_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    await pool.query(fs.readFileSync(path.join(SEED_DIR, file), 'utf8'));
    log(`  loaded ${file}`);
  }

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const demoHash = await bcrypt.hash(demoPassword, 10);

  await withTransaction(async (client) => {
    const adminId = await insertUser(client, 'System Admin', adminEmail, adminHash, 'ADMIN');
    log(adminId ? `  created admin ${adminEmail}` : `  admin ${adminEmail} already exists`);

    for (let i = 0; i < demoUsers.length; i++) {
      const u = demoUsers[i];
      const id = await insertUser(client, u.fullName, u.email, demoHash, 'USER', {
        gender: u.gender,
        dob: u.dob,
      });
      if (id === null) {
        log(`  demo user ${u.email} already exists, skipped`);
        continue;
      }
      await seedDemoUser(client, u, id, i);
      await client.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES ($1, 'USER_REGISTERED', 'user', $1, '{"source":"seed"}')`,
        [id],
      );
      log(`  created demo user ${u.email}`);
    }
  });
}

if (require.main === module) {
  console.log('Seeding database...');
  runSeed()
    .then(() => console.log('Done.'))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
