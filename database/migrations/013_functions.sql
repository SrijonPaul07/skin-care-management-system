-- 013: Functions that put business logic inside the database.

-- Allergy warning: the ingredients in a product that a user has said they react to.
-- Empty result = no known conflict.
CREATE OR REPLACE FUNCTION fn_allergy_conflicts(p_user_id BIGINT, p_product_id BIGINT)
RETURNS TABLE (ingredient_id BIGINT, ingredient_name VARCHAR) AS $$
  SELECT i.id, i.name
  FROM product_ingredients pi
  JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
  JOIN ingredients i     ON i.id = pi.ingredient_id
  WHERE pi.product_id = p_product_id
    AND ua.user_id = p_user_id
  ORDER BY i.name;
$$ LANGUAGE sql STABLE;

-- Progress trend: each record with the change from the previous one.
-- Uses the LAG window function.
CREATE OR REPLACE FUNCTION fn_user_skin_score_trend(p_user_id BIGINT)
RETURNS TABLE (
  recorded_date        DATE,
  overall_score        INTEGER,
  change_from_previous INTEGER
) AS $$
  SELECT
    pr.recorded_date,
    pr.overall_condition_score,
    pr.overall_condition_score
      - LAG(pr.overall_condition_score) OVER (ORDER BY pr.recorded_date)
  FROM progress_records pr
  WHERE pr.user_id = p_user_id
  ORDER BY pr.recorded_date;
$$ LANGUAGE sql STABLE;
