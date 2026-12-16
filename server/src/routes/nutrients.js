import express from 'express';
import { inferNutritionProfile } from '../db/userDb.js';
import { requireAuth } from '../middleware/auth.js';
import {
  DEFICIT_CONFIG,
  EXCESS_CONFIG,
  IMPORTANCE_CONFIG,
  getTodayYMD,
  roundHalf,
} from '../services/scoring.js';

const router = express.Router();
router.use(requireAuth);

const ALLOWED_COLORS = new Set([
  'rose', 'amber', 'yellow', 'sky', 'emerald', 'violet', 'orange', 'teal', 'pink', 'indigo',
]);

function makeSlug(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'nutriente';
}

function formatNutrient(r) {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    icon: r.icon,
    color: r.color,
    dailyTarget: r.daily_target,
    importance: r.importance || 'media',
    deficitRule: r.deficit_rule || 'normal',
    excessRule: r.excess_rule || 'moderate',
    sortOrder: r.sort_order,
  };
}

router.get('/', (req, res) => {
  const rows = req.userDb
    .prepare(
      `SELECT id, slug, name, icon, color, daily_target, importance, deficit_rule, excess_rule, sort_order, active
       FROM nutrients
       WHERE active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  return res.json({
    nutrients: rows.map(formatNutrient),
  });
});

router.post('/', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 40);
  const icon = String(req.body?.icon || 'utensils').trim().slice(0, 30);
  const colorRaw = String(req.body?.color || 'emerald').trim();
  const color = ALLOWED_COLORS.has(colorRaw) ? colorRaw : 'emerald';
  const dailyTarget = roundHalf(Number(req.body?.dailyTarget));

  if (!name) {
    return res.status(400).json({ error: 'El nombre del nutriente es obligatorio.' });
  }
  if (!Number.isFinite(dailyTarget) || dailyTarget < 0.5 || dailyTarget > 50) {
    return res.status(400).json({ error: 'La meta diaria debe estar entre 0.5 y 50 porciones.' });
  }

  const inferred = inferNutritionProfile(name);
  const importance = IMPORTANCE_CONFIG[req.body?.importance]
    ? req.body.importance
    : inferred.importance;
  const deficitRule = DEFICIT_CONFIG[req.body?.deficitRule]
    ? req.body.deficitRule
    : inferred.deficit_rule;
  const excessRule = EXCESS_CONFIG[req.body?.excessRule]
    ? req.body.excessRule
    : inferred.excess_rule;

  const maxOrder = req.userDb
    .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM nutrients')
    .get().m;

  const slug = makeSlug(name);
  const result = req.userDb
    .prepare(
      `INSERT INTO nutrients
       (slug, name, icon, color, daily_target, importance, deficit_rule, excess_rule, sort_order, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(slug, name, icon, color, dailyTarget, importance, deficitRule, excessRule, maxOrder + 1);

  const created = req.userDb
    .prepare(
      `SELECT id, slug, name, icon, color, daily_target, importance, deficit_rule, excess_rule, sort_order
       FROM nutrients WHERE id = ?`
    )
    .get(result.lastInsertRowid);

  // If today already has logs, also add this nutrient snapshot for today
  const today = getTodayYMD();
  const hasTodayLogs = req.userDb
    .prepare('SELECT COUNT(*) AS cnt FROM daily_logs WHERE log_date = ?')
    .get(today).cnt;
  if (hasTodayLogs > 0) {
    req.userDb
      .prepare(
        `INSERT OR IGNORE INTO daily_logs
         (log_date, nutrient_id, nutrient_name, nutrient_icon, nutrient_color,
          importance, deficit_rule, excess_rule, target_portions, consumed_portions)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        today,
        created.id,
        created.name,
        created.icon,
        created.color,
        created.importance,
        created.deficit_rule,
        created.excess_rule,
        created.daily_target
      );
  }

  return res.status(201).json({
    nutrient: formatNutrient(created),
  });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = req.userDb
    .prepare('SELECT * FROM nutrients WHERE id = ? AND active = 1')
    .get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Nutriente no encontrado.' });
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim().slice(0, 40) : existing.name;
  const icon = req.body?.icon !== undefined ? String(req.body.icon).trim().slice(0, 30) : existing.icon;
  const colorRaw = req.body?.color !== undefined ? String(req.body.color).trim() : existing.color;
  const color = ALLOWED_COLORS.has(colorRaw) ? colorRaw : existing.color;
  const dailyTarget =
    req.body?.dailyTarget !== undefined ? roundHalf(Number(req.body.dailyTarget)) : existing.daily_target;

  const importance =
    req.body?.importance !== undefined && IMPORTANCE_CONFIG[req.body.importance]
      ? req.body.importance
      : existing.importance || 'media';
  const deficitRule =
    req.body?.deficitRule !== undefined && DEFICIT_CONFIG[req.body.deficitRule]
      ? req.body.deficitRule
      : existing.deficit_rule || 'normal';
  const excessRule =
    req.body?.excessRule !== undefined && EXCESS_CONFIG[req.body.excessRule]
      ? req.body.excessRule
      : existing.excess_rule || 'moderate';

  if (!name) {
    return res.status(400).json({ error: 'El nombre del nutriente es obligatorio.' });
  }
  if (!Number.isFinite(dailyTarget) || dailyTarget < 0.5 || dailyTarget > 50) {
    return res.status(400).json({ error: 'La meta diaria debe estar entre 0.5 y 50 porciones.' });
  }

  req.userDb
    .prepare(
      `UPDATE nutrients
       SET name = ?, slug = ?, icon = ?, color = ?, daily_target = ?,
           importance = ?, deficit_rule = ?, excess_rule = ?
       WHERE id = ?`
    )
    .run(name, makeSlug(name), icon, color, dailyTarget, importance, deficitRule, excessRule, id);

  // Update today's & future snapshots while keeping historical days intact
  const today = getTodayYMD();
  req.userDb
    .prepare(
      `UPDATE daily_logs
       SET target_portions = ?, nutrient_name = ?, nutrient_icon = ?, nutrient_color = ?,
           importance = ?, deficit_rule = ?, excess_rule = ?
       WHERE nutrient_id = ? AND log_date >= ?`
    )
    .run(dailyTarget, name, icon, color, importance, deficitRule, excessRule, id, today);

  return res.json({
    nutrient: {
      id,
      slug: makeSlug(name),
      name,
      icon,
      color,
      dailyTarget,
      importance,
      deficitRule,
      excessRule,
      sortOrder: existing.sort_order,
    },
  });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = req.userDb
    .prepare('SELECT id FROM nutrients WHERE id = ? AND active = 1')
    .get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Nutriente no encontrado.' });
  }

  const activeCount = req.userDb
    .prepare('SELECT COUNT(*) AS cnt FROM nutrients WHERE active = 1')
    .get().cnt;

  if (activeCount <= 1) {
    return res.status(400).json({ error: 'Debes mantener al menos 1 nutriente activo.' });
  }

  req.userDb.prepare('UPDATE nutrients SET active = 0 WHERE id = ?').run(id);

  const today = getTodayYMD();
  req.userDb
    .prepare(
      'DELETE FROM daily_logs WHERE nutrient_id = ? AND log_date >= ? AND consumed_portions = 0'
    )
    .run(id, today);

  return res.json({ ok: true });
});

export default router;
