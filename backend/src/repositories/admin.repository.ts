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

/** Journal moderation queue: flagged entries first, then recently reviewed ones. */
export function journalEntries(status: 'FLAGGED' | 'REVIEWED' | null, limit: number, offset: number) {
  return query(
    `SELECT pr.id, pr.recorded_date, pr.mood, pr.acne_severity, pr.irritation_level, pr.dryness_level,
            pr.redness_level, pr.overall_condition_score, pr.notes, pr.review_requested,
            pr.flag_status, pr.flag_reason, pr.reviewed_at, pr.review_note,
            rv.full_name AS reviewed_by_name,
            u.id AS user_id, u.full_name AS user_name, u.email AS user_email,
            EXISTS (SELECT 1 FROM progress_photos ph WHERE ph.progress_record_id = pr.id) AS has_photo,
            COUNT(*) OVER () AS total_count
     FROM progress_records pr
     JOIN users u       ON u.id = pr.user_id
     LEFT JOIN users rv ON rv.id = pr.reviewed_by
     WHERE pr.flag_status <> 'NONE' AND ($1::text IS NULL OR pr.flag_status = $1)
     ORDER BY (pr.flag_status = 'FLAGGED') DESC, pr.recorded_date DESC, pr.id DESC
     LIMIT $2 OFFSET $3`,
    [status, limit, offset],
  );
}

export function reviewJournalEntry(id: number, adminId: number, note: string | null) {
  return queryOne(
    `UPDATE progress_records
     SET flag_status = 'REVIEWED', reviewed_by = $2, reviewed_at = CURRENT_TIMESTAMP, review_note = $3
     WHERE id = $1 AND flag_status = 'FLAGGED'
     RETURNING id, flag_status, reviewed_at, review_note`,
    [id, adminId, note],
  );
}

/** Orders and revenue per day for the last 14 days (generate_series fills empty days). */
export function ordersPerDay() {
  return query(
    `SELECT d::date AS day,
            COUNT(o.id) AS order_count,
            COALESCE(SUM(o.total_amount) FILTER (WHERE o.status <> 'CANCELLED'), 0) AS revenue
     FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day') AS d
     LEFT JOIN orders o ON o.created_at::date = d::date
     GROUP BY d
     ORDER BY d`,
  );
}
