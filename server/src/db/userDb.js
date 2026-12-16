import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

const dbCache = new Map();

export const DEFAULT_NUTRIENTS = [
  {
    slug: 'proteinas',
    name: 'Proteínas',
    icon: 'beef',
    color: 'rose',
    daily_target: 4,
    sort_order: 1,
    importance: 'esencial',
    deficit_rule: 'high',
    excess_rule: 'tolerant',
  },
  {
    slug: 'carbohidratos',
    name: 'Carbohidratos',
    icon: 'wheat',
    color: 'amber',
    daily_target: 4,
    sort_order: 2,
    importance: 'alta',
    deficit_rule: 'normal',
    excess_rule: 'moderate',
  },
  {
    slug: 'grasas',
    name: 'Grasas',
    icon: 'droplet',
    color: 'yellow',
    daily_target: 3,
    sort_order: 3,
    importance: 'media',
    deficit_rule: 'low',
    excess_rule: 'strict',
  },
  {
    slug: 'lacteos',
    name: 'Lácteos',
    icon: 'milk',
    color: 'sky',
    daily_target: 2,
    sort_order: 4,
    importance: 'complementaria',
    deficit_rule: 'normal',
    excess_rule: 'moderate',
  },
  {
    slug: 'frutas',
    name: 'Frutas',
    icon: 'apple',
    color: 'emerald',
    daily_target: 3,
    sort_order: 5,
    importance: 'complementaria',
    deficit_rule: 'low',
    excess_rule: 'soft',
  },
];

export const DEFAULT_PREFERENCES = {
  colorMode: 'system', // 'light' | 'dark' | 'system'
  theme: 'matcha',     // 'matcha' | 'sakura' | 'ocean' | 'tangerine' | 'lavender' | 'slate'
  portionStep: '0.5',  // '0.5' | '1'
};

export function inferNutritionProfile(nameOrSlug) {
  const s = String(nameOrSlug || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (/(prote|huevo|pollo|carne|pescado|atun|omega)/.test(s)) {
    return { importance: 'esencial', deficit_rule: 'high', excess_rule: 'tolerant' };
  }
  if (/(agua|hidrat)/.test(s)) {
    return { importance: 'alta', deficit_rule: 'high', excess_rule: 'free' };
  }
  if (/(verdur|vegetal|ensalad|fibra|hoja)/.test(s)) {
    return { importance: 'alta', deficit_rule: 'normal', excess_rule: 'free' };
  }
  if (/(grasa|aceite|palta|aguacate|fruto.?seco|nuez|almendra)/.test(s)) {
    return { importance: 'media', deficit_rule: 'low', excess_rule: 'strict' };
  }
  if (/(dulce|azucar|snack|postre|galleta|alcohol|bebida|ultra)/.test(s)) {
    return { importance: 'control', deficit_rule: 'none', excess_rule: 'strict' };
  }
  if (/(carbo|arroz|pan|pasta|cereal|avena|papa|integral)/.test(s)) {
    return { importance: 'alta', deficit_rule: 'normal', excess_rule: 'moderate' };
  }
  if (/(legumb|lentej|porot|garbanz)/.test(s)) {
    return { importance: 'alta', deficit_rule: 'normal', excess_rule: 'moderate' };
  }
  if (/(fruta|citric)/.test(s)) {
    return { importance: 'complementaria', deficit_rule: 'low', excess_rule: 'soft' };
  }
  if (/(lacte|leche|yogur|queso)/.test(s)) {
    return { importance: 'complementaria', deficit_rule: 'normal', excess_rule: 'moderate' };
  }
  if (/(cafe|te\b|infusion)/.test(s)) {
    return { importance: 'complementaria', deficit_rule: 'none', excess_rule: 'soft' };
  }
  return { importance: 'media', deficit_rule: 'normal', excess_rule: 'moderate' };
}

export function inferMealSchedule(mealName) {
  const s = String(mealName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (s.includes('desayun')) return { start_time: '07:00', end_time: '10:30' };
  if (s.includes('am') || s.includes('manana')) return { start_time: '10:30', end_time: '12:00' };
  if (s.includes('almuerz') || s.includes('comida')) return { start_time: '12:30', end_time: '15:30' };
  if (s.includes('once') || s.includes('meriend') || s.includes('tarde') || s.includes('pm') || s.includes('colacion')) {
    return { start_time: '16:30', end_time: '18:30' };
  }
  if (s.includes('cen') || s.includes('noche')) return { start_time: '19:00', end_time: '22:00' };
  return { start_time: '', end_time: '' };
}

function ensureColumn(db, table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    return true;
  }
  return false;
}

export function getUserFolder(username) {
  const safe = String(username || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{1,30}$/.test(safe)) {
    throw new Error('Nombre de usuario inválido para carpeta privada');
  }
  return path.join(config.usersDir, safe);
}

export function getUserDbPath(username) {
  return path.join(getUserFolder(username), 'nutri.db');
}

export function ensureUserDatabase(username) {
  const safe = String(username || '').trim().toLowerCase();
  if (dbCache.has(safe)) {
    return dbCache.get(safe);
  }

  const userDir = getUserFolder(safe);
  fs.mkdirSync(userDir, { recursive: true, mode: 0o700 });

  const dbPath = path.join(userDir, 'nutri.db');
  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS nutrients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'utensils',
      color TEXT NOT NULL DEFAULT 'emerald',
      daily_target REAL NOT NULL CHECK(daily_target > 0),
      importance TEXT NOT NULL DEFAULT 'media',
      deficit_rule TEXT NOT NULL DEFAULT 'normal',
      excess_rule TEXT NOT NULL DEFAULT 'moderate',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_date TEXT NOT NULL,
      nutrient_id INTEGER NOT NULL,
      nutrient_name TEXT NOT NULL,
      nutrient_icon TEXT NOT NULL,
      nutrient_color TEXT NOT NULL,
      importance TEXT NOT NULL DEFAULT 'media',
      deficit_rule TEXT NOT NULL DEFAULT 'normal',
      excess_rule TEXT NOT NULL DEFAULT 'moderate',
      target_portions REAL NOT NULL,
      consumed_portions REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(log_date, nutrient_id)
    );

    CREATE TABLE IF NOT EXISTS daily_notes (
      log_date TEXT PRIMARY KEY,
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS preferences (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      example_text TEXT NOT NULL DEFAULT '',
      start_time TEXT NOT NULL DEFAULT '',
      end_time TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meal_nutrients (
      meal_id INTEGER NOT NULL,
      nutrient_id INTEGER NOT NULL,
      portions REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (meal_id, nutrient_id),
      FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE,
      FOREIGN KEY (nutrient_id) REFERENCES nutrients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_meal_logs (
      log_date TEXT NOT NULL,
      meal_id INTEGER NOT NULL,
      nutrient_id INTEGER NOT NULL,
      consumed_portions REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (log_date, meal_id, nutrient_id)
    );

    CREATE TABLE IF NOT EXISTS custom_equivalences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_key TEXT NOT NULL,
      name TEXT NOT NULL,
      subgroup TEXT NOT NULL DEFAULT 'Personalizado',
      household_qty REAL NOT NULL DEFAULT 1,
      household_unit TEXT NOT NULL DEFAULT 'unidad',
      weight_qty REAL NOT NULL DEFAULT 0,
      weight_unit TEXT NOT NULL DEFAULT 'g',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS favorite_equivalences (
      item_key TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_daily_logs_date ON daily_logs(log_date);
    CREATE INDEX IF NOT EXISTS idx_meal_nutrients_meal ON meal_nutrients(meal_id);
    CREATE INDEX IF NOT EXISTS idx_daily_meal_logs_date ON daily_meal_logs(log_date);
    CREATE INDEX IF NOT EXISTS idx_custom_eq_group ON custom_equivalences(group_key);
  `);

  // Safe migrations for existing databases
  const addedNutImportance = ensureColumn(db, 'nutrients', 'importance', "TEXT NOT NULL DEFAULT 'media'");
  ensureColumn(db, 'nutrients', 'deficit_rule', "TEXT NOT NULL DEFAULT 'normal'");
  ensureColumn(db, 'nutrients', 'excess_rule', "TEXT NOT NULL DEFAULT 'moderate'");

  const addedLogImportance = ensureColumn(db, 'daily_logs', 'importance', "TEXT NOT NULL DEFAULT 'media'");
  ensureColumn(db, 'daily_logs', 'deficit_rule', "TEXT NOT NULL DEFAULT 'normal'");
  ensureColumn(db, 'daily_logs', 'excess_rule', "TEXT NOT NULL DEFAULT 'moderate'");

  const addedMealStart = ensureColumn(db, 'meals', 'start_time', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'meals', 'end_time', "TEXT NOT NULL DEFAULT ''");

  // Backfill smart nutrition profiles for pre-existing nutrients on first migration
  if (addedNutImportance) {
    const existingNuts = db.prepare('SELECT id, slug, name FROM nutrients').all();
    const updNut = db.prepare(
      'UPDATE nutrients SET importance = ?, deficit_rule = ?, excess_rule = ? WHERE id = ?'
    );
    for (const n of existingNuts) {
      const p = inferNutritionProfile(n.name || n.slug);
      updNut.run(p.importance, p.deficit_rule, p.excess_rule, n.id);
    }
  }

  if (addedLogImportance) {
    const existingLogs = db
      .prepare('SELECT DISTINCT nutrient_id, nutrient_name FROM daily_logs')
      .all();
    const updLog = db.prepare(
      'UPDATE daily_logs SET importance = ?, deficit_rule = ?, excess_rule = ? WHERE nutrient_id = ?'
    );
    for (const l of existingLogs) {
      const nut = db
        .prepare('SELECT importance, deficit_rule, excess_rule FROM nutrients WHERE id = ?')
        .get(l.nutrient_id);
      const p = nut || inferNutritionProfile(l.nutrient_name);
      updLog.run(p.importance, p.deficit_rule, p.excess_rule, l.nutrient_id);
    }
  }

  // Backfill sensible default time windows for pre-existing meals on first migration
  if (addedMealStart) {
    const existingMeals = db.prepare('SELECT id, name FROM meals').all();
    const updMeal = db.prepare('UPDATE meals SET start_time = ?, end_time = ? WHERE id = ?');
    for (const m of existingMeals) {
      const sched = inferMealSchedule(m.name);
      updMeal.run(sched.start_time, sched.end_time, m.id);
    }
  }

  // Seed default nutrients only on a brand-new user database
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM nutrients').get();
  if (countRow.cnt === 0) {
    const insert = db.prepare(
      `INSERT INTO nutrients
       (slug, name, icon, color, daily_target, importance, deficit_rule, excess_rule, sort_order, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    for (const n of DEFAULT_NUTRIENTS) {
      insert.run(
        n.slug,
        n.name,
        n.icon,
        n.color,
        n.daily_target,
        n.importance,
        n.deficit_rule,
        n.excess_rule,
        n.sort_order
      );
    }
  }

  // Seed default meals (Desayuno, Almuerzo, Cena) with default time ranges if empty
  const mealCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM meals').get();
  if (mealCountRow.cnt === 0) {
    const nutrientRows = db.prepare('SELECT id, slug FROM nutrients WHERE active = 1').all();
    const idBySlug = new Map(nutrientRows.map((r) => [r.slug, r.id]));

    const defaultMeals = [
      {
        name: 'Desayuno',
        example_text: 'Ej: Pan integral o avena, huevos o queso fresco, yogur/leche y 1 fruta.',
        start_time: '07:00',
        end_time: '10:30',
        sort_order: 1,
        portions: { proteinas: 1, carbohidratos: 1, lacteos: 1, frutas: 1 },
      },
      {
        name: 'Almuerzo',
        example_text: 'Ej: Pollo, pescado o carne magra con arroz/quinoa, ensalada con aceite de oliva y fruta.',
        start_time: '12:30',
        end_time: '15:30',
        sort_order: 2,
        portions: { proteinas: 2, carbohidratos: 2, grasas: 2, frutas: 1 },
      },
      {
        name: 'Cena',
        example_text: 'Ej: Tortilla de verduras o atún con papa cocida, palta, yogur natural y fruta.',
        start_time: '19:00',
        end_time: '22:00',
        sort_order: 3,
        portions: { proteinas: 1, carbohidratos: 1, grasas: 1, lacteos: 1, frutas: 1 },
      },
    ];

    const insertMeal = db.prepare(
      'INSERT INTO meals (name, example_text, start_time, end_time, sort_order, active) VALUES (?, ?, ?, ?, ?, 1)'
    );
    const insertMealNutrient = db.prepare(
      'INSERT INTO meal_nutrients (meal_id, nutrient_id, portions) VALUES (?, ?, ?)'
    );

    for (const m of defaultMeals) {
      const res = insertMeal.run(m.name, m.example_text, m.start_time, m.end_time, m.sort_order);
      const mealId = Number(res.lastInsertRowid);
      for (const [slug, qty] of Object.entries(m.portions)) {
        const nid = idBySlug.get(slug);
        if (nid && qty > 0) {
          insertMealNutrient.run(mealId, nid, qty);
        }
      }
    }
  }

  // Seed default preferences
  const prefInsert = db.prepare(
    'INSERT OR IGNORE INTO preferences (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(DEFAULT_PREFERENCES)) {
    prefInsert.run(k, String(v));
  }

  dbCache.set(safe, db);
  return db;
}

export function getUserPreferences(db) {
  const rows = db.prepare('SELECT key, value FROM preferences').all();
  const prefs = { ...DEFAULT_PREFERENCES };
  for (const row of rows) {
    prefs[row.key] = row.value;
  }
  return prefs;
}

export function setUserPreferences(db, updates) {
  const allowed = ['colorMode', 'theme', 'portionStep'];
  const upsert = db.prepare(
    `INSERT INTO preferences (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  for (const key of allowed) {
    if (updates[key] !== undefined) {
      upsert.run(key, String(updates[key]));
    }
  }
  return getUserPreferences(db);
}
