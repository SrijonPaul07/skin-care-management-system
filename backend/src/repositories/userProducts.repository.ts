import { query, queryOne } from '../db/pool';

const SELECT_USER_PRODUCT = `
  SELECT up.id, up.product_id, p.name AS product_name, p.brand, c.name AS category_name,
         p.is_active AS product_is_active,
         up.start_date, up.end_date, up.status, up.frequency, up.personal_notes, up.rating,
         up.created_at,
         EXISTS (SELECT 1
                 FROM product_ingredients pi
                 JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
                 WHERE pi.product_id = up.product_id AND ua.user_id = up.user_id) AS has_allergy_conflict
  FROM user_products up
  JOIN products p           ON p.id = up.product_id
  JOIN product_categories c ON c.id = p.category_id`;

export function listForUser(userId: number, status: string | null) {
  return query(
    `${SELECT_USER_PRODUCT}
     WHERE up.user_id = $1 AND ($2::text IS NULL OR up.status = $2)
     ORDER BY (up.status = 'CURRENT') DESC, up.start_date DESC NULLS LAST, up.id DESC`,
    [userId, status],
  );
}

/** Scoped by user: a user can never read another user's row. */
export function findForUser(id: number, userId: number) {
  return queryOne(`${SELECT_USER_PRODUCT} WHERE up.id = $1 AND up.user_id = $2`, [id, userId]);
}

export interface UserProductInput {
  product_id: number;
  start_date: string | null;
  end_date: string | null;
  status: string;
  frequency: string | null;
  personal_notes: string | null;
  rating: number | null;
}

export function create(userId: number, d: UserProductInput) {
  return queryOne<{ id: number }>(
    `INSERT INTO user_products (user_id, product_id, start_date, end_date, status, frequency, personal_notes, rating)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [userId, d.product_id, d.start_date, d.end_date, d.status, d.frequency, d.personal_notes, d.rating],
  );
}

export function update(id: number, userId: number, d: Omit<UserProductInput, 'product_id'>) {
  return queryOne<{ id: number }>(
    `UPDATE user_products
     SET start_date = $3, end_date = $4, status = $5, frequency = $6, personal_notes = $7, rating = $8
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [id, userId, d.start_date, d.end_date, d.status, d.frequency, d.personal_notes, d.rating],
  );
}

export function remove(id: number, userId: number) {
  return queryOne('DELETE FROM user_products WHERE id = $1 AND user_id = $2 RETURNING id', [id, userId]);
}

export function isProductActive(productId: number) {
  return queryOne<{ is_active: boolean }>('SELECT is_active FROM products WHERE id = $1', [productId]);
}
