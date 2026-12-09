-- Glowwy catalog details. Safe to run more than once: inserts use ON CONFLICT DO NOTHING
-- and updates only fill values that are still empty, so admin edits are never overwritten.
-- All brands and products are FICTIONAL demo records.

-- Concerns from the Glowwy skin quiz that the first seed did not have.
INSERT INTO skin_concerns (name, description) VALUES
  ('Clogged pores', 'Blackheads and congested areas'),
  ('Dullness',      'Skin looks tired or lacks glow')
ON CONFLICT (name) DO NOTHING;

-- Products shown in the Glowwy designs.
INSERT INTO products (name, brand, category_id, price, description, usage_instructions)
SELECT v.name, v.brand, c.id, v.price, v.description, v.usage
FROM (VALUES
  ('Barrier Repair Serum',  'Glowwy Lab', 'Serum',       1250.00, 'Ceramide serum that supports a dry or damaged skin barrier.', 'Apply 2-3 drops to damp skin, morning and night, before moisturizer.'),
  ('Calm Cloud Cleanser',   'Glowwy Lab', 'Cleanser',     890.00, 'Creamy low-foam cleanser for sensitive and dry skin.',        'Massage onto damp skin with lukewarm water, then rinse.'),
  ('Daily Dew SPF 50',      'Glowwy Lab', 'Sunscreen',   1100.00, 'Light, dewy sunscreen for every skin type.',                  'Apply two finger lengths as the last morning step. Reapply every 2 hours outdoors.'),
  ('Cloud Gel Cream',       'Glowwy Lab', 'Moisturizer',  980.00, 'Water-light gel cream that hydrates without heaviness.',      'Apply morning and night after serum.'),
  ('Hydrating Rose Toner',  'Glowwy Lab', 'Toner',        650.00, 'Alcohol-free toner with hyaluronic acid.',                    'Pat onto clean skin with your hands.')
) AS v(name, brand, category, price, description, usage)
JOIN product_categories c ON c.name = v.category
ON CONFLICT (name, brand) DO NOTHING;

INSERT INTO product_ingredients (product_id, ingredient_id, is_key_ingredient)
SELECT p.id, i.id, (x.pos <= v.key_count)
FROM (VALUES
  ('Barrier Repair Serum',  ARRAY['Ceramides','Panthenol','Squalane','Glycerin'], 3),
  ('Calm Cloud Cleanser',   ARRAY['Glycerin','Centella Asiatica','Panthenol'], 2),
  ('Daily Dew SPF 50',      ARRAY['Zinc Oxide','Niacinamide','Glycerin'], 2),
  ('Cloud Gel Cream',       ARRAY['Hyaluronic Acid','Squalane','Aloe Vera'], 2),
  ('Hydrating Rose Toner',  ARRAY['Hyaluronic Acid','Glycerin','Panthenol'], 1)
) AS v(product_name, ingredient_names, key_count)
CROSS JOIN LATERAL unnest(v.ingredient_names) WITH ORDINALITY AS x(ingredient_name, pos)
JOIN products p    ON p.name = v.product_name
JOIN ingredients i ON i.name = x.ingredient_name
ON CONFLICT DO NOTHING;

INSERT INTO product_skin_types (product_id, skin_type_id)
SELECT p.id, st.id
FROM (VALUES
  ('Barrier Repair Serum',  ARRAY['Dry','Combination','Sensitive','Normal']),
  ('Calm Cloud Cleanser',   ARRAY['Sensitive','Dry','Normal']),
  ('Daily Dew SPF 50',      ARRAY['Dry','Oily','Combination','Normal','Sensitive']),
  ('Cloud Gel Cream',       ARRAY['Oily','Combination','Normal']),
  ('Hydrating Rose Toner',  ARRAY['Dry','Combination','Normal','Sensitive'])
) AS v(product_name, skin_type_names)
CROSS JOIN LATERAL unnest(v.skin_type_names) AS t(skin_type_name)
JOIN products p    ON p.name = v.product_name
JOIN skin_types st ON st.name = t.skin_type_name
ON CONFLICT DO NOTHING;

-- Size, precautions and stock for every product (only where still empty / default).
UPDATE products p
SET size_label  = COALESCE(p.size_label, v.size_label),
    precautions = COALESCE(p.precautions, v.precautions)
FROM (VALUES
  ('Gentle Foam Cleanser',        '150 ml', 'Avoid contact with eyes. Rinse well.'),
  ('Clarifying Gel Cleanser',     '150 ml', 'Contains salicylic acid and fragrance. May dry the skin; use once a day at first.'),
  ('Hydra Balance Toner',         '200 ml', 'Patch test first. Stop use if irritation persists.'),
  ('Pore Refine Toner',           '200 ml', 'Exfoliating acids. Not with retinol the same night. Use sunscreen daily.'),
  ('Niacinamide 10% Serum',       '30 ml',  'Some people feel mild tingling at first. Patch test first.'),
  ('Hyaluronic Water Serum',      '30 ml',  'Apply to damp skin. Stop use if irritation persists.'),
  ('Bright C Serum',              '30 ml',  'Contains fragrance. May tingle on sensitive skin. Store away from sunlight.'),
  ('Night Renewal Retinol Serum', '30 ml',  'Start slowly. Can cause dryness and peeling. Use sunscreen daily. Not suitable during pregnancy.'),
  ('Barrier Repair Cream',        '50 ml',  'Rich texture; may feel heavy on oily skin.'),
  ('Oil-Free Water Gel',          '50 ml',  'Contains fragrance. Patch test first.'),
  ('Calm Cica Moisturizer',       '50 ml',  'Patch test first. Stop use if irritation persists.'),
  ('Mineral Shield SPF 50',       '50 ml',  'May leave a light white cast. Reapply every 2 hours outdoors.'),
  ('Daily Light SPF 30',          '50 ml',  'Contains fragrance and alcohol. Reapply every 2 hours outdoors.'),
  ('AHA Glow Exfoliant',          '100 ml', 'Strong exfoliant. Max twice a week. Not with retinol the same night. Use sunscreen daily.'),
  ('Blemish Spot Gel',            '15 ml',  'Benzoyl peroxide can bleach fabrics. Apply to spots only.'),
  ('Redness Relief Cream',        '30 ml',  'May tingle for a few minutes. Stop use if irritation persists.'),
  ('Clay Detox Mask',             '75 ml',  'Do not leave on longer than 10 minutes. Avoid the eye area.'),
  ('Bright Eyes Caffeine Gel',    '15 ml',  'Avoid direct contact with the eyes.'),
  ('Barrier Repair Serum',        '30 ml',  'Patch test first. Stop use if persistent irritation occurs. Avoid layering with strong exfoliants.'),
  ('Calm Cloud Cleanser',         '150 ml', 'Avoid contact with eyes.'),
  ('Daily Dew SPF 50',            '50 ml',  'Reapply every 2 hours outdoors and after swimming.'),
  ('Cloud Gel Cream',             '50 ml',  'Patch test first. Stop use if irritation persists.'),
  ('Hydrating Rose Toner',        '200 ml', 'Patch test first.')
) AS v(product_name, size_label, precautions)
WHERE p.name = v.product_name;

-- A few products with low stock, so the admin low-stock count has something to show.
UPDATE products SET stock_quantity = 3
WHERE name IN ('Night Renewal Retinol Serum', 'Bright Eyes Caffeine Gel') AND stock_quantity = 50;

-- What each product is "best for".
INSERT INTO product_concerns (product_id, concern_id)
SELECT p.id, sc.id
FROM (VALUES
  ('Gentle Foam Cleanser',        ARRAY['Dryness','Sensitivity']),
  ('Clarifying Gel Cleanser',     ARRAY['Acne','Oiliness','Clogged pores']),
  ('Hydra Balance Toner',         ARRAY['Dryness','Dullness']),
  ('Pore Refine Toner',           ARRAY['Clogged pores','Uneven texture','Oiliness']),
  ('Niacinamide 10% Serum',       ARRAY['Oiliness','Acne','Clogged pores','Dark spots']),
  ('Hyaluronic Water Serum',      ARRAY['Dryness','Dullness']),
  ('Bright C Serum',              ARRAY['Dark spots','Dullness']),
  ('Night Renewal Retinol Serum', ARRAY['Fine lines','Uneven texture','Acne']),
  ('Barrier Repair Cream',        ARRAY['Dryness','Sensitivity']),
  ('Oil-Free Water Gel',          ARRAY['Oiliness','Dryness']),
  ('Calm Cica Moisturizer',       ARRAY['Redness','Sensitivity']),
  ('Mineral Shield SPF 50',       ARRAY['Dark spots','Sensitivity','Redness']),
  ('Daily Light SPF 30',          ARRAY['Dark spots']),
  ('AHA Glow Exfoliant',          ARRAY['Dullness','Uneven texture','Dark spots']),
  ('Blemish Spot Gel',            ARRAY['Acne']),
  ('Redness Relief Cream',        ARRAY['Redness','Dark spots','Acne']),
  ('Clay Detox Mask',             ARRAY['Oiliness','Clogged pores']),
  ('Bright Eyes Caffeine Gel',    ARRAY['Fine lines','Dullness']),
  ('Barrier Repair Serum',        ARRAY['Dryness','Sensitivity','Dullness']),
  ('Calm Cloud Cleanser',         ARRAY['Sensitivity','Dryness','Redness']),
  ('Daily Dew SPF 50',            ARRAY['Dark spots','Dullness']),
  ('Cloud Gel Cream',             ARRAY['Dryness','Oiliness']),
  ('Hydrating Rose Toner',        ARRAY['Dryness','Dullness'])
) AS v(product_name, concern_names)
CROSS JOIN LATERAL unnest(v.concern_names) AS t(concern_name)
JOIN products p      ON p.name = v.product_name
JOIN skin_concerns sc ON sc.name = t.concern_name
ON CONFLICT DO NOTHING;
