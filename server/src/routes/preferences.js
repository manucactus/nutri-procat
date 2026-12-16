import express from 'express';
import { getUserPreferences, setUserPreferences } from '../db/userDb.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const VALID_MODES = new Set(['light', 'dark', 'system']);
const VALID_THEMES = new Set(['matcha', 'sakura', 'ocean', 'tangerine', 'lavender', 'slate']);
const VALID_STEPS = new Set(['0.5', '1']);

router.get('/', (req, res) => {
  return res.json({ preferences: getUserPreferences(req.userDb) });
});

router.put('/', (req, res) => {
  const updates = {};
  if (req.body?.colorMode !== undefined && VALID_MODES.has(String(req.body.colorMode))) {
    updates.colorMode = String(req.body.colorMode);
  }
  if (req.body?.theme !== undefined && VALID_THEMES.has(String(req.body.theme))) {
    updates.theme = String(req.body.theme);
  }
  if (req.body?.portionStep !== undefined && VALID_STEPS.has(String(req.body.portionStep))) {
    updates.portionStep = String(req.body.portionStep);
  }
  const prefs = setUserPreferences(req.userDb, updates);
  return res.json({ preferences: prefs });
});

export default router;
