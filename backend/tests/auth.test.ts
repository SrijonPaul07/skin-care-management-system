import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool';
import { app, loginAdmin, loginAyesha, newUser } from './helpers';

afterAll(() => pool.end());

describe('Registration', () => {
  it('creates an account, hashes the password and logs the user in', async () => {
    const email = `NewPerson${Date.now()}@Example.com`;
    const res = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'New Person', email, password: 'Secret123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(email.toLowerCase());
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(res.headers['set-cookie']?.[0]).toMatch(/scms_token=.*HttpOnly/);

    const row = await pool.query('SELECT password_hash FROM users WHERE email = $1', [email.toLowerCase()]);
    expect(row.rows[0].password_hash).toMatch(/^\$2[aby]\$/); // bcrypt hash, not plaintext
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Copy', email: 'ayesha@example.com', password: 'Secret123' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists/);
  });

  it('rejects a weak password and an invalid email with 400', async () => {
    const weak = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Weak', email: 'weak@example.com', password: 'short' });
    expect(weak.status).toBe(400);

    const badEmail = await request(app)
      .post('/api/auth/register')
      .send({ full_name: 'Bad', email: 'not-an-email', password: 'Secret123' });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.message).toMatch(/email/);
  });
});

describe('Login', () => {
  it('logs in with correct credentials', async () => {
    const agent = await loginAyesha();
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('ayesha@example.com');
  });

  it('rejects a wrong password with the same message as an unknown email', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'ayesha@example.com', password: 'nope1234' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'nope1234' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('logout clears the cookie', async () => {
    const agent = await loginAyesha();
    await agent.post('/api/auth/logout').expect(200);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });
});

describe('Authentication middleware', () => {
  it('blocks protected routes without a token', async () => {
    const res = await request(app).get('/api/routines');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects an invalid token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.real.token');
    expect(res.status).toBe(401);
  });

  it('locks out a deactivated user immediately', async () => {
    const { agent, id } = await newUser();
    const admin = await loginAdmin();
    await admin.patch(`/api/admin/users/${id}/status`).send({ is_active: false }).expect(200);
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(403);
  });
});

describe('Role authorization', () => {
  it('forbids a normal user from admin endpoints', async () => {
    const agent = await loginAyesha();
    expect((await agent.get('/api/admin/stats')).status).toBe(403);
    expect((await agent.post('/api/products').send({})).status).toBe(403);
    expect((await agent.post('/api/categories').send({ name: 'Hack' })).status).toBe(403);
  });

  it('allows an admin', async () => {
    const admin = await loginAdmin();
    const res = await admin.get('/api/admin/stats');
    expect(res.status).toBe(200);
    expect(res.body.data.totals.total_products).toBeGreaterThan(0);
  });
});
