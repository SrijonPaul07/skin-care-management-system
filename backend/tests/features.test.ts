import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool';
import { app, futureDate, loginAdmin, loginAyesha, newUser } from './helpers';

afterAll(() => pool.end());

async function productId(name: string): Promise<number> {
  const r = await pool.query('SELECT id FROM products WHERE name = $1', [name]);
  return r.rows[0].id;
}

describe('Products', () => {
  it('lists active products publicly with pagination', async () => {
    const res = await request(app).get('/api/products?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(5);
    expect(res.body.data.total).toBeGreaterThanOrEqual(18);
  });

  it('searches and filters', async () => {
    const res = await request(app).get('/api/products?q=serum');
    expect(res.body.data.items.every((p: { name: string }) => /serum/i.test(p.name))).toBe(true);

    const oily = await pool.query("SELECT id FROM skin_types WHERE name = 'Oily'");
    const filtered = await request(app).get(`/api/products?skin_type_id=${oily.rows[0].id}&limit=50`);
    expect(filtered.body.data.items.every((p: { skin_types: string }) => p.skin_types.includes('Oily'))).toBe(true);
  });

  it('flags allergy conflicts for a logged-in user', async () => {
    const agent = await loginAyesha(); // allergic to Fragrance
    const id = await productId('Bright C Serum');
    const res = await agent.get(`/api/products/${id}`);
    expect(res.body.data.allergy_conflicts.map((c: { ingredient_name: string }) => c.ingredient_name)).toContain(
      'Fragrance',
    );
  });

  it('lets an admin create a product with ingredients in one transaction', async () => {
    const admin = await loginAdmin();
    const cat = await pool.query("SELECT id FROM product_categories WHERE name = 'Serum'");
    const ing = await pool.query("SELECT id FROM ingredients WHERE name IN ('Niacinamide', 'Glycerin') ORDER BY name");
    const res = await admin.post('/api/products').send({
      category_id: cat.rows[0].id,
      name: `Test Serum ${Date.now()}`,
      brand: 'Test Brand',
      price: 500,
      ingredients: ing.rows.map((r, i) => ({ ingredient_id: r.id, is_key_ingredient: i === 0 })),
      skin_type_ids: [],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.ingredients).toHaveLength(2);
  });

  it('rolls the product back if an ingredient does not exist', async () => {
    const admin = await loginAdmin();
    const cat = await pool.query("SELECT id FROM product_categories WHERE name = 'Serum'");
    const name = `Rollback Serum ${Date.now()}`;
    const res = await admin.post('/api/products').send({
      category_id: cat.rows[0].id,
      name,
      ingredients: [{ ingredient_id: 999999, is_key_ingredient: true }],
    });
    expect(res.status).toBe(409); // foreign key violation
    const check = await pool.query('SELECT 1 FROM products WHERE name = $1', [name]);
    expect(check.rowCount).toBe(0); // product insert was rolled back too
  });

  it('refuses to hard-delete a product that users have used', async () => {
    const admin = await loginAdmin();
    const res = await admin.delete(`/api/products/${await productId('Gentle Foam Cleanser')}`);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Deactivate/);
  });
});

describe('Routines', () => {
  it('creates a routine with ordered steps', async () => {
    const { agent } = await newUser();
    const res = await agent.post('/api/routines').send({
      name: 'My Morning',
      routine_type: 'MORNING',
      steps: [
        { product_id: await productId('Gentle Foam Cleanser') },
        { product_id: await productId('Niacinamide 10% Serum') },
        { product_id: await productId('Mineral Shield SPF 50') },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.steps.map((s: { step_order: number }) => s.step_order)).toEqual([1, 2, 3]);
  });

  it('rolls back the whole routine if one step has an unknown product', async () => {
    const { agent, id } = await newUser();
    const res = await agent.post('/api/routines').send({
      name: 'Broken',
      routine_type: 'NIGHT',
      steps: [{ product_id: await productId('Gentle Foam Cleanser') }, { product_id: 999999 }],
    });
    expect(res.status).toBe(400);
    const r = await pool.query('SELECT 1 FROM routines WHERE user_id = $1', [id]);
    expect(r.rowCount).toBe(0);
  });

  it('reorders steps using a deferred unique constraint', async () => {
    const { agent } = await newUser();
    const created = await agent.post('/api/routines').send({
      name: 'Night',
      routine_type: 'NIGHT',
      steps: [{ product_id: await productId('Gentle Foam Cleanser') }, { product_id: await productId('Barrier Repair Cream') }],
    });
    const [a, b] = created.body.data.steps;
    const res = await agent.put(`/api/routines/${created.body.data.id}/reorder`).send({ order: [b.id, a.id] });
    expect(res.status).toBe(200);
    expect(res.body.data.steps[0].product_name).toBe('Barrier Repair Cream');
  });

  it('renumbers steps after a delete', async () => {
    const { agent } = await newUser();
    const created = await agent.post('/api/routines').send({
      name: 'Three',
      routine_type: 'CUSTOM',
      steps: [
        { product_id: await productId('Gentle Foam Cleanser') },
        { product_id: await productId('Hydra Balance Toner') },
        { product_id: await productId('Barrier Repair Cream') },
      ],
    });
    const middle = created.body.data.steps[1];
    const res = await agent.delete(`/api/routines/${created.body.data.id}/products/${middle.id}`);
    expect(res.body.data.steps.map((s: { step_order: number }) => s.step_order)).toEqual([1, 2]);
  });

  it('hides other users\' routines', async () => {
    const owner = await newUser();
    const created = await owner.agent.post('/api/routines').send({ name: 'Private', routine_type: 'CUSTOM' });
    const other = await newUser();
    expect((await other.agent.get(`/api/routines/${created.body.data.id}`)).status).toBe(404);
  });
});

describe('Progress', () => {
  it('records progress and returns the trend', async () => {
    const { agent } = await newUser();
    const today = new Date().toISOString().slice(0, 10);
    const res = await agent.post('/api/progress').send({ recorded_date: today, overall_condition_score: 3, acne_severity: 2 });
    expect(res.status).toBe(201);
    const trend = await agent.get('/api/progress/trend');
    expect(trend.body.data).toHaveLength(1);
  });

  it('rejects out-of-range scores and a second record on the same day', async () => {
    const { agent } = await newUser();
    const today = new Date().toISOString().slice(0, 10);
    expect((await agent.post('/api/progress').send({ recorded_date: today, overall_condition_score: 7 })).status).toBe(400);
    await agent.post('/api/progress').send({ recorded_date: today, overall_condition_score: 3 }).expect(201);
    const dup = await agent.post('/api/progress').send({ recorded_date: today, overall_condition_score: 4 });
    expect(dup.status).toBe(409);
  });
});

describe('Appointments', () => {
  it('books a slot and blocks double booking', async () => {
    const first = await newUser();
    const second = await newUser();
    const date = futureDate(30);
    const body = { appointment_date: date, appointment_time: '13:00', reason: 'Consultation' };
    expect((await first.agent.post('/api/appointments').send(body)).status).toBe(201);
    const clash = await second.agent.post('/api/appointments').send(body);
    expect(clash.status).toBe(409);
    expect(clash.body.message).toMatch(/already booked/);

    const slots = await second.agent.get(`/api/appointments/available-slots?date=${date}`);
    expect(slots.body.data).not.toContain('13:00');
  });

  it('rejects a date in the past (database trigger)', async () => {
    const { agent } = await newUser();
    const res = await agent
      .post('/api/appointments')
      .send({ appointment_date: '2020-01-01', appointment_time: '10:00', reason: 'Too late' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/future/);
  });

  it('lets an admin confirm, writes an audit row, and stops a user from confirming', async () => {
    const { agent } = await newUser();
    const created = await agent
      .post('/api/appointments')
      .send({ appointment_date: futureDate(31), appointment_time: '09:30', reason: 'Check-up' });
    const id = created.body.data.id;

    expect((await agent.patch(`/api/appointments/${id}/status`).send({ status: 'CONFIRMED' })).status).toBe(403);

    const admin = await loginAdmin();
    const res = await admin.patch(`/api/appointments/${id}/status`).send({ status: 'CONFIRMED' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CONFIRMED');

    const log = await pool.query(
      `SELECT details, user_id FROM audit_logs
       WHERE action = 'APPOINTMENT_STATUS_CHANGED' AND entity_id = $1`,
      [id],
    );
    expect(log.rows[0].details).toEqual({ from: 'REQUESTED', to: 'CONFIRMED' });
    expect(log.rows[0].user_id).not.toBeNull(); // trigger knew who acted

    // Completed is final: it cannot go back.
    await admin.patch(`/api/appointments/${id}/status`).send({ status: 'COMPLETED' }).expect(200);
    expect((await admin.patch(`/api/appointments/${id}/status`).send({ status: 'CONFIRMED' })).status).toBe(400);
  });
});
