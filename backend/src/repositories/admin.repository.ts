import { query, queryOne } from '../db/pool';

/** Summary numbers from the vw_admin_stats view (one row). */
export function stats() {
  return queryOne('SELECT * FROM vw_admin_stats');
}

/** GROUP BY: how many appointments are in each status. */
export function appointmentsByStatus() {
  return query(
    `SELECT status, COUNT(*) AS count
     FROM appointments
     GROUP BY status
     ORDER BY count DESC`,
  );
}

/** LEFT JOIN + GROUP BY: product counts per category, including empty categories. */
export function productsPerCategory() {
  return query(
    `SELECT c.name AS category, COUNT(p.id) AS product_count
     FROM product_categories c
     LEFT JOIN products p ON p.category_id = c.id AND p.is_active
     GROUP BY c.id, c.name
     ORDER BY product_count DESC, c.name`,
  );
}

/** How many users have each skin type (users without a profile count as 'Not set'). */
export function skinTypeDistribution() {
  return query(
    `SELECT COALESCE(st.name, 'Not set') AS skin_type, COUNT(u.id) AS user_count
     FROM users u
     LEFT JOIN skin_profiles sp ON sp.user_id = u.id
     LEFT JOIN skin_types st    ON st.id = sp.skin_type_id
     WHERE u.role = 'USER'
     GROUP BY COALESCE(st.name, 'Not set')
     ORDER BY user_count DESC`,
  );
}

/**
 * Most-used products. COUNT(DISTINCT), AVG, HAVING, and the RANK window
 * function to rank each product inside its category.
 */
export function topProducts(limit = 8) {
  return query(
    `SELECT *
     FROM (
       SELECT p.id, p.name, p.brand, c.name AS category,
              COUNT(DISTINCT up.user_id) AS user_count,
              ROUND(AVG(up.rating), 1)   AS avg_rating,
              RANK() OVER (PARTITION BY c.id ORDER BY COUNT(DISTINCT up.user_id) DESC) AS rank_in_category
       FROM products p
       JOIN product_categories c ON c.id = p.category_id
       JOIN user_products up     ON up.product_id = p.id
       GROUP BY c.id, c.name, p.id, p.name, p.brand
       HAVING COUNT(up.id) > 0
     ) ranked
     ORDER BY user_count DESC, avg_rating DESC NULLS LAST, name
     LIMIT $1`,
    [limit],
  );
}

/** Ingredients most often listed as allergies. */
export function commonAllergens(limit = 5) {
  return query(
    `SELECT i.name, COUNT(*) AS user_count
     FROM user_allergies ua
     JOIN ingredients i ON i.id = ua.ingredient_id
     GROUP BY i.id, i.name
     ORDER BY user_count DESC, i.name
     LIMIT $1`,
    [limit],
  );
}

export function recentRegistrations(limit = 5) {
  return query(
    `SELECT id, full_name, email, created_at
     FROM users
     WHERE role = 'USER'
     ORDER BY created_at DESC, id DESC
     LIMIT $1`,
    [limit],
  );
}

export function auditLogs(action: string | null, limit: number, offset: number) {
  return query(
    `SELECT l.id, l.action, l.entity_type, l.entity_id, l.details, l.created_at,
            l.user_id, u.full_name AS user_name, u.email AS user_email,
            COUNT(*) OVER () AS total_count
     FROM audit_logs l
     LEFT JOIN users u ON u.id = l.user_id
     WHERE ($1::text IS NULL OR l.action = $1)
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT $2 OFFSET $3`,
    [action, limit, offset],
  );
}

export function auditActions() {
  return query<{ action: string }>('SELECT DISTINCT action FROM audit_logs ORDER BY action');
}
