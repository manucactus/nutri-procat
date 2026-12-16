/**
 * Smart Nutritional Scoring Engine for Nutri-Procat (Option 1 + Schedule Pacing + Procat Diagnostics)
 *
 * 1. Each nutrient has:
 *    - importance:    'esencial' (3.0) | 'alta' (2.0) | 'media' (1.5) | 'complementaria' (1.1) | 'control' (0.8)
 *    - deficit_rule:  'high' (ratio^1.25) | 'normal' (ratio^1.0) | 'low' (ratio^0.75) | 'none' (no min penalty)
 *    - excess_rule:   'free' (0x, never red) | 'tolerant' (+20% grace, 0.55x) | 'soft' (+10% grace, 0.7x)
 *                     | 'moderate' (1.15x) | 'strict' (1.65x)
 *
 * 2. Schedule-aware pacing (for TODAY only, using client local time HH:MM):
 *    - Each meal can have a time range [start_time, end_time] (e.g. Desayuno 07:00-10:30).
 *    - Closed meals (end_time <= now) count 100% toward expected portions at this hour.
 *    - Active meals (start_time <= now < end_time) & upcoming meals do NOT penalize yet!
 *    - Excesses are ALWAYS checked against the FULL dailyTarget so eating early never triggers false excess.
 *    - Before the first meal window closes (if nothing logged yet), today is "en horario" and does not drag down the monthly score.
 *
 * 3. Procat diagnostics:
 *    - Generates targeted Spanish messages & alert chips highlighting priority deficits, critical excesses, and healthy free extras.
 */

export const IMPORTANCE_CONFIG = {
  esencial: { weight: 3.0, label: 'Esencial' },
  alta: { weight: 2.0, label: 'Alta' },
  media: { weight: 1.5, label: 'Media' },
  complementaria: { weight: 1.1, label: 'Complementaria' },
  control: { weight: 0.8, label: 'Control de tope' },
};

export const DEFICIT_CONFIG = {
  high: { exponent: 1.25, label: 'Alta' },
  normal: { exponent: 1.0, label: 'Normal' },
  low: { exponent: 0.75, label: 'Suave' },
  none: { exponent: 0, label: 'Sin exigencia' },
};

export const EXCESS_CONFIG = {
  free: { grace: Infinity, factor: 0, redThreshold: Infinity, label: 'Libre (no penaliza)' },
  tolerant: { grace: 0.2, factor: 0.55, redThreshold: 0.25, label: 'Tolerante' },
  soft: { grace: 0.1, factor: 0.7, redThreshold: 0.3, label: 'Suave' },
  moderate: { grace: 0, factor: 1.15, redThreshold: 0, label: 'Moderada' },
  strict: { grace: 0, factor: 1.65, redThreshold: 0, label: 'Estricta' },
};

export function isValidDateStr(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function isValidMonthStr(str) {
  if (!/^\d{4}-\d{2}$/.test(str)) return false;
  const [y, m] = str.split('-').map(Number);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12;
}

export function isValidTimeStr(str) {
  if (!str || typeof str !== 'string') return false;
  if (!/^\d{2}:\d{2}$/.test(str)) return false;
  const [h, m] = str.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export function timeToMinutes(str) {
  if (!isValidTimeStr(str)) return null;
  const [h, m] = str.split(':').map(Number);
  return h * 60 + m;
}

export function getNowTimeHM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

export function formatDateYMD(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getTodayYMD() {
  const now = new Date();
  return formatDateYMD(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function roundHalf(val) {
  return Math.round(Number(val) * 2) / 2;
}

function fmtPortion(val) {
  const n = Number(val) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

/**
 * Evaluate a single nutrient against:
 *  - fullTarget: full daily goal (used for progress display & excess detection)
 *  - expectedTarget: target expected at the current hour (<= fullTarget; equals fullTarget for past days)
 */
export function evaluateNutrient(consumed, fullTarget, profile = {}, expectedTargetOverride = null) {
  const c = Math.max(0, Number(consumed) || 0);
  const fullT = Math.max(0.5, Number(fullTarget) || 1);
  const expT =
    expectedTargetOverride !== null && expectedTargetOverride !== undefined
      ? Math.max(0, Math.min(fullT, Number(expectedTargetOverride)))
      : fullT;

  const importance = IMPORTANCE_CONFIG[profile.importance] ? profile.importance : 'media';
  const deficitRule = DEFICIT_CONFIG[profile.deficitRule ?? profile.deficit_rule]
    ? (profile.deficitRule ?? profile.deficit_rule)
    : 'normal';
  const excessRule = EXCESS_CONFIG[profile.excessRule ?? profile.excess_rule]
    ? (profile.excessRule ?? profile.excess_rule)
    : 'moderate';

  const weight = IMPORTANCE_CONFIG[importance].weight;
  const defCfg = DEFICIT_CONFIG[deficitRule];
  const excCfg = EXCESS_CONFIG[excessRule];

  const isOverFull = c > fullT;
  const overRatio = isOverFull ? (c - fullT) / fullT : 0;
  const excessAmount = isOverFull ? Number((c - fullT).toFixed(2)) : 0;

  const isFreeExtra = isOverFull && excessRule === 'free';
  const isExcess = isOverFull && excessRule !== 'free' && overRatio > excCfg.redThreshold;
  const isMildExcess = isOverFull && excessRule !== 'free' && !isExcess;
  const isCompleted = !isExcess && (c >= fullT || isFreeExtra);

  // Full-day score (0..1)
  const fullScoreRatio = computeScoreRatio(c, fullT, fullT, defCfg, excCfg);
  // Schedule-adjusted score (0..1)
  const pacedScoreRatio = computeScoreRatio(c, fullT, expT, defCfg, excCfg);

  const missingForPace =
    deficitRule === 'none' ? 0 : Math.max(0, Number((expT - c).toFixed(2)));
  const missingForDay =
    deficitRule === 'none' ? 0 : Math.max(0, Number((fullT - c).toFixed(2)));

  return {
    consumed: Number(c.toFixed(2)),
    target: Number(fullT.toFixed(2)),
    expectedTarget: Number(expT.toFixed(2)),
    ratio: Number((c / fullT).toFixed(3)),
    percent: Math.round((c / fullT) * 100),
    score: Math.round(pacedScoreRatio * 100),
    fullDayScore: Math.round(fullScoreRatio * 100),
    weight,
    importance,
    deficitRule,
    excessRule,
    isExcess,
    isMildExcess,
    isFreeExtra,
    isCompleted,
    excessAmount,
    missingForPace,
    missingForDay,
  };
}

function computeScoreRatio(consumed, fullTarget, evalTarget, defCfg, excCfg) {
  // Check excess strictly against fullTarget
  if (consumed > fullTarget) {
    if (excCfg.factor === 0) return 1.0; // free nutrient (verduras, agua, fibra)
    const overRatio = (consumed - fullTarget) / fullTarget;
    if (overRatio <= excCfg.grace) return 1.0;
    const penalty = (overRatio - excCfg.grace) * excCfg.factor;
    return Math.max(0, 1 - penalty);
  }

  // Upper-cap only nutrient (e.g., Dulces/Snacks) -> 100% if under cap
  if (defCfg.exponent === 0) {
    return 1.0;
  }

  // Nothing expected yet at this hour -> on-track (100%)
  if (evalTarget <= 0) {
    return 1.0;
  }

  if (consumed >= evalTarget) {
    return 1.0;
  }

  const ratio = Math.max(0, Math.min(1, consumed / evalTarget));
  return Math.pow(ratio, defCfg.exponent);
}

/**
 * Compute expected portions by nutrient at `nowTimeStr` based on user's scheduled meals.
 */
export function computeScheduleContext(userDb, nowTimeStr) {
  const nowTime = isValidTimeStr(nowTimeStr) ? nowTimeStr : getNowTimeHM();
  const nowMin = timeToMinutes(nowTime);

  const mealRows = userDb
    .prepare(
      `SELECT id, name, start_time, end_time, sort_order
       FROM meals
       WHERE active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const scheduledMeals = [];
  for (const m of mealRows) {
    const sMin = timeToMinutes(m.start_time);
    const eMin = timeToMinutes(m.end_time);
    if (sMin !== null && eMin !== null && eMin > sMin) {
      scheduledMeals.push({
        id: m.id,
        name: m.name,
        startTime: m.start_time,
        endTime: m.end_time,
        startMin: sMin,
        endMin: eMin,
      });
    }
  }

  if (scheduledMeals.length === 0) {
    return {
      active: false,
      nowTime,
      nowMin,
      closedCount: 0,
      totalScheduled: 0,
      currentMeal: null,
      nextMeal: null,
      dayFraction: 1,
      closedPortionsByNutrient: new Map(),
      plannedPortionsByNutrient: new Map(),
      allClosed: true,
    };
  }

  const mnRows = userDb
    .prepare('SELECT meal_id, nutrient_id, portions FROM meal_nutrients WHERE portions > 0')
    .all();

  const scheduledIdSet = new Set(scheduledMeals.map((m) => m.id));
  const closedIdSet = new Set();

  let currentMeal = null;
  let nextMeal = null;
  let earliestStart = Infinity;
  let latestEnd = -Infinity;

  const byStart = [...scheduledMeals].sort((a, b) => a.startMin - b.startMin);
  for (const m of byStart) {
    if (m.startMin < earliestStart) earliestStart = m.startMin;
    if (m.endMin > latestEnd) latestEnd = m.endMin;

    if (nowMin >= m.endMin) {
      closedIdSet.add(m.id);
    } else if (nowMin >= m.startMin && nowMin < m.endMin) {
      if (!currentMeal) currentMeal = m;
    } else if (nowMin < m.startMin) {
      if (!nextMeal) nextMeal = m;
    }
  }

  const closedPortionsByNutrient = new Map();
  const plannedPortionsByNutrient = new Map();

  for (const r of mnRows) {
    if (!scheduledIdSet.has(r.meal_id)) continue;
    const prevPlanned = plannedPortionsByNutrient.get(r.nutrient_id) || 0;
    plannedPortionsByNutrient.set(r.nutrient_id, Number((prevPlanned + Number(r.portions)).toFixed(2)));
    if (closedIdSet.has(r.meal_id)) {
      const prevClosed = closedPortionsByNutrient.get(r.nutrient_id) || 0;
      closedPortionsByNutrient.set(r.nutrient_id, Number((prevClosed + Number(r.portions)).toFixed(2)));
    }
  }

  let dayFraction = 1;
  if (latestEnd > earliestStart) {
    if (nowMin <= earliestStart) dayFraction = 0;
    else if (nowMin >= latestEnd) dayFraction = 1;
    else dayFraction = (nowMin - earliestStart) / (latestEnd - earliestStart);
  }

  return {
    active: true,
    nowTime,
    nowMin,
    closedCount: closedIdSet.size,
    totalScheduled: scheduledMeals.length,
    currentMeal: currentMeal
      ? { name: currentMeal.name, startTime: currentMeal.startTime, endTime: currentMeal.endTime }
      : null,
    nextMeal: nextMeal
      ? { name: nextMeal.name, startTime: nextMeal.startTime, endTime: nextMeal.endTime }
      : null,
    dayFraction: Number(dayFraction.toFixed(3)),
    closedPortionsByNutrient,
    plannedPortionsByNutrient,
    allClosed: closedIdSet.size === scheduledMeals.length,
  };
}

export function getExpectedTargetForNutrient(nutrientId, fullTarget, scheduleCtx) {
  if (!scheduleCtx || !scheduleCtx.active || scheduleCtx.allClosed) {
    return fullTarget;
  }

  const planned = scheduleCtx.plannedPortionsByNutrient.get(nutrientId) || 0;
  const closed = scheduleCtx.closedPortionsByNutrient.get(nutrientId) || 0;

  if (planned > 0) {
    const unassigned = Math.max(0, fullTarget - planned);
    // If no meals have closed yet, keep unassigned expected at 0 until the day progresses past first meal
    const unassignedExpected = scheduleCtx.closedCount === 0 ? 0 : unassigned * scheduleCtx.dayFraction;
    return Math.min(fullTarget, Number((closed + unassignedExpected).toFixed(2)));
  }

  // Nutrient not inside any scheduled meal (e.g. Agua): scale smoothly across the day once first meal closes
  if (scheduleCtx.closedCount === 0) {
    return 0;
  }
  return Math.min(fullTarget, Number((fullTarget * scheduleCtx.dayFraction).toFixed(2)));
}

/**
 * Evaluate all items of a single day with weighted Option 1 formula + optional schedule pacing.
 */
export function evaluateDayItems(items, scheduleCtx = null) {
  if (!items || items.length === 0) {
    return {
      score: 0,
      fullDayScore: 0,
      status: 'empty',
      hasExcess: false,
      totalConsumed: 0,
      totalTarget: 0,
      totalExpected: 0,
      completedCount: 0,
      excessCount: 0,
      nutrientCount: 0,
      isPendingSchedule: false,
      evaluatedItems: [],
      diagnostics: null,
    };
  }

  let weightedPacedSum = 0;
  let weightedFullSum = 0;
  let totalWeight = 0;
  let pacedWeight = 0;

  let hasExcess = false;
  let totalConsumed = 0;
  let totalTarget = 0;
  let totalExpected = 0;
  let completedCount = 0;
  let excessCount = 0;

  const evaluatedItems = [];

  for (const item of items) {
    const nid = item.nutrientId ?? item.nutrient_id ?? item.id;
    const consumed = item.consumed_portions ?? item.consumed ?? 0;
    const fullTarget = item.target_portions ?? item.target ?? item.daily_target ?? 1;
    const expectedTarget = scheduleCtx
      ? getExpectedTargetForNutrient(nid, fullTarget, scheduleCtx)
      : fullTarget;

    const ev = evaluateNutrient(
      consumed,
      fullTarget,
      {
        importance: item.importance,
        deficitRule: item.deficitRule ?? item.deficit_rule,
        excessRule: item.excessRule ?? item.excess_rule,
      },
      expectedTarget
    );

    const enriched = {
      ...item,
      nutrientId: nid,
      name: item.name ?? item.nutrient_name,
      ...ev,
    };
    evaluatedItems.push(enriched);

    totalWeight += ev.weight;
    weightedFullSum += ev.fullDayScore * ev.weight;

    // For paced score: include nutrients that are due (>0 expected), have excess, or already have consumption
    const includeInPace =
      !scheduleCtx ||
      !scheduleCtx.active ||
      scheduleCtx.allClosed ||
      ev.expectedTarget > 0 ||
      ev.consumed > 0 ||
      ev.isExcess;

    if (includeInPace) {
      pacedWeight += ev.weight;
      weightedPacedSum += ev.score * ev.weight;
    }

    totalConsumed += ev.consumed;
    totalTarget += ev.target;
    totalExpected += ev.expectedTarget;
    if (ev.isExcess) {
      hasExcess = true;
      excessCount += 1;
    } else if (ev.isCompleted) {
      completedCount += 1;
    }
  }

  const fullDayScore = totalWeight > 0 ? Math.round(weightedFullSum / totalWeight) : 0;

  // Before the first meal closes and with nothing logged yet, the day is still "en horario"
  const isPendingSchedule = Boolean(
    scheduleCtx &&
      scheduleCtx.active &&
      scheduleCtx.closedCount === 0 &&
      totalConsumed === 0 &&
      !hasExcess
  );

  const score = isPendingSchedule
    ? 100
    : pacedWeight > 0
    ? Math.round(weightedPacedSum / pacedWeight)
    : fullDayScore;

  let status = 'empty';
  if (totalConsumed > 0) {
    if (score > 95) {
      status = 'perfect';
    } else if (score >= 75) {
      status = 'completed';
    } else {
      status = 'incomplete';
    }
  }

  const diagnostics = buildDayDiagnostics(evaluatedItems, {
    score,
    fullDayScore,
    hasExcess,
    totalConsumed,
    isPendingSchedule,
    scheduleCtx,
  });

  return {
    score,
    fullDayScore,
    status,
    hasExcess,
    totalConsumed: Number(totalConsumed.toFixed(2)),
    totalTarget: Number(totalTarget.toFixed(2)),
    totalExpected: Number(totalExpected.toFixed(2)),
    completedCount,
    excessCount,
    nutrientCount: items.length,
    isPendingSchedule,
    evaluatedItems,
    diagnostics,
  };
}

function buildDayDiagnostics(evaluatedItems, ctx) {
  const excessItems = evaluatedItems
    .filter((it) => it.isExcess)
    .sort((a, b) => {
      const fa = EXCESS_CONFIG[a.excessRule]?.factor || 1;
      const fb = EXCESS_CONFIG[b.excessRule]?.factor || 1;
      return fb * b.excessAmount - fa * a.excessAmount;
    });

  const freeExtras = evaluatedItems.filter((it) => it.isFreeExtra);

  const deficitItems = evaluatedItems
    .filter((it) => it.missingForPace > 0 && it.deficitRule !== 'none')
    .sort((a, b) => {
      const sa = a.weight * (a.missingForPace / Math.max(0.5, a.expectedTarget || a.target));
      const sb = b.weight * (b.missingForPace / Math.max(0.5, b.expectedTarget || b.target));
      return sb - sa;
    });

  const alerts = [];

  for (const ex of excessItems.slice(0, 2)) {
    alerts.push({
      type: 'excess',
      nutrient: ex.name,
      detail: `+${fmtPortion(ex.excessAmount)} porc.`,
      severity: ex.excessRule,
    });
  }

  for (const def of deficitItems.slice(0, 2)) {
    alerts.push({
      type: 'deficit',
      nutrient: def.name,
      detail: `faltan ${fmtPortion(def.missingForPace)}`,
      importance: def.importance,
    });
  }

  for (const fe of freeExtras.slice(0, 1)) {
    alerts.push({
      type: 'free_extra',
      nutrient: fe.name,
      detail: `+${fmtPortion(fe.excessAmount)} libre`,
    });
  }

  let message = '';
  const sched = ctx.scheduleCtx;
  const isPaced = Boolean(sched && sched.active && !sched.allClosed);

  if (ctx.isPendingSchedule) {
    if (sched?.currentMeal) {
      message = `¡Buen día! Estás en horario de ${sched.currentMeal.name} (${sched.currentMeal.startTime}–${sched.currentMeal.endTime}). Aún vas a tiempo.`;
    } else if (sched?.nextMeal) {
      message = `¡Aún es temprano! Tu primera comida (${sched.nextMeal.name}) comienza a las ${sched.nextMeal.startTime}.`;
    } else {
      message = '¡Buen día! Aún vas a tiempo con tus comidas de hoy.';
    }
  } else if (excessItems.length > 0 && deficitItems.length > 0) {
    const topEx = excessItems[0];
    const topDef = deficitItems[0];
    message = `Desbalance detectado: exceso en ${topEx.name} (+${fmtPortion(topEx.excessAmount)}) y déficit en ${topDef.name} (faltan ${fmtPortion(topDef.missingForPace)}). Equilibra tu próxima comida.`;
  } else if (excessItems.length > 0) {
    const names = excessItems.slice(0, 2).map((e) => `${e.name} (+${fmtPortion(e.excessAmount)})`).join(' y ');
    const strictTip = excessItems[0].excessRule === 'strict'
      ? ' Ojo: es un nutriente de alta penalización por densidad energética.'
      : ' Modera las porciones el resto del día.';
    message = `Exceso en ${names}.${strictTip}`;
  } else if (deficitItems.length > 0) {
    const topDef = deficitItems[0];
    const names = deficitItems.slice(0, 2).map((d) => `${d.name} (-${fmtPortion(d.missingForPace)})`).join(' y ');
    const nextHint = isPaced && sched?.currentMeal
      ? ` Aprovecha ${sched.currentMeal.name} para cubrirlo.`
      : isPaced && sched?.nextMeal
      ? ` Priorízalo en ${sched.nextMeal.name} (${sched.nextMeal.startTime}).`
      : '';
    const priorityTag = topDef.importance === 'esencial' ? 'Déficit prioritario' : 'Déficit';
    message = `${priorityTag} según horario en ${names}.${nextHint}`;
  } else if (freeExtras.length > 0) {
    message = `¡Excelente! Te pasaste en ${freeExtras[0].name}, pero como es libre de penalización tu ritmo va impecable (${ctx.score}%).`;
  } else if (isPaced && ctx.score >= 95) {
    const nextPart = sched?.currentMeal
      ? ` En curso: ${sched.currentMeal.name} (${sched.currentMeal.startTime}–${sched.currentMeal.endTime}).`
      : sched?.nextMeal
      ? ` Próxima comida: ${sched.nextMeal.name} (${sched.nextMeal.startTime}).`
      : '';
    message = `¡Ritmo impecable a esta hora (${ctx.score}%)!${nextPart}`;
  } else if (ctx.score > 95) {
    message = '¡Día perfecto! Cumpliste todas tus metas sin excesos. Procat está orgullosísimo.';
  } else if (ctx.score >= 75) {
    message = '¡Muy buen avance! Vas bien encaminado con tus porciones.';
  } else {
    message = '¡Ánimo! Aún puedes sumar porciones para mejorar tu cumplimiento.';
  }

  return {
    message,
    alerts: alerts.slice(0, 3),
    excessCount: excessItems.length,
    deficitCount: deficitItems.length,
    schedule: sched && sched.active
      ? {
          active: true,
          nowTime: sched.nowTime,
          closedCount: sched.closedCount,
          totalScheduled: sched.totalScheduled,
          currentMeal: sched.currentMeal,
          nextMeal: sched.nextMeal,
          allClosed: sched.allClosed,
          isPendingSchedule: ctx.isPendingSchedule,
        }
      : { active: false },
  };
}

export function getMoodFromScore(score, customMessage = null) {
  if (score > 95) {
    return {
      mood: 'ecstatic',
      label: 'Muy contento',
      thresholdText: '> 95%',
      message:
        customMessage || '¡Impecable! Procat está orgullosísimo de tu constancia este mes.',
    };
  }
  if (score >= 75) {
    return {
      mood: 'happy',
      label: 'Alegre',
      thresholdText: '75% – 95%',
      message:
        customMessage || '¡Muy bien! Vas por un gran camino, sigue cuidando tus porciones.',
    };
  }
  return {
    mood: 'angry',
    label: 'Enojado',
    thresholdText: '< 75%',
    message:
      customMessage || '¡Ojo! Procat quiere verte cumplir mejor tus metas diarias este mes.',
  };
}

/**
 * Compute day data (nutrients + snapshot merge + evaluation + schedule pacing + note) for a given date.
 */
export function getDaySnapshot(userDb, logDate, todayOverride = null, nowTimeOverride = null) {
  const today = todayOverride && isValidDateStr(todayOverride) ? todayOverride : getTodayYMD();
  const isToday = logDate === today;
  const scheduleCtx = isToday ? computeScheduleContext(userDb, nowTimeOverride) : null;

  const activeNutrients = userDb
    .prepare(
      `SELECT id, slug, name, icon, color, daily_target, importance, deficit_rule, excess_rule, sort_order
       FROM nutrients
       WHERE active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const loggedRows = userDb
    .prepare(
      `SELECT nutrient_id, nutrient_name, nutrient_icon, nutrient_color,
              importance, deficit_rule, excess_rule, target_portions, consumed_portions
       FROM daily_logs
       WHERE log_date = ?`
    )
    .all(logDate);

  const loggedMap = new Map();
  for (const row of loggedRows) {
    loggedMap.set(row.nutrient_id, row);
  }

  const rawItems = [];
  const seenIds = new Set();

  // For PAST days that already have a recorded snapshot in daily_logs,
  // strictly evaluate ONLY the nutrients that were snapshotted on that day so
  // adding/editing/deleting nutrients today NEVER alters historical performance!
  if (!isToday && loggedRows.length > 0) {
    const orderById = new Map(activeNutrients.map((n) => [n.id, n.sort_order]));
    const activeIdSet = new Set(activeNutrients.map((n) => n.id));
    const sortedLogs = [...loggedRows].sort((a, b) => {
      const oa = orderById.has(a.nutrient_id) ? orderById.get(a.nutrient_id) : 9999;
      const ob = orderById.has(b.nutrient_id) ? orderById.get(b.nutrient_id) : 9999;
      return oa - ob || a.nutrient_id - b.nutrient_id;
    });

    for (const row of sortedLogs) {
      rawItems.push({
        nutrientId: row.nutrient_id,
        name: row.nutrient_name,
        icon: row.nutrient_icon,
        color: row.nutrient_color,
        target: row.target_portions,
        consumed: row.consumed_portions,
        importance: row.importance,
        deficitRule: row.deficit_rule,
        excessRule: row.excess_rule,
        archived: !activeIdSet.has(row.nutrient_id),
      });
    }
  } else {
    for (const n of activeNutrients) {
      seenIds.add(n.id);
      const logged = loggedMap.get(n.id);
      rawItems.push({
        nutrientId: n.id,
        name: n.name,
        icon: n.icon,
        color: n.color,
        target: logged ? logged.target_portions : n.daily_target,
        consumed: logged ? logged.consumed_portions : 0,
        importance: n.importance,
        deficitRule: n.deficit_rule,
        excessRule: n.excess_rule,
        archived: false,
      });
    }

    for (const row of loggedRows) {
      if (seenIds.has(row.nutrient_id)) continue;
      if (row.consumed_portions <= 0) continue;
      rawItems.push({
        nutrientId: row.nutrient_id,
        name: row.nutrient_name,
        icon: row.nutrient_icon,
        color: row.nutrient_color,
        target: row.target_portions,
        consumed: row.consumed_portions,
        importance: row.importance,
        deficitRule: row.deficit_rule,
        excessRule: row.excess_rule,
        archived: true,
      });
    }
  }

  const evalSummary = evaluateDayItems(rawItems, scheduleCtx);
  const noteRow = userDb
    .prepare('SELECT note FROM daily_notes WHERE log_date = ?')
    .get(logDate);

  return {
    date: logDate,
    isToday,
    items: evalSummary.evaluatedItems.map((it) => ({
      nutrientId: it.nutrientId,
      name: it.name,
      icon: it.icon,
      color: it.color,
      target: it.target,
      expectedTarget: it.expectedTarget,
      consumed: it.consumed,
      percent: it.percent,
      score: it.score,
      fullDayScore: it.fullDayScore,
      weight: it.weight,
      importance: it.importance,
      deficitRule: it.deficitRule,
      excessRule: it.excessRule,
      isExcess: it.isExcess,
      isMildExcess: it.isMildExcess,
      isFreeExtra: it.isFreeExtra,
      isCompleted: it.isCompleted,
      excessAmount: it.excessAmount,
      missingForPace: it.missingForPace,
      archived: it.archived,
    })),
    summary: {
      score: evalSummary.score,
      fullDayScore: evalSummary.fullDayScore,
      status: evalSummary.status,
      hasExcess: evalSummary.hasExcess,
      totalConsumed: evalSummary.totalConsumed,
      totalTarget: evalSummary.totalTarget,
      totalExpected: evalSummary.totalExpected,
      completedCount: evalSummary.completedCount,
      excessCount: evalSummary.excessCount,
      nutrientCount: evalSummary.nutrientCount,
      isPendingSchedule: evalSummary.isPendingSchedule,
      diagnostics: evalSummary.diagnostics,
    },
    note: noteRow ? noteRow.note : '',
  };
}

/**
 * Compute full monthly summary, calendar day statuses, nutrient insights, and Procat mascot score.
 */
export function getMonthSummary(userDb, monthStr, userCreatedDate, todayOverride, nowTimeOverride = null) {
  const [year, month] = monthStr.split('-').map(Number);
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = formatDateYMD(year, month, 1);
  const lastDay = formatDateYMD(year, month, daysInMonth);
  const today = todayOverride && isValidDateStr(todayOverride) ? todayOverride : getTodayYMD();
  const scheduleCtxToday = computeScheduleContext(userDb, nowTimeOverride);

  const logRows = userDb
    .prepare(
      `SELECT log_date, nutrient_id, nutrient_name, nutrient_icon, nutrient_color,
              importance, deficit_rule, excess_rule, target_portions, consumed_portions
       FROM daily_logs
       WHERE log_date >= ? AND log_date <= ?
       ORDER BY log_date ASC`
    )
    .all(firstDay, lastDay);

  const activeNutrients = userDb
    .prepare(
      `SELECT id, name, icon, color, daily_target, importance, deficit_rule, excess_rule
       FROM nutrients
       WHERE active = 1`
    )
    .all();

  const noteRows = userDb
    .prepare(
      `SELECT log_date, note FROM daily_notes
       WHERE log_date >= ? AND log_date <= ? AND TRIM(note) != ''`
    )
    .all(firstDay, lastDay);

  const notesByDate = new Map(noteRows.map((r) => [r.log_date, r.note]));

  const logsByDate = new Map();
  let earliestLoggedDate = null;

  for (const row of logRows) {
    if (!logsByDate.has(row.log_date)) {
      logsByDate.set(row.log_date, []);
    }
    logsByDate.get(row.log_date).push(row);
    if (row.consumed_portions > 0) {
      if (!earliestLoggedDate || row.log_date < earliestLoggedDate) {
        earliestLoggedDate = row.log_date;
      }
    }
  }

  const days = [];
  let perfectDays = 0;
  let completedDays = 0;
  let incompleteDays = 0;
  let excessDays = 0;
  let loggedDays = 0;
  let todayEval = null;

  const nutrientStatsMap = new Map();

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatDateYMD(year, month, d);
    const isToday = dateStr === today;
    let dayRows = logsByDate.get(dateStr) || [];

    // For today, if nothing logged yet, still evaluate active nutrients against scheduleCtxToday
    if (isToday && dayRows.length === 0) {
      dayRows = activeNutrients.map((n) => ({
        nutrient_id: n.id,
        nutrient_name: n.name,
        nutrient_icon: n.icon,
        nutrient_color: n.color,
        importance: n.importance,
        deficit_rule: n.deficit_rule,
        excess_rule: n.excess_rule,
        target_portions: n.daily_target,
        consumed_portions: 0,
      }));
    }

    const evalRes = evaluateDayItems(dayRows, isToday ? scheduleCtxToday : null);
    if (isToday) todayEval = evalRes;

    if (evalRes.status === 'perfect') perfectDays += 1;
    else if (evalRes.status === 'completed') completedDays += 1;
    else if (evalRes.status === 'incomplete') incompleteDays += 1;

    if (evalRes.hasExcess) excessDays += 1;

    if (evalRes.totalConsumed > 0) {
      loggedDays += 1;
      for (const ev of evalRes.evaluatedItems) {
        if (!nutrientStatsMap.has(ev.nutrientId)) {
          nutrientStatsMap.set(ev.nutrientId, {
            nutrientId: ev.nutrientId,
            name: ev.name,
            icon: ev.icon || ev.nutrient_icon,
            color: ev.color || ev.nutrient_color,
            importance: ev.importance,
            deficitRule: ev.deficitRule,
            excessRule: ev.excessRule,
            daysTracked: 0,
            excessDays: 0,
            completedDays: 0,
            totalConsumed: 0,
            totalTarget: 0,
          });
        }
        const st = nutrientStatsMap.get(ev.nutrientId);
        st.daysTracked += 1;
        if (ev.isExcess) st.excessDays += 1;
        if (ev.isCompleted) st.completedDays += 1;
        st.totalConsumed += ev.consumed;
        st.totalTarget += ev.target;
      }
    }

    days.push({
      date: dateStr,
      day: d,
      score: evalRes.score,
      fullDayScore: evalRes.fullDayScore,
      status: evalRes.status,
      hasExcess: evalRes.hasExcess,
      totalConsumed: evalRes.totalConsumed,
      totalTarget: evalRes.totalTarget,
      hasNote: notesByDate.has(dateStr),
      isFuture: dateStr > today,
      isToday,
      isPendingSchedule: evalRes.isPendingSchedule,
    });
  }

  let effectiveStart = userCreatedDate || firstDay;
  if (earliestLoggedDate && earliestLoggedDate < effectiveStart) {
    effectiveStart = earliestLoggedDate;
  }
  const windowStart = effectiveStart > firstDay ? effectiveStart : firstDay;
  const windowEnd = today < lastDay ? today : lastDay;

  let evaluatedDays = 0;
  let scoreSum = 0;
  let hasAnyActivityInWindow = false;

  if (windowStart <= windowEnd) {
    for (const dayInfo of days) {
      if (dayInfo.date >= windowStart && dayInfo.date <= windowEnd) {
        // Don't penalize the monthly score early in the morning before the first meal window closes
        if (dayInfo.isToday && dayInfo.isPendingSchedule) {
          continue;
        }
        evaluatedDays += 1;
        scoreSum += dayInfo.score;
        if (dayInfo.totalConsumed > 0) {
          hasAnyActivityInWindow = true;
        }
      }
    }
  }

  // If it's day 1 and morning before first meal closes (0 evaluatedDays so far), keep Procat cheerful/waiting
  const pendingFirstMorning = evaluatedDays === 0 && todayEval?.isPendingSchedule;
  const monthlyScore = pendingFirstMorning
    ? 100
    : evaluatedDays > 0
    ? Math.round(scoreSum / evaluatedDays)
    : 0;

  // Build smart monthly + today Procat message
  let smartMessage = null;
  if (todayEval?.diagnostics?.message) {
    smartMessage = todayEval.diagnostics.message;
  }
  const mascot = {
    ...getMoodFromScore(monthlyScore, smartMessage),
    alerts: todayEval?.diagnostics?.alerts || [],
    schedule: todayEval?.diagnostics?.schedule || { active: false },
  };

  let streak = 0;
  const reversed = [...days].filter((d) => !d.isFuture).reverse();
  for (let i = 0; i < reversed.length; i++) {
    const d = reversed[i];
    if (d.status === 'perfect' || d.status === 'completed') {
      streak += 1;
    } else if (i === 0 && d.isToday && d.isPendingSchedule) {
      continue;
    } else {
      break;
    }
  }

  const nutrientStats = Array.from(nutrientStatsMap.values()).map((st) => ({
    ...st,
    avgPercent: st.totalTarget > 0 ? Math.round((st.totalConsumed / st.totalTarget) * 100) : 0,
    totalConsumed: Number(st.totalConsumed.toFixed(1)),
    totalTarget: Number(st.totalTarget.toFixed(1)),
  }));

  const insights = buildMonthlyUserInsights({
    nutrientStats,
    loggedDays,
    completedDays: perfectDays + completedDays,
    excessDays,
    streak,
    monthlyScore,
  });

  return {
    month: monthStr,
    year,
    monthNumber: month,
    daysInMonth,
    today,
    windowStart,
    windowEnd,
    evaluatedDays,
    loggedDays,
    perfectDays,
    completedDays,
    incompleteDays,
    excessDays,
    streak,
    hasAnyActivity: hasAnyActivityInWindow || Boolean(pendingFirstMorning),
    monthlyScore,
    mascot,
    days,
    nutrientStats,
    insights,
  };
}

function buildMonthlyUserInsights({
  nutrientStats,
  loggedDays,
  completedDays,
  excessDays,
  streak,
  monthlyScore,
}) {
  const insights = [];

  if (loggedDays === 0) {
    return insights;
  }

  for (const st of nutrientStats) {
    if (st.daysTracked < 1) continue;

    // Deficit insight (below 85% average on required nutrients)
    if (st.deficitRule !== 'none' && st.avgPercent < 85) {
      const tipByType =
        st.importance === 'esencial'
          ? 'Al ser un nutriente esencial, intenta incluirlo en cada comida principal.'
          : st.excessRule === 'free'
          ? 'Recuerda que puedes sumarlo libremente sin riesgo de penalización por exceso.'
          : 'Un pequeño ajuste en tus colaciones o comidas principales te ayudará a acercarte al 100%.';

      insights.push({
        type: 'deficit',
        tag: `Bajo lo planificado · ${st.name}`,
        text: `Este mes has consumido menos ${st.name} de lo planificado (${st.avgPercent}% promedio en ${st.daysTracked} ${st.daysTracked === 1 ? 'día' : 'días'}). ${tipByType}`,
      });
    }

    // Recurring excess insight (only for non-free nutrients)
    if (st.excessRule !== 'free' && (st.excessDays >= 2 || (st.excessDays >= 1 && st.avgPercent > 110))) {
      const extraNote =
        st.excessRule === 'strict'
          ? 'Este grupo tiene alta densidad calórica, así que conviene medir bien las porciones.'
          : 'Intenta equilibrar sus porciones a lo largo de la semana.';

      insights.push({
        type: 'excess',
        tag: `Sobre lo planificado · ${st.name}`,
        text: `Este mes superaste tu meta de ${st.name} en ${st.excessDays} ${st.excessDays === 1 ? 'día' : 'días'} (${st.avgPercent}% promedio). ${extraNote}`,
      });
    }

    // Positive consistency insight
    if (st.daysTracked >= 2 && st.avgPercent >= 92 && st.excessDays === 0) {
      insights.push({
        type: 'positive',
        tag: `Buen ritmo · ${st.name}`,
        text: `¡Excelente constancia con ${st.name} este mes! Llevas un ${st.avgPercent}% promedio sin excesos en ${st.daysTracked} días registrados.`,
      });
    }
  }

  // Global monthly insights
  if (streak >= 3) {
    insights.push({
      type: 'positive',
      tag: `Racha activa · ${streak} días`,
      text: `¡Llevas ${streak} días seguidos cumpliendo tus metas! La constancia sostenida pesa mucho más que un solo día perfecto.`,
    });
  }

  if (loggedDays >= 3 && excessDays === 0) {
    insights.push({
      type: 'positive',
      tag: 'Sin excesos este mes',
      text: `Llevas ${loggedDays} días registrados este mes sin excesos críticos. Muy buen control de porciones.`,
    });
  } else if (excessDays >= 3) {
    insights.push({
      type: 'excess',
      tag: 'Control de excesos',
      text: `Este mes registras ${excessDays} días con excesos. Revisar tu pauta por comidas te puede ayudar a distribuir mejor las porciones y evitar hambre acumulada.`,
    });
  }

  if (completedDays >= 1 && loggedDays >= 2) {
    const pctGreen = Math.round((completedDays / loggedDays) * 100);
    if (pctGreen >= 75) {
      insights.push({
        type: 'positive',
        tag: 'Cumplimiento mensual',
        text: `Has cumplido completamente el ${pctGreen}% de los días registrados este mes (${completedDays} de ${loggedDays}). ¡Procat aprueba tu disciplina!`,
      });
    } else if (monthlyScore < 75) {
      insights.push({
        type: 'deficit',
        tag: 'Oportunidad de mejora',
        text: `Tu puntaje mensual está en ${monthlyScore}%. Enfócate primero en cumplir tus nutrientes esenciales (como Proteínas) para subir rápido tu rendimiento.`,
      });
    }
  }

  return insights;
}
