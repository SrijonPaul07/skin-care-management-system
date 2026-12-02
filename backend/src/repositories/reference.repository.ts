import { query, queryOne } from '../db/pool';

export function listSkinTypes() {
  return query('SELECT id, name, description FROM skin_types ORDER BY id');
}

export function listSkinConcerns() {
  return query('SELECT id, name, description FROM skin_concerns ORDER BY name');
}

/** Ingredients with how many products use each one (LEFT JOIN + GROUP BY). */
export function listIngredients() {
  return query(
    `SELECT i.id, i.name, i.description, COUNT(pi.product_id) AS product_count
     FROM ingredients i
     LEFT JOIN product_ingredients pi ON pi.ingredient_id = i.id
     GROUP BY i.id
     ORDER BY i.name`,
  );
}

export function createIngredient(name: string, description: string | null) {
  return queryOne(
    `INSERT INTO ingredients (name, description) VALUES ($1, $2)
     RETURNING id, name, description`,
    [name, description],
  );
}
