import { PoolClient } from 'pg';
import { query, queryOne } from '../db/pool';

/** Escape % and _ so user search text is matched literally by ILIKE. */
export function likePattern(text: string | null): string | null {
  return text ? `%${text.replace(/[\\%_]/g, (c) => '\\' + c)}%` : null;
}

export type ProductSort = 'recommended' | 'popular' | 'rating' | 'price_asc' | 'price_desc' | 'name';
export type ProductUsage = 'all' | 'most' | 'less';

export interface ProductFilters {
  search: string | null;
  categoryId: number | null;
  skinTypeIds: number[] | null; // any of these
  concernIds: number[] | null; // any of these
  minPrice: number | null;
  maxPrice: number | null;
  usage: ProductUsage;
  sort: ProductSort;
  isActive: boolean | null; // null = both
  userId: number | null; // logged-in user, for allergy flags, wishlist and "recommended"
  limit: number;
  offset: number;
}

/**
 * Catalog list ("Find your match") from the vw_product_catalog view.
 *
 * - Every filter is optional: "$n IS NULL OR ..." skips a filter that was not given,
 *   so the SQL text never changes and all values stay parameterized.
 * - Most used / Less used: NTILE(2) splits all active products into two halves by how
 *   many users use them (window function over a CTE).
 * - Recommended: a match score from the user's quiz (skin type, concerns, budget);
 *   products with an allergen sink to the bottom.
 * - Badge: Best seller (top 3 by units sold), Top rated, Gentle pick, Popular.
 */
export function list(f: ProductFilters) {
  return query(
    `WITH ranked AS (
       SELECT v.*,
              NTILE(2) OVER (ORDER BY v.user_count DESC, v.units_sold DESC, v.id) AS usage_half,
              RANK()   OVER (ORDER BY v.units_sold DESC) AS sales_rank
       FROM vw_product_catalog v
     ),
     me AS (
       SELECT sp.skin_type_id, sp.budget_min, sp.budget_max
       FROM skin_profiles sp WHERE sp.user_id = $8
     ),
     scored AS (
       SELECT r.*,
              ($8::bigint IS NOT NULL AND EXISTS (
                 SELECT 1
                 FROM product_ingredients pi
                 JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
                 WHERE pi.product_id = r.id AND ua.user_id = $8)) AS has_allergy_conflict,
              ($8::bigint IS NOT NULL AND EXISTS (
                 SELECT 1 FROM wishlist_items w WHERE w.product_id = r.id AND w.user_id = $8)) AS wishlisted,
              -- Match score: skin type 3, each matching concern 2, within budget 1.
              (CASE WHEN EXISTS (SELECT 1 FROM product_skin_types pst, me
                                 WHERE pst.product_id = r.id AND pst.skin_type_id = me.skin_type_id)
                    THEN 3 ELSE 0 END
               + 2 * (SELECT COUNT(*) FROM product_concerns pc
                      JOIN user_skin_concerns usc ON usc.concern_id = pc.concern_id AND usc.user_id = $8
                      WHERE pc.product_id = r.id)
               + CASE WHEN EXISTS (SELECT 1 FROM me
                                   WHERE r.price BETWEEN COALESCE(me.budget_min, 0) AND COALESCE(me.budget_max, r.price))
                      THEN 1 ELSE 0 END) AS match_score
       FROM ranked r
     )
     SELECT s.id, s.name, s.brand, s.price, s.size_label, s.is_active, s.stock_quantity,
            s.category_id, s.category_name, s.skin_types, s.concerns, s.ingredients,
            s.user_count, s.avg_rating, s.units_sold, s.has_allergy_conflict, s.wishlisted, s.match_score,
            CASE
              WHEN s.units_sold > 0 AND s.sales_rank <= 3 THEN 'Best seller'
              WHEN s.avg_rating >= 4.5 THEN 'Top rated'
              WHEN s.skin_types LIKE '%Sensitive%' THEN 'Gentle pick'
              WHEN s.user_count >= 2 THEN 'Popular'
            END AS badge,
            COUNT(*) OVER () AS total_count
     FROM scored s
     WHERE ($1::text IS NULL OR s.name ILIKE $1 OR s.brand ILIKE $1)
       AND ($2::bigint IS NULL OR s.category_id = $2)
       AND ($3::bigint[] IS NULL OR EXISTS (
              SELECT 1 FROM product_skin_types pst
              WHERE pst.product_id = s.id AND pst.skin_type_id = ANY($3)))
       AND ($4::bigint[] IS NULL OR EXISTS (
              SELECT 1 FROM product_concerns pc
              WHERE pc.product_id = s.id AND pc.concern_id = ANY($4)))
       AND ($5::numeric IS NULL OR s.price >= $5)
       AND ($6::numeric IS NULL OR s.price <= $6)
       AND ($7::boolean IS NULL OR s.is_active = $7)
       AND ($9::text = 'all' OR ($9 = 'most' AND s.usage_half = 1) OR ($9 = 'less' AND s.usage_half = 2))
     ORDER BY
       CASE WHEN $10 = 'recommended' THEN s.has_allergy_conflict END ASC,
       CASE WHEN $10 = 'recommended' THEN s.match_score END DESC,
       CASE WHEN $10 IN ('recommended', 'popular') THEN s.user_count + s.units_sold END DESC,
       CASE WHEN $10 = 'rating' THEN s.avg_rating END DESC NULLS LAST,
       CASE WHEN $10 = 'price_asc' THEN s.price END ASC NULLS LAST,
       CASE WHEN $10 = 'price_desc' THEN s.price END DESC NULLS LAST,
       s.name
     LIMIT $11 OFFSET $12`,
    [
      likePattern(f.search),
      f.categoryId,
      f.skinTypeIds && f.skinTypeIds.length ? f.skinTypeIds : null,
      f.concernIds && f.concernIds.length ? f.concernIds : null,
      f.minPrice,
      f.maxPrice,
      f.isActive,
      f.userId,
      f.usage,
      f.sort,
      f.limit,
      f.offset,
    ],
  );
}

/** One product with its ingredient and skin-type lists as JSON arrays. */
export function findById(id: number) {
  return queryOne(
    `SELECT v.id, v.name, v.brand, v.description, v.usage_instructions, v.precautions, v.size_label,
            v.stock_quantity, v.price, v.is_active, v.units_sold,
            v.category_id, v.category_name, v.user_count, v.avg_rating, v.created_at, v.updated_at,
            COALESCE((
              SELECT json_agg(json_build_object('id', sc.id, 'name', sc.name) ORDER BY sc.name)
              FROM product_concerns pc
              JOIN skin_concerns sc ON sc.id = pc.concern_id
              WHERE pc.product_id = v.id), '[]') AS concerns,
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
    `SELECT p.id, p.name, p.brand, p.price, p.size_label, c.name AS category_name,
            (SELECT ROUND(AVG(up.rating), 1) FROM user_products up WHERE up.product_id = p.id) AS avg_rating,
            (p.price BETWEEN COALESCE(sp.budget_min, 0) AND COALESCE(sp.budget_max, p.price)) AS within_budget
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
     ORDER BY within_budget DESC,
              (SELECT COUNT(*) FROM product_concerns pc
               JOIN user_skin_concerns usc ON usc.concern_id = pc.concern_id AND usc.user_id = $1
               WHERE pc.product_id = p.id) DESC,
              c.name, p.name`,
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
  size_label: string | null;
  precautions: string | null;
  stock_quantity: number;
  concern_ids: number[];
  ingredients: { ingredient_id: number; is_key_ingredient: boolean }[];
  skin_type_ids: number[];
}

async function replaceLinks(client: PoolClient, productId: number, p: ProductInput) {
  await client.query('DELETE FROM product_ingredients WHERE product_id = $1', [productId]);
  await client.query('DELETE FROM product_skin_types WHERE product_id = $1', [productId]);
  await client.query('DELETE FROM product_concerns WHERE product_id = $1', [productId]);
  if (p.concern_ids.length > 0) {
    await client.query(
      `INSERT INTO product_concerns (product_id, concern_id)
       SELECT $1, unnest($2::bigint[])`,
      [productId, [...new Set(p.concern_ids)]],
    );
  }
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
    `INSERT INTO products (category_id, name, brand, description, usage_instructions, price, is_active,
                           size_label, precautions, stock_quantity)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [p.category_id, p.name, p.brand, p.description, p.usage_instructions, p.price, p.is_active,
     p.size_label, p.precautions, p.stock_quantity],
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
         usage_instructions = $6, price = $7, is_active = $8,
         size_label = $9, precautions = $10, stock_quantity = $11
     WHERE id = $1`,
    [id, p.category_id, p.name, p.brand, p.description, p.usage_instructions, p.price, p.is_active,
     p.size_label, p.precautions, p.stock_quantity],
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

/** Flags for one product and one user: in the wishlist? in the cart? */
export function userFlags(userId: number, productId: number) {
  return queryOne<{ wishlisted: boolean; cart_quantity: number }>(
    `SELECT EXISTS (SELECT 1 FROM wishlist_items WHERE user_id = $1 AND product_id = $2) AS wishlisted,
            COALESCE((SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2), 0) AS cart_quantity`,
    [userId, productId],
  );
}
