import { PoolClient } from 'pg';
import { query, queryOne } from '../db/pool';

/** Escape % and _ so user search text is matched literally by ILIKE. */
export function likePattern(text: string | null): string | null {
  return text ? `%${text.replace(/[\\%_]/g, (c) => '\\' + c)}%` : null;
}

export interface ProductFilters {
  search: string | null;
  categoryId: number | null;
  skinTypeId: number | null;
  isActive: boolean | null; // null = both
  userId: number | null; // logged-in user, for allergy flags
  limit: number;
  offset: number;
}

/**
 * Catalog list from the vw_product_catalog view.
 * Every filter is optional: "$n IS NULL OR ..." skips a filter that was not given,
 * so the SQL text never changes and all values stay parameterized.
 */
export function list(f: ProductFilters) {
  return query(
    `SELECT v.id, v.name, v.brand, v.price, v.is_active, v.category_id, v.category_name,
            v.skin_types, v.ingredients, v.user_count, v.avg_rating,
            ($5::bigint IS NOT NULL AND EXISTS (
               SELECT 1
               FROM product_ingredients pi
               JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
               WHERE pi.product_id = v.id AND ua.user_id = $5)) AS has_allergy_conflict,
            COUNT(*) OVER () AS total_count
     FROM vw_product_catalog v
     WHERE ($1::text IS NULL OR v.name ILIKE $1 OR v.brand ILIKE $1)
       AND ($2::bigint IS NULL OR v.category_id = $2)
       AND ($3::bigint IS NULL OR EXISTS (
              SELECT 1 FROM product_skin_types pst
              WHERE pst.product_id = v.id AND pst.skin_type_id = $3))
       AND ($4::boolean IS NULL OR v.is_active = $4)
     ORDER BY v.name
     LIMIT $6 OFFSET $7`,
    [likePattern(f.search), f.categoryId, f.skinTypeId, f.isActive, f.userId, f.limit, f.offset],
  );
}

/** One product with its ingredient and skin-type lists as JSON arrays. */
export function findById(id: number) {
  return queryOne(
    `SELECT v.id, v.name, v.brand, v.description, v.usage_instructions, v.price, v.is_active,
            v.category_id, v.category_name, v.user_count, v.avg_rating, v.created_at, v.updated_at,
            COALESCE((
              SELECT json_agg(json_build_object(
                       'id', i.id, 'name', i.name, 'is_key_ingredient', pi.is_key_ingredient)
                     ORDER BY pi.is_key_ingredient DESC, i.name)
              FROM product_ingredients pi
              JOIN ingredients i ON i.id = pi.ingredient_id
              WHERE pi.product_id = v.id), '[]') AS ingredients,
            COALESCE((
              SELECT json_agg(json_build_object('id', st.id, 'name', st.name) ORDER BY st.id)
              FROM product_skin_types pst
              JOIN skin_types st ON st.id = pst.skin_type_id
              WHERE pst.product_id = v.id), '[]') AS skin_types
     FROM vw_product_catalog v
     WHERE v.id = $1`,
    [id],
  );
}

/** Calls the database function fn_allergy_conflicts(user, product). */
export function allergyConflicts(userId: number, productId: number) {
  return query<{ ingredient_id: number; ingredient_name: string }>(
    'SELECT ingredient_id, ingredient_name FROM fn_allergy_conflicts($1, $2)',
    [userId, productId],
  );
}

/**
 * Suggestions: active products that suit the user's skin type and contain
 * none of the user's allergens (NOT EXISTS anti-join).
 */
export function recommendedFor(userId: number) {
  return query(
    `SELECT p.id, p.name, p.brand, p.price, c.name AS category_name
     FROM products p
     JOIN product_categories c   ON c.id = p.category_id
     JOIN product_skin_types pst ON pst.product_id = p.id
     JOIN skin_profiles sp       ON sp.skin_type_id = pst.skin_type_id
     WHERE sp.user_id = $1
       AND p.is_active
       AND NOT EXISTS (
         SELECT 1
         FROM product_ingredients pi
         JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
         WHERE pi.product_id = p.id AND ua.user_id = $1)
       AND NOT EXISTS (
         SELECT 1 FROM user_products up
         WHERE up.product_id = p.id AND up.user_id = $1 AND up.status = 'CURRENT')
     ORDER BY c.name, p.name`,
    [userId],
  );
}

export interface ProductInput {
  category_id: number;
  name: string;
  brand: string | null;
  description: string | null;
  usage_instructions: string | null;
  price: number | null;
  is_active: boolean;
  ingredients: { ingredient_id: number; is_key_ingredient: boolean }[];
  skin_type_ids: number[];
}

async function replaceLinks(client: PoolClient, productId: number, p: ProductInput) {
  await client.query('DELETE FROM product_ingredients WHERE product_id = $1', [productId]);
  await client.query('DELETE FROM product_skin_types WHERE product_id = $1', [productId]);
  if (p.ingredients.length > 0) {
    await client.query(
      `INSERT INTO product_ingredients (product_id, ingredient_id, is_key_ingredient)
       SELECT $1, x.ingredient_id, x.is_key
       FROM unnest($2::bigint[], $3::boolean[]) AS x(ingredient_id, is_key)`,
      [productId, p.ingredients.map((i) => i.ingredient_id), p.ingredients.map((i) => i.is_key_ingredient)],
    );
  }
  if (p.skin_type_ids.length > 0) {
    await client.query(
      `INSERT INTO product_skin_types (product_id, skin_type_id)
       SELECT $1, unnest($2::bigint[])`,
      [productId, p.skin_type_ids],
    );
  }
}

/** Insert a product and its ingredient/skin-type links. Run inside a transaction. */
export async function create(client: PoolClient, p: ProductInput): Promise<number> {
  const res = await client.query<{ id: number }>(
    `INSERT INTO products (category_id, name, brand, description, usage_instructions, price, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [p.category_id, p.name, p.brand, p.description, p.usage_instructions, p.price, p.is_active],
  );
  const id = res.rows[0].id;
  await replaceLinks(client, id, p);
  return id;
}

/** Update a product and replace its links. Run inside a transaction. */
export async function update(client: PoolClient, id: number, p: ProductInput): Promise<boolean> {
  const res = await client.query(
    `UPDATE products
     SET category_id = $2, name = $3, brand = $4, description = $5,
         usage_instructions = $6, price = $7, is_active = $8
     WHERE id = $1`,
    [id, p.category_id, p.name, p.brand, p.description, p.usage_instructions, p.price, p.is_active],
  );
  if (res.rowCount === 0) return false;
  await replaceLinks(client, id, p);
  return true;
}

export function setActive(id: number, isActive: boolean) {
  return queryOne('UPDATE products SET is_active = $2 WHERE id = $1 RETURNING id, name, is_active', [
    id,
    isActive,
  ]);
}

/** Hard delete. Fails with a foreign-key error if any user history uses it. */
export function remove(id: number) {
  return queryOne('DELETE FROM products WHERE id = $1 RETURNING id, name', [id]);
}
