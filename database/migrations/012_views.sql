-- 012: Views. A view stores no data; it is a saved query over the real tables.

-- Catalog with category name, skin types, ingredients and usage stats.
CREATE OR REPLACE VIEW vw_product_catalog AS
SELECT
  p.id,
  p.name,
  p.brand,
  p.description,
  p.usage_instructions,
  p.price,
  p.is_active,
  p.category_id,
  c.name AS category_name,
  COALESCE((SELECT string_agg(st.name, ', ' ORDER BY st.name)
            FROM product_skin_types pst
            JOIN skin_types st ON st.id = pst.skin_type_id
            WHERE pst.product_id = p.id), '') AS skin_types,
  COALESCE((SELECT string_agg(i.name, ', ' ORDER BY pi.is_key_ingredient DESC, i.name)
            FROM product_ingredients pi
            JOIN ingredients i ON i.id = pi.ingredient_id
            WHERE pi.product_id = p.id), '') AS ingredients,
  (SELECT COUNT(DISTINCT up.user_id)
   FROM user_products up WHERE up.product_id = p.id) AS user_count,
  (SELECT ROUND(AVG(up.rating), 1)
   FROM user_products up WHERE up.product_id = p.id) AS avg_rating,
  p.created_at,
  p.updated_at
FROM products p
JOIN product_categories c ON c.id = p.category_id;

-- One row per user with the numbers shown on their dashboard.
CREATE OR REPLACE VIEW vw_user_dashboard AS
SELECT
  u.id AS user_id,
  u.full_name,
  st.name AS skin_type,
  (sp.id IS NOT NULL) AS has_profile,
  (SELECT COUNT(*) FROM user_skin_concerns usc WHERE usc.user_id = u.id) AS concern_count,
  (SELECT COUNT(*) FROM user_allergies ua WHERE ua.user_id = u.id) AS allergy_count,
  (SELECT COUNT(*) FROM user_products up
   WHERE up.user_id = u.id AND up.status = 'CURRENT') AS active_product_count,
  (SELECT COUNT(*) FROM routines r
   WHERE r.user_id = u.id AND r.is_active) AS active_routine_count,
  next_appt.id               AS next_appointment_id,
  next_appt.appointment_date AS next_appointment_date,
  next_appt.appointment_time AS next_appointment_time,
  next_appt.status           AS next_appointment_status,
  last_prog.recorded_date            AS last_progress_date,
  last_prog.overall_condition_score  AS last_overall_score
FROM users u
LEFT JOIN skin_profiles sp ON sp.user_id = u.id
LEFT JOIN skin_types st    ON st.id = sp.skin_type_id
LEFT JOIN LATERAL (
  SELECT a.id, a.appointment_date, a.appointment_time, a.status
  FROM appointments a
  WHERE a.user_id = u.id
    AND a.status IN ('REQUESTED', 'CONFIRMED')
    AND a.appointment_date >= CURRENT_DATE
  ORDER BY a.appointment_date, a.appointment_time
  LIMIT 1
) next_appt ON TRUE
LEFT JOIN LATERAL (
  SELECT pr.recorded_date, pr.overall_condition_score
  FROM progress_records pr
  WHERE pr.user_id = u.id
  ORDER BY pr.recorded_date DESC
  LIMIT 1
) last_prog ON TRUE;

-- Single-row summary for the admin dashboard.
CREATE OR REPLACE VIEW vw_admin_stats AS
SELECT
  (SELECT COUNT(*) FROM users WHERE role = 'USER')                    AS total_users,
  (SELECT COUNT(*) FROM users WHERE role = 'USER' AND is_active)      AS active_users,
  (SELECT COUNT(*) FROM products)                                     AS total_products,
  (SELECT COUNT(*) FROM products WHERE is_active)                     AS active_products,
  (SELECT COUNT(*) FROM product_categories)                           AS total_categories,
  (SELECT COUNT(*) FROM appointments)                                 AS total_appointments,
  (SELECT COUNT(*) FROM appointments WHERE status = 'REQUESTED')      AS pending_appointments,
  (SELECT COUNT(*) FROM routines WHERE is_active)                     AS active_routines,
  (SELECT COUNT(*) FROM users
   WHERE created_at >= CURRENT_DATE - INTERVAL '7 days')              AS new_users_last_7_days;
