import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getTodayYMD, isValidTimeStr, roundHalf, timeToMinutes } from '../services/scoring.js';

const router = express.Router();
router.use(requireAuth);

function normalizeMealTimes(startRaw, endRaw) {
  const start = String(startRaw || '').trim();
  const end = String(endRaw || '').trim();
  if (!start && !end) return { startTime: '', endTime: '', error: null };
  if (!isValidTimeStr(start) || !isValidTimeStr(end)) {
    return { startTime: '', endTime: '', error: 'El horario debe tener formato HH:MM (ej. 07:00 y 10:30).' };
  }
  if (timeToMinutes(end) <= timeToMinutes(start)) {
    return { startTime: '', endTime: '', error: 'La hora de término debe ser mayor que la de inicio.' };
  }
  return { startTime: start, endTime: end, error: null };
}

function buildMealsPayload(userDb) {
  const meals = userDb
    .prepare(
      `SELECT id, name, example_text, start_time, end_time, sort_order
       FROM meals
       WHERE active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const nutrients = userDb
    .prepare(
      `SELECT id, slug, name, icon, color, daily_target, sort_order
       FROM nutrients
       WHERE active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const nutrientById = new Map(nutrients.map((n) => [n.id, n]));

  const mealNutrientRows = userDb
    .prepare('SELECT meal_id, nutrient_id, portions FROM meal_nutrients WHERE portions > 0')
    .all();

  const itemsByMeal = new Map();
  const plannedTotalsByNutrient = new Map();

  for (const row of mealNutrientRows) {
    const n = nutrientById.get(row.nutrient_id);
    if (!n) continue;
    if (!itemsByMeal.has(row.meal_id)) itemsByMeal.set(row.meal_id, []);
    itemsByMeal.get(row.meal_id).push({
      nutrientId: n.id,
      name: n.name,
      icon: n.icon,
      color: n.color,
      portions: Number(row.portions),
    });
    plannedTotalsByNutrient.set(
      n.id,
      Number(((plannedTotalsByNutrient.get(n.id) || 0) + Number(row.portions)).toFixed(2))
    );
  }

  const formattedMeals = meals.map((m) => {
    const items = (itemsByMeal.get(m.id) || []).sort((a, b) => {
      const na = nutrientById.get(a.nutrientId)?.sort_order ?? 0;
      const nb = nutrientById.get(b.nutrientId)?.sort_order ?? 0;
      return na - nb;
    });
    const totalPortions = Number(
      items.reduce((acc, it) => acc + it.portions, 0).toFixed(2)
    );
    return {
      id: m.id,
      name: m.name,
      exampleText: m.example_text,
      startTime: m.start_time || '',
      endTime: m.end_time || '',
      sortOrder: m.sort_order,
      items,
      totalPortions,
    };
  });

  const summaryByNutrient = nutrients.map((n) => {
    const planned = plannedTotalsByNutrient.get(n.id) || 0;
    return {
      nutrientId: n.id,
      name: n.name,
      icon: n.icon,
      color: n.color,
      dailyTarget: n.daily_target,
      plannedTotal: planned,
      diff: Number((planned - n.daily_target).toFixed(2)),
    };
  });

  return {
    meals: formattedMeals,
    summaryByNutrient,
  };
}

function saveMealPortions(userDb, mealId, portionsMap) {
  userDb.prepare('DELETE FROM meal_nutrients WHERE meal_id = ?').run(mealId);
  if (!portionsMap || typeof portionsMap !== 'object') return;

  const validNutrients = new Set(
    userDb
      .prepare('SELECT id FROM nutrients WHERE active = 1')
      .all()
      .map((r) => r.id)
  );

  const insert = userDb.prepare(
    'INSERT INTO meal_nutrients (meal_id, nutrient_id, portions) VALUES (?, ?, ?)'
  );

  for (const [key, rawVal] of Object.entries(portionsMap)) {
    const nutrientId = Number(key);
    const val = roundHalf(Number(rawVal));
    if (validNutrients.has(nutrientId) && Number.isFinite(val) && val > 0 && val <= 50) {
      insert.run(mealId, nutrientId, val);
    }
  }
}

router.get('/', (req, res) => {
  return res.json(buildMealsPayload(req.userDb));
});

router.post('/', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 50);
  const exampleText = String(req.body?.exampleText || '').trim().slice(0, 400);
  const portions = req.body?.portions || {};
  const times = normalizeMealTimes(req.body?.startTime, req.body?.endTime);

  if (!name) {
    return res.status(400).json({ error: 'El nombre de la comida es obligatorio.' });
  }
  if (times.error) {
    return res.status(400).json({ error: times.error });
  }

  const maxOrder = req.userDb
    .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM meals WHERE active = 1')
    .get().m;

  const result = req.userDb
    .prepare(
      'INSERT INTO meals (name, example_text, start_time, end_time, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)'
    )
    .run(name, exampleText, times.startTime, times.endTime, maxOrder + 1);

  const mealId = Number(result.lastInsertRowid);
  saveMealPortions(req.userDb, mealId, portions);

  return res.status(201).json(buildMealsPayload(req.userDb));
});

router.put('/reorder', (req, res) => {
  const rawIds = req.body?.mealIds;
  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    return res.status(400).json({ error: 'Debes enviar el arreglo mealIds.' });
  }

  const activeRows = req.userDb
    .prepare('SELECT id FROM meals WHERE active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const activeSet = new Set(activeRows.map((r) => r.id));

  const seen = new Set();
  const orderedIds = [];
  for (const raw of rawIds) {
    const id = Number(raw);
    if (activeSet.has(id) && !seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }
  // Append any remaining active meals not listed so none are lost
  for (const r of activeRows) {
    if (!seen.has(r.id)) orderedIds.push(r.id);
  }

  const updateOrder = req.userDb.prepare('UPDATE meals SET sort_order = ? WHERE id = ?');
  orderedIds.forEach((id, idx) => {
    updateOrder.run(idx + 1, id);
  });

  return res.json(buildMealsPayload(req.userDb));
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = req.userDb
    .prepare('SELECT * FROM meals WHERE id = ? AND active = 1')
    .get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Comida no encontrada.' });
  }

  const name =
    req.body?.name !== undefined
      ? String(req.body.name).trim().slice(0, 50)
      : existing.name;
  const exampleText =
    req.body?.exampleText !== undefined
      ? String(req.body.exampleText).trim().slice(0, 400)
      : existing.example_text;

  const times =
    req.body?.startTime !== undefined || req.body?.endTime !== undefined
      ? normalizeMealTimes(
          req.body?.startTime !== undefined ? req.body.startTime : existing.start_time,
          req.body?.endTime !== undefined ? req.body.endTime : existing.end_time
        )
      : { startTime: existing.start_time || '', endTime: existing.end_time || '', error: null };

  if (!name) {
    return res.status(400).json({ error: 'El nombre de la comida es obligatorio.' });
  }
  if (times.error) {
    return res.status(400).json({ error: times.error });
  }

  req.userDb
    .prepare('UPDATE meals SET name = ?, example_text = ?, start_time = ?, end_time = ? WHERE id = ?')
    .run(name, exampleText, times.startTime, times.endTime, id);

  if (req.body?.portions !== undefined) {
    saveMealPortions(req.userDb, id, req.body.portions);
  }

  return res.json(buildMealsPayload(req.userDb));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = req.userDb
    .prepare('SELECT id FROM meals WHERE id = ? AND active = 1')
    .get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Comida no encontrada.' });
  }

  req.userDb.prepare('DELETE FROM meal_nutrients WHERE meal_id = ?').run(id);
  req.userDb.prepare('UPDATE meals SET active = 0 WHERE id = ?').run(id);

  return res.json(buildMealsPayload(req.userDb));
});

/**
 * Sync daily nutrient targets to match the sum of portions planned across all active meals.
 * Only updates nutrients whose planned meal sum is >= 0.5.
 */
router.post('/sync-targets', (req, res) => {
  const payload = buildMealsPayload(req.userDb);
  const today = getTodayYMD();

  const updateNutrient = req.userDb.prepare(
    'UPDATE nutrients SET daily_target = ? WHERE id = ?'
  );
  const updateTodayLog = req.userDb.prepare(
    'UPDATE daily_logs SET target_portions = ? WHERE nutrient_id = ? AND log_date >= ?'
  );

  let updatedCount = 0;
  for (const s of payload.summaryByNutrient) {
    if (s.plannedTotal >= 0.5 && s.plannedTotal !== s.dailyTarget) {
      updateNutrient.run(s.plannedTotal, s.nutrientId);
      updateTodayLog.run(s.plannedTotal, s.nutrientId, today);
      updatedCount += 1;
    }
  }

  return res.json({
    ok: true,
    updatedCount,
    ...buildMealsPayload(req.userDb),
  });
});

export default router;
