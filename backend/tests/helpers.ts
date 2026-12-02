import request from 'supertest';
import { createApp } from '../src/app';

export const app = createApp();

export const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL || 'admin@scms.local').toLowerCase();
export const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD as string;
export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD as string;

/** A supertest agent that keeps the login cookie between requests. */
export async function loginAs(email: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.body.message}`);
  return agent;
}

export const loginAdmin = () => loginAs(ADMIN_EMAIL, ADMIN_PASSWORD);
export const loginAyesha = () => loginAs('ayesha@example.com', DEMO_PASSWORD);

let counter = 0;
/** Registers a brand-new user and returns a logged-in agent. */
export async function newUser() {
  counter += 1;
  const agent = request.agent(app);
  const email = `test${Date.now()}${counter}@example.com`;
  const res = await agent
    .post('/api/auth/register')
    .send({ full_name: 'Test User', email, password: 'Passw0rd!' });
  if (res.status !== 201) throw new Error(`Register failed: ${res.body.message}`);
  return { agent, email, id: res.body.data.user.id as number };
}

/** A future weekday date as YYYY-MM-DD. */
export function futureDate(daysAhead: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}
