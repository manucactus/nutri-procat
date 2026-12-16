import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getDaySnapshot,
  getMonthSummary,
  getNowTimeHM,
  getTodayYMD,
  isValidDateStr,
  isValidMonthStr,
  isValidTimeStr,
  roundHalf,
} from '../services/scoring.js';

const router = express.Router();
router.use(requireAuth);

function ensureDaySnapshotted(userDb, logDate) {
  const existingCount = userDb
    .prepare('SELECT COUNT(*) AS cnt FROM daily_logs WHERE log_date = ?')
    .get(logDate).cnt;

  if (existingCount === 0) {
    const activeNutrients = userDb
      .prepare(
        `SELECT id, name, icon, color, daily_target, importance, deficit_rule, excess_rule
         FROM nutrients WHERE active = 1`
      )
      .all();

    const insert = userDb.prepare(
      `INSERT OR IGNORE INTO daily_logs
       (log_date, nutrient_id, nutrient_name, nutrient_icon, nutrient_color,
        importance, deficit_rule, excess_rule, target_portions, consumed_portions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    );
    for (const n of activeNutrients) {
      insert.run(
        logDate,
        n.id,
        n.name,
        n.icon,
        n.color,
        n.importance || 'media',
        n.deficit_rule || 'normal',
        n.excess_rule || 'moderate',
        n.daily_target
      );
    }
  }
}

function getMealProgressMap(userDb, logDate) {
  const rows = userDb
    .prepare(
      `SELECT meal_id, nutrient_id, consumed_portions
       FROM daily_meal_logs
       WHERE log_date = ? AND consumed_portions > 0`
    )
    .all(logDate);

  const map = {};
  for (const r of rows) {
    if (!map[r.meal_id]) map[r.meal_id] = {};
    map[r.meal_id][r.nutrient_id] = Number(r.consumed_portions);
  }
  return map;
}

function buildDayResponse(userDb, dateStr, userCreatedDate, today, nowTime) {
  const monthStr = dateStr.slice(0, 7);
  const day = getDaySnapshot(userDb, dateStr, today, nowTime);
  const month = getMonthSummary(userDb, monthStr, userCreatedDate, today, nowTime);
  const mealProgress = getMealProgressMap(userDb, dateStr);

  return {
    day,
    mealProgress,
    monthly: {
      month: month.month,
      monthlyScore: month.monthlyScore,
      evaluatedDays: month.evaluatedDays,
      loggedDays: month.loggedDays,
      perfectDays: month.perfectDays,
      completedDays: month.completedDays,
      incompleteDays: month.incompleteDays,
      excessDays: month.excessDays,
      streak: month.streak,
      hasAnyActivity: month.hasAnyActivity,
      mascot: month.mascot,
      insights: month.insights || [],
    },
  };
}

function ensureDailyLogRow(userDb, dateStr, nutrientId) {
  let row = userDb
    .prepare('SELECT * FROM daily_logs WHERE log_date = ? AND nutrient_id = ?')
    .get(dateStr, nutrientId);

  if (!row) {
    const nutrient = userDb
      .prepare(
        `SELECT id, name, icon, color, daily_target, importance, deficit_rule, excess_rule
         FROM nutrients WHERE id = ?`
      )
      .get(nutrientId);
    if (!nutrient) return null;
    userDb
      .prepare(
        `INSERT INTO daily_logs
         (log_date, nutrient_id, nutrient_name, nutrient_icon, nutrient_color,
          importance, deficit_rule, excess_rule, target_portions, consumed_portions)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        dateStr,
        nutrient.id,
        nutrient.name,
        nutrient.icon,
        nutrient.color,
        nutrient.importance || 'media',
        nutrient.deficit_rule || 'normal',
        nutrient.excess_rule || 'moderate',
        nutrient.daily_target
      );
    row = userDb
      .prepare('SELECT * FROM daily_logs WHERE log_date = ? AND nutrient_id = ?')
      .get(dateStr, nutrientId);
  }
  return row;
}

function resolveNowTime(req) {
  const raw = req.query?.nowTime || req.body?.nowTime;
  return isValidTimeStr(raw) ? raw : getNowTimeHM();
}

router.get('/day/:date', (req, res) => {
  const dateStr = req.params.date;
  if (!isValidDateStr(dateStr)) {
    return res.status(400).json({ error: 'Formato de fecha inválido (esperado YYYY-MM-DD).' });
  }
  const today = isValidDateStr(req.query.today) ? req.query.today : getTodayYMD();
  const nowTime = resolveNowTime(req);

  return res.json(buildDayResponse(req.userDb, dateStr, req.user.createdDate, today, nowTime));
});

router.put('/day/:date/nutrient/:nutrientId', (req, res) => {
  const dateStr = req.params.date;
  const nutrientId = Number(req.params.nutrientId);

  if (!isValidDateStr(dateStr)) {
    return res.status(400).json({ error: 'Fecha inválida.' });
  }
  if (!Number.isInteger(nutrientId) || nutrientId <= 0) {
    return res.status(400).json({ error: 'Nutriente inválido.' });
  }

  const today = isValidDateStr(req.body?.today) ? req.body.today : getTodayYMD();
  const nowTime = resolveNowTime(req);

  ensureDaySnapshotted(req.userDb, dateStr);

  const row = ensureDailyLogRow(req.userDb, dateStr, nutrientId);
  if (!row) {
    return res.status(404).json({ error: 'Nutriente no encontrado.' });
  }

  let newConsumed;
  if (req.body?.delta !== undefined) {
    newConsumed = roundHalf(Number(row.consumed_portions) + Number(req.body.delta));
  } else if (req.body?.consumed !== undefined) {
    newConsumed = roundHalf(Number(req.body.consumed));
  } else {
    return res.status(400).json({ error: 'Indica delta o consumed.' });
  }

  if (!Number.isFinite(newConsumed)) {
    return res.status(400).json({ error: 'Valor de porciones inválido.' });
  }

  newConsumed = Math.max(0, Math.min(99, newConsumed));

  req.userDb
    .prepare(
      `UPDATE daily_logs
       SET consumed_portions = ?, updated_at = datetime('now')
       WHERE log_date = ? AND nutrient_id = ?`
    )
    .run(newConsumed, dateStr, nutrientId);

  return res.json(buildDayResponse(req.userDb, dateStr, req.user.createdDate, today, nowTime));
});

router.post('/day/:date/meal/:mealId/nutrient/:nutrientId', (req, res) => {
  const dateStr = req.params.date;
  const mealId = Number(req.params.mealId);
  const nutrientId = Number(req.params.nutrientId);

  if (!isValidDateStr(dateStr)) {
    return res.status(400).json({ error: 'Fecha inválida.' });
  }
  if (!Number.isInteger(mealId) || mealId <= 0 || !Number.isInteger(nutrientId) || nutrientId <= 0) {
    return res.status(400).json({ error: 'Comida o nutriente inválido.' });
  }

  const today = isValidDateStr(req.body?.today) ? req.body.today : getTodayYMD();
  const nowTime = resolveNowTime(req);
  const delta = req.body?.delta !== undefined ? roundHalf(Number(req.body.delta)) : 1;
  if (!Number.isFinite(delta) || delta === 0) {
    return res.status(400).json({ error: 'Delta inválido.' });
  }

  ensureDaySnapshotted(req.userDb, dateStr);
  const generalRow = ensureDailyLogRow(req.userDb, dateStr, nutrientId);
  if (!generalRow) {
    return res.status(404).json({ error: 'Nutriente no encontrado.' });
  }

  const existingMealRow = req.userDb
    .prepare(
      'SELECT consumed_portions FROM daily_meal_logs WHERE log_date = ? AND meal_id = ? AND nutrient_id = ?'
    )
    .get(dateStr, mealId, nutrientId);

  const prevMealConsumed = existingMealRow ? Number(existingMealRow.consumed_portions) : 0;
  const nextMealConsumed = Math.max(0, Math.min(99, roundHalf(prevMealConsumed + delta)));
  const actualDelta = Number((nextMealConsumed - prevMealConsumed).toFixed(2));

  req.userDb
    .prepare(
      `INSERT INTO daily_meal_logs (log_date, meal_id, nutrient_id, consumed_portions, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(log_date, meal_id, nutrient_id)
       DO UPDATE SET consumed_portions = excluded.consumed_portions, updated_at = datetime('now')`
    )
    .run(dateStr, mealId, nutrientId, nextMealConsumed);

  const nextGeneral = Math.max(
    0,
    Math.min(99, roundHalf(Number(generalRow.consumed_portions) + actualDelta))
  );
  req.userDb
    .prepare(
      `UPDATE daily_logs
       SET consumed_portions = ?, updated_at = datetime('now')
       WHERE log_date = ? AND nutrient_id = ?`
    )
    .run(nextGeneral, dateStr, nutrientId);

  return res.json(buildDayResponse(req.userDb, dateStr, req.user.createdDate, today, nowTime));
});

router.put('/day/:date/note', (req, res) => {
  const dateStr = req.params.date;
  if (!isValidDateStr(dateStr)) {
    return res.status(400).json({ error: 'Fecha inválida.' });
  }
  const note = String(req.body?.note || '').trim().slice(0, 500);
  req.userDb
    .prepare(
      `INSERT INTO daily_notes (log_date, note, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(log_date) DO UPDATE SET note = excluded.note, updated_at = datetime('now')`
    )
    .run(dateStr, note);

  return res.json({ ok: true, date: dateStr, note });
});

router.post('/day/:date/apply-meal/:mealId', (req, res) => {
  const dateStr = req.params.date;
  const mealId = Number(req.params.mealId);
  if (!isValidDateStr(dateStr)) {
    return res.status(400).json({ error: 'Fecha inválida.' });
  }
  const today = isValidDateStr(req.body?.today) ? req.body.today : getTodayYMD();
  const nowTime = resolveNowTime(req);

  const meal = req.userDb
    .prepare('SELECT id, name FROM meals WHERE id = ? AND active = 1')
    .get(mealId);
  if (!meal) {
    return res.status(404).json({ error: 'Comida no encontrada.' });
  }

  const mealItems = req.userDb
    .prepare(
      `SELECT mn.nutrient_id, mn.portions, n.name, n.icon, n.color, n.daily_target
       FROM meal_nutrients mn
       JOIN nutrients n ON n.id = mn.nutrient_id AND n.active = 1
       WHERE mn.meal_id = ? AND mn.portions > 0`
    )
    .all(mealId);

  if (mealItems.length === 0) {
    return res.status(400).json({ error: 'Esta comida no tiene porciones configuradas.' });
  }

  ensureDaySnapshotted(req.userDb, dateStr);

  let addedAny = false;
  for (const item of mealItems) {
    const existingMealRow = req.userDb
      .prepare(
        'SELECT consumed_portions FROM daily_meal_logs WHERE log_date = ? AND meal_id = ? AND nutrient_id = ?'
      )
      .get(dateStr, mealId, item.nutrient_id);

    const prevMealConsumed = existingMealRow ? Number(existingMealRow.consumed_portions) : 0;
    const targetForMeal = Number(item.portions);
    const remaining = roundHalf(targetForMeal - prevMealConsumed);
    if (remaining <= 0) continue;

    addedAny = true;

    req.userDb
      .prepare(
        `INSERT INTO daily_meal_logs (log_date, meal_id, nutrient_id, consumed_portions, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(log_date, meal_id, nutrient_id)
         DO UPDATE SET consumed_portions = excluded.consumed_portions, updated_at = datetime('now')`
      )
      .run(dateStr, mealId, item.nutrient_id, targetForMeal);

    const generalRow = ensureDailyLogRow(req.userDb, dateStr, item.nutrient_id);
    if (!generalRow) continue;
    const nextGeneral = Math.max(
      0,
      Math.min(99, roundHalf(Number(generalRow.consumed_portions) + remaining))
    );

    req.userDb
      .prepare(
        `UPDATE daily_logs
         SET consumed_portions = ?, updated_at = datetime('now')
         WHERE log_date = ? AND nutrient_id = ?`
      )
      .run(nextGeneral, dateStr, item.nutrient_id);
  }

  return res.json({
    mealName: meal.name,
    alreadyCompleted: !addedAny,
    ...buildDayResponse(req.userDb, dateStr, req.user.createdDate, today, nowTime),
  });
});

router.get('/month/:month', (req, res) => {
  const monthStr = req.params.month;
  if (!isValidMonthStr(monthStr)) {
    return res.status(400).json({ error: 'Formato de mes inválido (esperado YYYY-MM).' });
  }
  const today = isValidDateStr(req.query.today) ? req.query.today : getTodayYMD();
  const nowTime = resolveNowTime(req);
  const summary = getMonthSummary(req.userDb, monthStr, req.user.createdDate, today, nowTime);
  return res.json(summary);
});

router.get('/export', (req, res) => {
  const format = String(req.query.format || 'json').toLowerCase();
  const nutrients = req.userDb.prepare('SELECT * FROM nutrients ORDER BY sort_order ASC, id ASC').all();
  const logs = req.userDb
    .prepare('SELECT * FROM daily_logs ORDER BY log_date DESC, nutrient_id ASC')
    .all();
  const notes = req.userDb.prepare('SELECT * FROM daily_notes ORDER BY log_date DESC').all();

  if (format === 'csv') {
    const header = 'fecha,nutriente,importancia,regla_exceso,porciones_consumidas,meta_diaria,exceso\n';
    const lines = logs.map((l) => {
      const safeName = `"${String(l.nutrient_name).replace(/"/g, '""')}"`;
      const excess = l.consumed_portions > l.target_portions && l.excess_rule !== 'free' ? 'SI' : 'NO';
      return `${l.log_date},${safeName},${l.importance || 'media'},${l.excess_rule || 'moderate'},${l.consumed_portions},${l.target_portions},${excess}`;
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="nutri-procat-${req.user.username}.csv"`
    );
    return res.send('\uFEFF' + header + lines.join('\n'));
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="nutri-procat-${req.user.username}.json"`
  );
  return res.send(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        username: req.user.username,
        displayName: req.user.displayName,
        nutrients,
        logs,
        notes,
      },
      null,
      2
    )
  );
});

export default router;
