import express from 'express';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const VALID_GROUPS = new Set([
  'proteinas',
  'carbohidratos',
  'grasas',
  'lacteos',
  'frutas',
  'verduras',
  'hidratacion',
]);

const VALID_WEIGHT_UNITS = new Set(['g', 'ml', 'ud']);

function formatCustomItem(r) {
  return {
    id: r.id,
    itemKey: `custom:${r.id}`,
    groupKey: r.group_key,
    name: r.name,
    subgroup: r.subgroup || 'Personalizado',
    householdQty: Number(r.household_qty) || 1,
    householdUnit: r.household_unit || 'porción',
    weightQty: Number(r.weight_qty) || 0,
    weightUnit: r.weight_unit || 'g',
    note: r.note || '',
    isCustom: true,
  };
}

function getPayload(userDb) {
  const favRows = userDb
    .prepare('SELECT item_key FROM favorite_equivalences ORDER BY created_at DESC')
    .all();
  const customRows = userDb
    .prepare('SELECT * FROM custom_equivalences ORDER BY id DESC')
    .all();

  return {
    favorites: favRows.map((r) => r.item_key),
    customItems: customRows.map(formatCustomItem),
  };
}

router.get('/', (req, res) => {
  return res.json(getPayload(req.userDb));
});

router.post('/favorites/toggle', (req, res) => {
  const itemKey = String(req.body?.itemKey || '').trim().slice(0, 80);
  if (!itemKey) {
    return res.status(400).json({ error: 'itemKey es requerido.' });
  }

  const exists = req.userDb
    .prepare('SELECT item_key FROM favorite_equivalences WHERE item_key = ?')
    .get(itemKey);

  if (exists) {
    req.userDb.prepare('DELETE FROM favorite_equivalences WHERE item_key = ?').run(itemKey);
  } else {
    req.userDb
      .prepare('INSERT INTO favorite_equivalences (item_key) VALUES (?)')
      .run(itemKey);
  }

  return res.json({
    isFavorite: !exists,
    ...getPayload(req.userDb),
  });
});

router.post('/custom', (req, res) => {
  const groupKey = String(req.body?.groupKey || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const subgroup = String(req.body?.subgroup || 'Mi alimento').trim().slice(0, 30);
  const householdQty = Number(req.body?.householdQty);
  const householdUnit = String(req.body?.householdUnit || '').trim().slice(0, 40);
  const weightQty = Number(req.body?.weightQty || 0);
  const weightUnitRaw = String(req.body?.weightUnit || 'g').trim().toLowerCase();
  const weightUnit = VALID_WEIGHT_UNITS.has(weightUnitRaw) ? weightUnitRaw : 'g';
  const note = String(req.body?.note || '').trim().slice(0, 140);

  if (!VALID_GROUPS.has(groupKey)) {
    return res.status(400).json({ error: 'Grupo nutricional inválido.' });
  }
  if (!name) {
    return res.status(400).json({ error: 'El nombre del alimento es obligatorio.' });
  }
  if (!Number.isFinite(householdQty) || householdQty <= 0 || householdQty > 1000) {
    return res.status(400).json({ error: 'Ingresa una cantidad válida para la medida casera.' });
  }
  if (!householdUnit) {
    return res.status(400).json({ error: 'Indica la unidad de medida casera (ej. scoop, taza, rebanadas).' });
  }
  if (!Number.isFinite(weightQty) || weightQty < 0 || weightQty > 5000) {
    return res.status(400).json({ error: 'El peso en g/ml es inválido.' });
  }

  req.userDb
    .prepare(
      `INSERT INTO custom_equivalences
       (group_key, name, subgroup, household_qty, household_unit, weight_qty, weight_unit, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(groupKey, name, subgroup, householdQty, householdUnit, weightQty, weightUnit, note);

  return res.status(201).json(getPayload(req.userDb));
});

router.put('/custom/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = req.userDb
    .prepare('SELECT * FROM custom_equivalences WHERE id = ?')
    .get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Equivalencia personalizada no encontrada.' });
  }

  const groupKey = VALID_GROUPS.has(String(req.body?.groupKey || '').trim().toLowerCase())
    ? String(req.body.groupKey).trim().toLowerCase()
    : existing.group_key;
  const name = req.body?.name !== undefined ? String(req.body.name).trim().slice(0, 60) : existing.name;
  const subgroup =
    req.body?.subgroup !== undefined
      ? String(req.body.subgroup).trim().slice(0, 30) || 'Mi alimento'
      : existing.subgroup;
  const householdQty =
    req.body?.householdQty !== undefined ? Number(req.body.householdQty) : existing.household_qty;
  const householdUnit =
    req.body?.householdUnit !== undefined
      ? String(req.body.householdUnit).trim().slice(0, 40)
      : existing.household_unit;
  const weightQty =
    req.body?.weightQty !== undefined ? Number(req.body.weightQty) : existing.weight_qty;
  const weightUnitRaw =
    req.body?.weightUnit !== undefined
      ? String(req.body.weightUnit).trim().toLowerCase()
      : existing.weight_unit;
  const weightUnit = VALID_WEIGHT_UNITS.has(weightUnitRaw) ? weightUnitRaw : existing.weight_unit;
  const note = req.body?.note !== undefined ? String(req.body.note).trim().slice(0, 140) : existing.note;

  if (!name || !householdUnit || !Number.isFinite(householdQty) || householdQty <= 0) {
    return res.status(400).json({ error: 'Revisa los datos de tu equivalencia.' });
  }

  req.userDb
    .prepare(
      `UPDATE custom_equivalences
       SET group_key = ?, name = ?, subgroup = ?, household_qty = ?,
           household_unit = ?, weight_qty = ?, weight_unit = ?, note = ?
       WHERE id = ?`
    )
    .run(groupKey, name, subgroup, householdQty, householdUnit, weightQty, weightUnit, note, id);

  return res.json(getPayload(req.userDb));
});

router.delete('/custom/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = req.userDb
    .prepare('SELECT id FROM custom_equivalences WHERE id = ?')
    .get(id);

  if (!existing) {
    return res.status(404).json({ error: 'Equivalencia personalizada no encontrada.' });
  }

  req.userDb.prepare('DELETE FROM custom_equivalences WHERE id = ?').run(id);
  req.userDb
    .prepare('DELETE FROM favorite_equivalences WHERE item_key = ?')
    .run(`custom:${id}`);

  return res.json(getPayload(req.userDb));
});

export default router;
