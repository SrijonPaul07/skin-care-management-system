import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

// Validate environment variables once at startup so a missing value
// fails loudly instead of causing confusing errors later.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_SSL: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  TEST_DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`Invalid environment configuration:\n${problems.join('\n')}`);
  console.error('Copy backend/.env.example to backend/.env and fill in the values.');
  process.exit(1);
}

const values = parsed.data;

// Tests always run against the separate test database.
if (values.NODE_ENV === 'test') {
  if (!values.TEST_DATABASE_URL) {
    console.error('TEST_DATABASE_URL is required to run tests.');
    process.exit(1);
  }
  values.DATABASE_URL = values.TEST_DATABASE_URL;
}

export const env = {
  ...values,
  isProduction: values.NODE_ENV === 'production',
  // FRONTEND_URL may list several origins separated by commas.
  corsOrigins: values.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean),
};
