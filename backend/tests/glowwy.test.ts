import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool';
import { app, DEMO_PASSWORD, loginAdmin, loginAyesha, newUser } from './helpers';

afterAll(() => pool.end());

async function idOf(table: string, name: string): Promise<number> {
  const r = await pool.query(`SELECT id FROM ${table} WHERE name = $1`, [name]);
  return r.rows[0].id;
}
const productId = (name: string) => idOf('products', name);
const today = () => new Date().toISOString().slice(0, 10);

describe('Login options', () => {
  it('logs in with a phone number instead of an email', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: '+880 1711-000001', password: DEMO_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('ayesha@example.com');
  });

  it('"remember me" sets a 30-day cookie; otherwise it is a session cookie', async () => {
    const remember = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ayesha@example.com', password: DEMO_PASSWORD, remember: true });
    expect(String(remember.headers['set-cookie'])).toMatch(/Max-Age=2592000/);

    const session = await request(app).post('/api/auth/login').send({ email: 'ayesha@example.com', password: DEMO_PASSWORD });
    expect(String(session.headers['set-cookie'])).not.toMatch(/Max-Age/);
  });

  it('changes the password only when the current one is right', async () => {
    const { agent, email } = await newUser();
    const wrong = await agent.put('/api/auth/password').send({ current_password: 'nope', new_password: 'NewPassw0rd' });
    expect(wrong.status).toBe(400);
    const res = await agent.put('/api/auth/password').send({ current_password: 'Passw0rd!', new_password: 'NewPassw0rd' });
    expect(res.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email, password: 'NewPassw0rd' });
    expect(login.status).toBe(200);
  });

  it('rejects a second account with the same phone number', async () => {
    const res = await request(app).post('/api/auth/register').send({
      full_name: 'Phone Clash',
      email: `clash${Date.now()}@example.com`,
      password: 'Passw0rd1',
      phone: '01711000001',
    });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/phone number already exists/);
  });
});

describe('Skin quiz', () => {
  it('saves skin type, concerns, sensitivity, goal and budget together', async () => {
    const { agent } = await newUser();
    const res = await agent.post('/api/profile/quiz').send({
      skin_type_id: await idOf('skin_types', 'Combination'),
      concern_ids: [await idOf('skin_concerns', 'Acne'), await idOf('skin_concerns', 'Dullness')],
      sensitivity: 'MEDIUM',
      primary_goal: 'GLOW',
      budget_min: 800,
      budget_max: 4000,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.profile).toMatchObject({ skin_type: 'Combination', sensitivity: 'MEDIUM', primary_goal: 'GLOW' });
    expect(res.body.data.profile.quiz_completed_at).not.toBeNull();
    expect(res.body.data.concerns.map((c: { name: string }) => c.name).sort()).toEqual(['Acne', 'Dullness']);
  });

  it('rejects a budget whose minimum is above the maximum, and saves nothing', async () => {
    const { agent, id } = await newUser();
    const res = await agent.post('/api/profile/quiz').send({
      skin_type_id: await idOf('skin_types', 'Dry'),
      sensitivity: 'LOW',
      primary_goal: 'GLOW',
      budget_min: 5000,
      budget_max: 1000,
    });
    expect(res.status).toBe(400);
    const p = await pool.query('SELECT 1 FROM skin_profiles WHERE user_id = $1', [id]);
    expect(p.rowCount).toBe(0);
  });
});

describe('Product finder', () => {
  it('filters by concern and price range', async () => {
    const acne = await idOf('skin_concerns', 'Acne');
    const res = await request(app).get(`/api/products?concern_ids=${acne}&min_price=500&max_price=1000&limit=50`);
    expect(res.status).toBe(200);
    for (const p of res.body.data.items) {
      expect(p.concerns).toContain('Acne');
      expect(p.price).toBeGreaterThanOrEqual(500);
      expect(p.price).toBeLessThanOrEqual(1000);
    }
  });

  it('splits products into most used and less used halves', async () => {
    const [all, most, less] = await Promise.all(
      ['all', 'most', 'less'].map((u) => request(app).get(`/api/products?usage=${u}&limit=100`)),
    );
    expect(most.body.data.total + less.body.data.total).toBe(all.body.data.total);
    const minMost = Math.min(...most.body.data.items.map((p: { user_count: number }) => p.user_count));
    const maxLess = Math.max(...less.body.data.items.map((p: { user_count: number }) => p.user_count));
    expect(minMost).toBeGreaterThanOrEqual(maxLess);
  });

  it('sorts by price and puts allergy conflicts last for "recommended"', async () => {
    const res = await request(app).get('/api/products?sort=price_asc&limit=100');
    const prices = res.body.data.items.map((p: { price: number }) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    const ayesha = await loginAyesha(); // allergic to Fragrance
    const rec = await ayesha.get('/api/products?sort=recommended&limit=100');
    const flags: boolean[] = rec.body.data.items.map((p: { has_allergy_conflict: boolean }) => p.has_allergy_conflict);
    expect(flags.indexOf(true)).toBeGreaterThan(flags.lastIndexOf(false));
  });

  it('shows size, precautions and "best for" on the detail page', async () => {
    const res = await request(app).get(`/api/products/${await productId('Barrier Repair Serum')}`);
    expect(res.body.data).toMatchObject({ size_label: '30 ml', price: 1250 });
    expect(res.body.data.precautions).toMatch(/Patch test/);
    expect(res.body.data.concerns.map((c: { name: string }) => c.name)).toContain('Dryness');
  });
});

describe('Wishlist', () => {
  it('adds, lists and removes a product; adding twice is harmless', async () => {
    const { agent } = await newUser();
    const id = await productId('Daily Dew SPF 50');
    await agent.post(`/api/wishlist/${id}`).expect(200);
    await agent.post(`/api/wishlist/${id}`).expect(200);
    const list = await agent.get('/api/wishlist');
    expect(list.body.data).toHaveLength(1);
    expect((await agent.get(`/api/products/${id}`)).body.data.wishlisted).toBe(true);
    await agent.delete(`/api/wishlist/${id}`).expect(200);
    expect((await agent.get('/api/wishlist')).body.data).toHaveLength(0);
  });
});

describe('Cart and checkout', () => {
  const shipping = { shipping_name: 'Test Buyer', shipping_phone: '01700000000', shipping_address: 'House 1, Road 2, Dhaka 1205' };

  it('checks out in one transaction: order created, prices copied, stock reduced, cart emptied', async () => {
    const { agent, id: userId } = await newUser();
    const pid = await productId('Hydrating Rose Toner');
    const before = (await pool.query('SELECT stock_quantity, price FROM products WHERE id = $1', [pid])).rows[0];

    await agent.post('/api/cart').send({ product_id: pid, quantity: 2 }).expect(200);
    const cart = await agent.get('/api/cart');
    expect(cart.body.data.total).toBe(before.price * 2);

    const order = await agent.post('/api/orders').send(shipping);
    expect(order.status).toBe(201);
    expect(order.body.data).toMatchObject({ status: 'PLACED', total_amount: before.price * 2 });
    expect(order.body.data.items[0]).toMatchObject({ product_id: pid, quantity: 2, unit_price: before.price });

    const after = (await pool.query('SELECT stock_quantity FROM products WHERE id = $1', [pid])).rows[0];
    expect(after.stock_quantity).toBe(before.stock_quantity - 2);
    expect((await pool.query('SELECT 1 FROM cart_items WHERE user_id = $1', [userId])).rowCount).toBe(0);
  });

  it('refuses to sell more than is in stock and changes nothing', async () => {
    const { agent, id: userId } = await newUser();
    const pid = await productId('Bright Eyes Caffeine Gel');
    await pool.query('UPDATE products SET stock_quantity = 1 WHERE id = $1', [pid]);
    await agent.post('/api/cart').send({ product_id: pid, quantity: 3 }).expect(200);

    const res = await agent.post('/api/orders').send(shipping);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Only 1/);
    expect((await pool.query('SELECT stock_quantity FROM products WHERE id = $1', [pid])).rows[0].stock_quantity).toBe(1);
    expect((await pool.query('SELECT 1 FROM orders WHERE user_id = $1', [userId])).rowCount).toBe(0);
    expect((await pool.query('SELECT 1 FROM cart_items WHERE user_id = $1', [userId])).rowCount).toBe(1);
  });

  it('does not let two checkouts sell the same last item', async () => {
    const pid = await productId('Clay Detox Mask');
    await pool.query('UPDATE products SET stock_quantity = 1 WHERE id = $1', [pid]);
    const buyers = await Promise.all([newUser(), newUser()]);
    for (const b of buyers) await b.agent.post('/api/cart').send({ product_id: pid, quantity: 1 }).expect(200);

    const results = await Promise.all(buyers.map((b) => b.agent.post('/api/orders').send(shipping)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect((await pool.query('SELECT stock_quantity FROM products WHERE id = $1', [pid])).rows[0].stock_quantity).toBe(0);
  });

  it('cancelling puts the stock back; admins move orders forward only', async () => {
    const { agent } = await newUser();
    const pid = await productId('Cloud Gel Cream');
    const stock = async () => (await pool.query('SELECT stock_quantity FROM products WHERE id = $1', [pid])).rows[0].stock_quantity;
    const start = await stock();

    await agent.post('/api/cart').send({ product_id: pid }).expect(200);
    const first = (await agent.post('/api/orders').send(shipping)).body.data;
    await agent.post(`/api/orders/${first.id}/cancel`).expect(200);
    expect(await stock()).toBe(start);

    await agent.post('/api/cart').send({ product_id: pid }).expect(200);
    const second = (await agent.post('/api/orders').send(shipping)).body.data;
    const admin = await loginAdmin();
    await admin.patch(`/api/admin/orders/${second.id}/status`).send({ status: 'CONFIRMED' }).expect(200);
    await agent.post(`/api/orders/${second.id}/cancel`).expect(409); // too late for the user
    await admin.patch(`/api/admin/orders/${second.id}/status`).send({ status: 'PLACED' }).expect(409);

    const audit = await pool.query(
      "SELECT details FROM audit_logs WHERE action = 'ORDER_STATUS_CHANGED' AND entity_id = $1",
      [second.id],
    );
    expect(audit.rows[0].details).toEqual({ from: 'PLACED', to: 'CONFIRMED' });
  });

  it('adds a whole routine to the cart', async () => {
    const ayesha = await loginAyesha();
    const routine = (await ayesha.get('/api/routines')).body.data.find((r: { routine_type: string }) => r.routine_type === 'MORNING');
    const res = await ayesha.post(`/api/cart/routine/${routine.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(routine.step_count);
  });
});

describe('Routine tracker', () => {
  it('ticks single steps and "Mark as done" ticks the rest', async () => {
    const ayesha = await loginAyesha();
    const day = today();
    const tracker = (await ayesha.get(`/api/routines/tracker?date=${day}`)).body.data;
    const morning = tracker.routines.find((r: { routine_type: string }) => r.routine_type === 'MORNING');
    expect(morning.steps.length).toBeGreaterThan(0);

    const step = morning.steps[morning.steps.length - 1];
    const ticked = await ayesha.post(`/api/routines/steps/${step.id}/check`).send({ date: day, done: true });
    const after = ticked.body.data.routines.find((r: { id: number }) => r.id === morning.id);
    expect(after.steps.find((s: { id: number }) => s.id === step.id).done).toBe(true);

    const done = await ayesha.post(`/api/routines/${morning.id}/complete`).send({ date: day });
    const all = done.body.data.routines.find((r: { id: number }) => r.id === morning.id);
    expect(all.steps.every((s: { done: boolean }) => s.done)).toBe(true);
  });

  it("cannot tick someone else's step or a future day", async () => {
    const { agent } = await newUser();
    const step = await pool.query('SELECT id FROM routine_products LIMIT 1');
    await agent.post(`/api/routines/steps/${step.rows[0].id}/check`).send({ date: today(), done: true }).expect(404);

    const ayesha = await loginAyesha();
    const future = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    await ayesha.post(`/api/routines/steps/${step.rows[0].id}/check`).send({ date: future, done: true }).expect(400);
  });
});

describe('Skin journal', () => {
  it('a trigger flags high irritation for the clinic, and an admin can review it', async () => {
    const { agent } = await newUser();
    const entry = await agent.post('/api/progress').send({
      recorded_date: today(),
      overall_condition_score: 2,
      mood: 'IRRITATED',
      irritation_level: 5,
    });
    expect(entry.status).toBe(201);
    expect(entry.body.data).toMatchObject({ flag_status: 'FLAGGED', flag_reason: 'High irritation' });

    const admin = await loginAdmin();
    const queue = await admin.get('/api/admin/journal?status=FLAGGED');
    expect(queue.body.data.items.some((e: { id: number }) => e.id === entry.body.data.id)).toBe(true);

    const reviewed = await admin.patch(`/api/admin/journal/${entry.body.data.id}/review`).send({ note: 'Called the patient.' });
    expect(reviewed.body.data.flag_status).toBe('REVIEWED');

    // Saving the same answers again does not re-flag a reviewed entry...
    const same = await agent.put(`/api/progress/${entry.body.data.id}`).send({
      recorded_date: today(), overall_condition_score: 2, mood: 'IRRITATED', irritation_level: 5,
    });
    expect(same.body.data.flag_status).toBe('REVIEWED');
    // ...but asking for a review does.
    const again = await agent.put(`/api/progress/${entry.body.data.id}`).send({
      recorded_date: today(), overall_condition_score: 2, mood: 'IRRITATED', irritation_level: 5, review_requested: true,
    });
    expect(again.body.data.flag_status).toBe('FLAGGED');
  });

  it('a calm entry is not flagged', async () => {
    const { agent } = await newUser();
    const entry = await agent.post('/api/progress').send({ recorded_date: today(), overall_condition_score: 4, mood: 'CALM' });
    expect(entry.body.data.flag_status).toBe('NONE');
  });

  it('stores a progress photo and only accepts real images', async () => {
    const { agent } = await newUser();
    const entry = (await agent.post('/api/progress').send({ recorded_date: today(), overall_condition_score: 3 })).body.data;
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    await agent.put(`/api/progress/${entry.id}/photo`).set('Content-Type', 'image/png').send(png).expect(200);
    const photo = await agent.get(`/api/progress/${entry.id}/photo`).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(photo.body as Buffer, png)).toBe(0);

    await agent
      .put(`/api/progress/${entry.id}/photo`)
      .set('Content-Type', 'image/png')
      .send(Buffer.from('not really a png'))
      .expect(400);

    // Another user cannot see it.
    const other = await newUser();
    await other.agent.get(`/api/progress/${entry.id}/photo`).expect(404);
  });
});

describe('Glowwy Assistant (built-in replies in tests)', () => {
  it('answers a budget question with products that fit the profile and allergies', async () => {
    const ayesha = await loginAyesha(); // Combination, budget 800-4000, allergic to Fragrance
    const res = await ayesha.post('/api/assistant/messages').send({ content: 'What moisturizer fits my budget?' });
    expect(res.status).toBe(201);
    expect(res.body.data.mode).toBe('builtin');
    const reply: string = res.body.data.answer.content;
    expect(reply).toMatch(/৳/);
    expect(reply).not.toMatch(/Oil-Free Water Gel/); // contains Fragrance

    const history = await ayesha.get('/api/assistant/messages');
    const last = history.body.data.messages.slice(-2).map((m: { role: string }) => m.role);
    expect(last).toEqual(['USER', 'ASSISTANT']);
  });

  it('sends urgent symptoms to a dermatologist', async () => {
    const { agent } = await newUser();
    const res = await agent.post('/api/assistant/messages').send({ content: 'My cheek is swollen and bleeding' });
    expect(res.body.data.answer.content).toMatch(/dermatologist/);
  });

  it('clears the chat', async () => {
    const { agent } = await newUser();
    await agent.post('/api/assistant/messages').send({ content: 'hello' }).expect(201);
    await agent.delete('/api/assistant/messages').expect(200);
    expect((await agent.get('/api/assistant/messages')).body.data.messages).toHaveLength(0);
  });
});

describe('Admin', () => {
  it('shows orders, revenue and flagged entries in the stats', async () => {
    const admin = await loginAdmin();
    const res = await admin.get('/api/admin/stats');
    expect(res.body.data.totals).toHaveProperty('total_orders');
    expect(res.body.data.totals).toHaveProperty('flagged_journal_entries');
    expect(res.body.data.ordersPerDay).toHaveLength(14);
  });

  it('resets a password to a temporary one the user can log in with', async () => {
    const { email, id } = await newUser();
    const admin = await loginAdmin();
    const res = await admin.post(`/api/admin/users/${id}/reset-password`);
    expect(res.status).toBe(200);
    await request(app)
      .post('/api/auth/login')
      .send({ email, password: res.body.data.temporary_password })
      .expect(200);
  });

  it('saves the new product fields', async () => {
    const admin = await loginAdmin();
    const res = await admin.post('/api/products').send({
      category_id: await idOf('product_categories', 'Serum'),
      name: `Admin Serum ${Date.now()}`,
      price: 999,
      size_label: '20 ml',
      precautions: 'Possible tingling on sensitive skin.',
      stock_quantity: 7,
      concern_ids: [await idOf('skin_concerns', 'Dullness')],
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ size_label: '20 ml', stock_quantity: 7 });
    expect(res.body.data.concerns[0].name).toBe('Dullness');
  });
});
