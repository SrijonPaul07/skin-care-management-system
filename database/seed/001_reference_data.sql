-- Reference and catalog data. Safe to run more than once (ON CONFLICT DO NOTHING).
-- All brands and products are FICTIONAL demo records, not real products.

INSERT INTO skin_types (name, description) VALUES
  ('Dry',         'Feels tight, may flake; produces little oil'),
  ('Oily',        'Shiny, larger pores; produces extra oil'),
  ('Combination', 'Oily T-zone with normal or dry cheeks'),
  ('Normal',      'Balanced; neither very oily nor very dry'),
  ('Sensitive',   'Reacts easily with redness, stinging or itching'),
  ('Unknown',     'Not sure yet')
ON CONFLICT (name) DO NOTHING;

INSERT INTO skin_concerns (name, description) VALUES
  ('Acne',           'Breakouts, blackheads or whiteheads'),
  ('Dryness',        'Tightness, flaking or rough patches'),
  ('Oiliness',       'Excess shine through the day'),
  ('Redness',        'Flushing or persistent red areas'),
  ('Dark spots',     'Marks left after acne or sun exposure'),
  ('Uneven texture', 'Bumpy or rough surface'),
  ('Sensitivity',    'Stinging or irritation from products'),
  ('Fine lines',     'Early lines around eyes and forehead')
ON CONFLICT (name) DO NOTHING;

INSERT INTO product_categories (name, description) VALUES
  ('Cleanser',    'Removes dirt, oil and makeup'),
  ('Toner',       'Balances and preps skin after cleansing'),
  ('Serum',       'Concentrated active ingredients'),
  ('Moisturizer', 'Hydrates and supports the skin barrier'),
  ('Sunscreen',   'Protects against UV damage'),
  ('Exfoliant',   'Removes dead skin cells'),
  ('Treatment',   'Targets a specific concern such as spots'),
  ('Face mask',   'Weekly or occasional intensive care'),
  ('Eye care',    'Products for the eye area'),
  ('Other',       'Anything that does not fit another category')
ON CONFLICT (name) DO NOTHING;

INSERT INTO ingredients (name, description) VALUES
  ('Niacinamide',        'Vitamin B3; helps oil control and barrier'),
  ('Salicylic Acid',     'BHA; exfoliates inside pores'),
  ('Glycolic Acid',      'AHA; exfoliates the surface'),
  ('Lactic Acid',        'Gentle AHA; exfoliates and hydrates'),
  ('Azelaic Acid',       'Helps with redness and dark spots'),
  ('Hyaluronic Acid',    'Draws water into the skin'),
  ('Glycerin',           'Humectant that keeps skin hydrated'),
  ('Ceramides',          'Lipids that support the skin barrier'),
  ('Squalane',           'Lightweight moisturizing oil'),
  ('Shea Butter',        'Rich emollient for dry skin'),
  ('Panthenol',          'Pro-vitamin B5; soothing'),
  ('Retinol',            'Vitamin A derivative; texture and lines'),
  ('Vitamin C',          'Antioxidant; brightening'),
  ('Benzoyl Peroxide',   'Targets acne-causing bacteria'),
  ('Zinc Oxide',         'Mineral UV filter'),
  ('Titanium Dioxide',   'Mineral UV filter'),
  ('Centella Asiatica',  'Soothing plant extract'),
  ('Aloe Vera',          'Soothing and hydrating'),
  ('Tea Tree Oil',       'Plant oil used on blemishes'),
  ('Caffeine',           'Used in eye products for puffiness'),
  ('Kaolin Clay',        'Absorbs excess oil'),
  ('Fragrance',          'Added scent; a common irritant'),
  ('Alcohol Denat.',     'Quick-drying solvent; can be drying')
ON CONFLICT (name) DO NOTHING;

-- Products: one VALUES row per product, joined to its category by name.
INSERT INTO products (name, brand, category_id, price, description, usage_instructions)
SELECT v.name, v.brand, c.id, v.price, v.description, v.usage
FROM (VALUES
  ('Gentle Foam Cleanser',        'Dewleaf',   'Cleanser',    650.00, 'Low-foam cleanser for daily use.',                    'Massage onto damp skin morning and night, then rinse.'),
  ('Clarifying Gel Cleanser',     'Lumen Lab', 'Cleanser',    720.00, 'Gel cleanser with salicylic acid for oily skin.',     'Use once a day, preferably at night.'),
  ('Hydra Balance Toner',         'Calmora',   'Toner',       540.00, 'Alcohol-free hydrating toner.',                       'Pat onto clean skin with hands.'),
  ('Pore Refine Toner',           'Lumen Lab', 'Toner',       610.00, 'Exfoliating toner for congested skin.',               'Use 3 times a week at night.'),
  ('Niacinamide 10% Serum',       'Lumen Lab', 'Serum',       890.00, 'Oil-control serum for shine and pores.',              'Apply 3 drops after toner, morning or night.'),
  ('Hyaluronic Water Serum',      'Dewleaf',   'Serum',       850.00, 'Lightweight hydration boost.',                        'Apply to damp skin before moisturizer.'),
  ('Bright C Serum',              'Sola',      'Serum',      1250.00, 'Vitamin C serum for dull skin.',                      'Use in the morning before sunscreen.'),
  ('Night Renewal Retinol Serum', 'Calmora',   'Serum',      1450.00, 'Gentle retinol for texture and fine lines.',          'Start twice a week at night. Always use sunscreen.'),
  ('Barrier Repair Cream',        'Dewleaf',   'Moisturizer', 980.00, 'Rich ceramide cream for dry skin.',                   'Apply as the last step at night.'),
  ('Oil-Free Water Gel',          'Pure Bay',  'Moisturizer', 760.00, 'Light gel moisturizer for oily skin.',                'Apply morning and night.'),
  ('Calm Cica Moisturizer',       'Calmora',   'Moisturizer', 920.00, 'Soothing moisturizer for sensitive skin.',            'Apply morning and night.'),
  ('Mineral Shield SPF 50',       'Sola',      'Sunscreen',   990.00, 'Mineral sunscreen, fragrance-free.',                  'Apply generously as the last morning step; reapply every 2 hours outdoors.'),
  ('Daily Light SPF 30',          'Pure Bay',  'Sunscreen',   780.00, 'Light lotion sunscreen for everyday use.',            'Apply as the last morning step.'),
  ('AHA Glow Exfoliant',          'Sola',      'Exfoliant',  1100.00, 'Glycolic and lactic acid exfoliant.',                 'Use 1-2 times a week at night. Avoid with retinol the same night.'),
  ('Blemish Spot Gel',            'Pure Bay',  'Treatment',   480.00, 'Targeted gel for single spots.',                      'Dab a thin layer on the spot at night.'),
  ('Redness Relief Cream',        'Calmora',   'Treatment',  1050.00, 'Azelaic acid cream for redness and marks.',           'Apply a thin layer once a day.'),
  ('Clay Detox Mask',             'Dewleaf',   'Face mask',   700.00, 'Kaolin clay mask for oily areas.',                    'Apply for 10 minutes once a week, then rinse.'),
  ('Bright Eyes Caffeine Gel',    'Lumen Lab', 'Eye care',    690.00, 'Cooling eye gel.',                                    'Tap gently around the eyes, morning and night.')
) AS v(name, brand, category, price, description, usage)
JOIN product_categories c ON c.name = v.category
ON CONFLICT (name, brand) DO NOTHING;

-- Product ingredients. The first `key_count` ingredients of each list are key ingredients.
-- unnest(...) WITH ORDINALITY turns each array into rows with a position number.
INSERT INTO product_ingredients (product_id, ingredient_id, is_key_ingredient)
SELECT p.id, i.id, (x.pos <= v.key_count)
FROM (VALUES
  ('Gentle Foam Cleanser',        ARRAY['Glycerin','Ceramides','Panthenol'], 1),
  ('Clarifying Gel Cleanser',     ARRAY['Salicylic Acid','Niacinamide','Glycerin','Fragrance'], 1),
  ('Hydra Balance Toner',         ARRAY['Hyaluronic Acid','Panthenol','Aloe Vera'], 1),
  ('Pore Refine Toner',           ARRAY['Glycolic Acid','Salicylic Acid','Alcohol Denat.','Glycerin'], 2),
  ('Niacinamide 10% Serum',       ARRAY['Niacinamide','Glycerin','Kaolin Clay'], 1),
  ('Hyaluronic Water Serum',      ARRAY['Hyaluronic Acid','Glycerin','Panthenol'], 1),
  ('Bright C Serum',              ARRAY['Vitamin C','Glycerin','Fragrance'], 1),
  ('Night Renewal Retinol Serum', ARRAY['Retinol','Squalane','Ceramides'], 1),
  ('Barrier Repair Cream',        ARRAY['Ceramides','Shea Butter','Glycerin','Squalane'], 2),
  ('Oil-Free Water Gel',          ARRAY['Hyaluronic Acid','Niacinamide','Glycerin','Fragrance'], 1),
  ('Calm Cica Moisturizer',       ARRAY['Centella Asiatica','Panthenol','Ceramides'], 1),
  ('Mineral Shield SPF 50',       ARRAY['Zinc Oxide','Titanium Dioxide','Glycerin'], 2),
  ('Daily Light SPF 30',          ARRAY['Titanium Dioxide','Glycerin','Alcohol Denat.','Fragrance'], 1),
  ('AHA Glow Exfoliant',          ARRAY['Glycolic Acid','Lactic Acid','Aloe Vera'], 2),
  ('Blemish Spot Gel',            ARRAY['Benzoyl Peroxide','Tea Tree Oil','Alcohol Denat.'], 1),
  ('Redness Relief Cream',        ARRAY['Azelaic Acid','Centella Asiatica','Glycerin'], 1),
  ('Clay Detox Mask',             ARRAY['Kaolin Clay','Tea Tree Oil','Aloe Vera'], 1),
  ('Bright Eyes Caffeine Gel',    ARRAY['Caffeine','Hyaluronic Acid','Panthenol'], 1)
) AS v(product_name, ingredient_names, key_count)
CROSS JOIN LATERAL unnest(v.ingredient_names) WITH ORDINALITY AS x(ingredient_name, pos)
JOIN products p    ON p.name = v.product_name
JOIN ingredients i ON i.name = x.ingredient_name
ON CONFLICT DO NOTHING;

-- Which skin types each product suits.
INSERT INTO product_skin_types (product_id, skin_type_id)
SELECT p.id, st.id
FROM (VALUES
  ('Gentle Foam Cleanser',        ARRAY['Dry','Normal','Sensitive','Combination']),
  ('Clarifying Gel Cleanser',     ARRAY['Oily','Combination']),
  ('Hydra Balance Toner',         ARRAY['Dry','Normal','Sensitive','Combination']),
  ('Pore Refine Toner',           ARRAY['Oily','Combination']),
  ('Niacinamide 10% Serum',       ARRAY['Oily','Combination','Normal']),
  ('Hyaluronic Water Serum',      ARRAY['Dry','Normal','Oily','Combination','Sensitive']),
  ('Bright C Serum',              ARRAY['Normal','Combination','Oily']),
  ('Night Renewal Retinol Serum', ARRAY['Normal','Combination','Oily','Dry']),
  ('Barrier Repair Cream',        ARRAY['Dry','Sensitive','Normal']),
  ('Oil-Free Water Gel',          ARRAY['Oily','Combination']),
  ('Calm Cica Moisturizer',       ARRAY['Sensitive','Dry','Normal']),
  ('Mineral Shield SPF 50',       ARRAY['Sensitive','Dry','Normal','Combination','Oily']),
  ('Daily Light SPF 30',          ARRAY['Oily','Combination','Normal']),
  ('AHA Glow Exfoliant',          ARRAY['Normal','Combination','Oily']),
  ('Blemish Spot Gel',            ARRAY['Oily','Combination']),
  ('Redness Relief Cream',        ARRAY['Sensitive','Combination','Normal']),
  ('Clay Detox Mask',             ARRAY['Oily','Combination']),
  ('Bright Eyes Caffeine Gel',    ARRAY['Dry','Normal','Oily','Combination','Sensitive'])
) AS v(product_name, skin_type_names)
CROSS JOIN LATERAL unnest(v.skin_type_names) AS t(skin_type_name)
JOIN products p   ON p.name = v.product_name
JOIN skin_types st ON st.name = t.skin_type_name
ON CONFLICT DO NOTHING;
