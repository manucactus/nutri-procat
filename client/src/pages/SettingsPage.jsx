import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  GripVertical,
  KeyRound,
  LogOut,
  Minus,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import MealFormulaPills from '../components/MealFormulaPills.jsx';
import Modal from '../components/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { API_BASE, apiRequest } from '../lib/api.js';
import { formatPortion } from '../lib/date.js';
import {
  DEFICIT_OPTIONS,
  EXCESS_OPTIONS,
  IMPORTANCE_OPTIONS,
  NUTRIENT_COLORS,
  NUTRITION_ICONS,
  QUICK_TEMPLATES,
  getDeficitLabel,
  getExcessLabel,
  getImportanceLabel,
  getNutrientColor,
  getNutrientIcon,
} from '../lib/icons.js';
import { COLOR_MODES, THEMES } from '../lib/themes.js';

const MEAL_NAME_SUGGESTIONS = [
  { name: 'Desayuno', startTime: '07:00', endTime: '10:30' },
  { name: 'Colación AM', startTime: '10:30', endTime: '12:00' },
  { name: 'Almuerzo', startTime: '12:30', endTime: '15:30' },
  { name: 'Merienda / Once', startTime: '16:30', endTime: '18:30' },
  { name: 'Cena', startTime: '19:00', endTime: '22:00' },
  { name: 'Post-entreno', startTime: '', endTime: '' },
];

export default function SettingsPage({ showToast }) {
  const { user, logout } = useAuth();
  const { theme, colorMode, portionStep, bgPrefs, updatePreferences, updateBgPrefs } = useTheme();

  const [nutrients, setNutrients] = useState([]);
  const [meals, setMeals] = useState([]);
  const [mealSummary, setMealSummary] = useState([]);
  const [loading, setLoading] = useState(true);

  // Nutrient create/edit modal
  const [nutModalOpen, setNutModalOpen] = useState(false);
  const [editingNutrient, setEditingNutrient] = useState(null);
  const [nutForm, setNutForm] = useState({
    name: '',
    dailyTarget: 3,
    icon: 'utensils',
    color: 'emerald',
    importance: 'media',
    deficitRule: 'normal',
    excessRule: 'moderate',
  });
  const [savingNut, setSavingNut] = useState(false);

  // Meal create/edit modal
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState(null);
  const [mealForm, setMealForm] = useState({
    name: '',
    exampleText: '',
    startTime: '',
    endTime: '',
    portions: {},
  });
  const [savingMeal, setSavingMeal] = useState(false);
  const [syncingTargets, setSyncingTargets] = useState(false);

  // Drag-to-reorder meals (pointer events: works smoothly on touch mobile & desktop mouse)
  const [draggingMealId, setDraggingMealId] = useState(null);
  const mealsRef = useRef(meals);
  mealsRef.current = meals;
  const mealNodeRefs = useRef(new Map());
  const dragInfoRef = useRef({ activeId: null, initialOrder: '' });

  // Change password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [nutRes, mealRes] = await Promise.all([
        apiRequest('/nutrients'),
        apiRequest('/meals'),
      ]);
      setNutrients(nutRes.nutrients || []);
      setMeals(mealRes.meals || []);
      setMealSummary(mealRes.summaryByNutrient || []);
    } catch (err) {
      showToast?.(err.message || 'No se pudo cargar la configuración.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ---------- Nutrient CRUD ----------
  function openCreateNutrient(preset = null) {
    setEditingNutrient(null);
    setNutForm({
      name: preset?.name || '',
      dailyTarget: preset?.dailyTarget ?? 2,
      icon: preset?.icon || 'utensils',
      color: preset?.color || 'emerald',
      importance: preset?.importance || 'media',
      deficitRule: preset?.deficitRule || 'normal',
      excessRule: preset?.excessRule || 'moderate',
    });
    setNutModalOpen(true);
  }

  function openEditNutrient(n) {
    setEditingNutrient(n);
    setNutForm({
      name: n.name,
      dailyTarget: n.dailyTarget,
      icon: n.icon,
      color: n.color,
      importance: n.importance || 'media',
      deficitRule: n.deficitRule || 'normal',
      excessRule: n.excessRule || 'moderate',
    });
    setNutModalOpen(true);
  }

  async function handleSaveNutrient(e) {
    e.preventDefault();
    setSavingNut(true);
    try {
      const payload = {
        name: nutForm.name.trim(),
        dailyTarget: Number(nutForm.dailyTarget),
        icon: nutForm.icon,
        color: nutForm.color,
        importance: nutForm.importance,
        deficitRule: nutForm.deficitRule,
        excessRule: nutForm.excessRule,
      };
      if (editingNutrient) {
        await apiRequest(`/nutrients/${editingNutrient.id}`, {
          method: 'PUT',
          body: payload,
        });
        showToast?.('Nutriente actualizado');
      } else {
        await apiRequest('/nutrients', {
          method: 'POST',
          body: payload,
        });
        showToast?.('Nutriente agregado');
      }
      setNutModalOpen(false);
      await loadData();
    } catch (err) {
      showToast?.(err.message || 'No se pudo guardar.');
    } finally {
      setSavingNut(false);
    }
  }

  async function handleQuickTargetDelta(n, delta) {
    const next = Math.max(0.5, Math.min(50, Math.round((n.dailyTarget + delta) * 2) / 2));
    if (next === n.dailyTarget) return;
    try {
      await apiRequest(`/nutrients/${n.id}`, {
        method: 'PUT',
        body: { dailyTarget: next },
      });
      await loadData();
    } catch (err) {
      showToast?.(err.message || 'No se pudo actualizar la meta.');
    }
  }

  async function handleDeleteNutrient(n) {
    if (!window.confirm(`¿Quitar "${n.name}" de tus nutrientes diarios? Tu historial pasado se conservará.`)) {
      return;
    }
    try {
      await apiRequest(`/nutrients/${n.id}`, { method: 'DELETE' });
      showToast?.(`"${n.name}" eliminado`);
      await loadData();
    } catch (err) {
      showToast?.(err.message || 'No se pudo eliminar.');
    }
  }

  // ---------- Meal Plan CRUD ----------
  function openCreateMeal() {
    setEditingMeal(null);
    const initialPortions = {};
    for (const n of nutrients) initialPortions[n.id] = 0;
    setMealForm({
      name: '',
      exampleText: '',
      startTime: '',
      endTime: '',
      portions: initialPortions,
    });
    setMealModalOpen(true);
  }

  function openEditMeal(meal) {
    setEditingMeal(meal);
    const map = {};
    for (const n of nutrients) map[n.id] = 0;
    for (const it of meal.items || []) {
      map[it.nutrientId] = it.portions;
    }
    setMealForm({
      name: meal.name,
      exampleText: meal.exampleText || '',
      startTime: meal.startTime || '',
      endTime: meal.endTime || '',
      portions: map,
    });
    setMealModalOpen(true);
  }

  function adjustMealNutrient(nutrientId, delta) {
    setMealForm((prev) => {
      const current = Number(prev.portions[nutrientId] || 0);
      const next = Math.max(0, Math.min(50, Math.round((current + delta) * 2) / 2));
      return {
        ...prev,
        portions: { ...prev.portions, [nutrientId]: next },
      };
    });
  }

  async function handleSaveMeal(e) {
    e.preventDefault();
    setSavingMeal(true);
    try {
      const body = {
        name: mealForm.name.trim(),
        exampleText: mealForm.exampleText.trim(),
        startTime: mealForm.startTime,
        endTime: mealForm.endTime,
        portions: mealForm.portions,
      };
      if (editingMeal) {
        const res = await apiRequest(`/meals/${editingMeal.id}`, { method: 'PUT', body });
        setMeals(res.meals || []);
        setMealSummary(res.summaryByNutrient || []);
        showToast?.('Comida actualizada');
      } else {
        const res = await apiRequest('/meals', { method: 'POST', body });
        setMeals(res.meals || []);
        setMealSummary(res.summaryByNutrient || []);
        showToast?.('Comida agregada');
      }
      setMealModalOpen(false);
    } catch (err) {
      showToast?.(err.message || 'No se pudo guardar la comida.');
    } finally {
      setSavingMeal(false);
    }
  }

  async function handleDeleteMeal(meal) {
    if (!window.confirm(`¿Eliminar la comida "${meal.name}" de tu pauta?`)) return;
    try {
      const res = await apiRequest(`/meals/${meal.id}`, { method: 'DELETE' });
      setMeals(res.meals || []);
      setMealSummary(res.summaryByNutrient || []);
      showToast?.(`"${meal.name}" eliminada`);
    } catch (err) {
      showToast?.(err.message || 'No se pudo eliminar.');
    }
  }

  async function handleSyncTargets() {
    setSyncingTargets(true);
    try {
      const res = await apiRequest('/meals/sync-targets', { method: 'POST' });
      setMeals(res.meals || []);
      setMealSummary(res.summaryByNutrient || []);
      await loadData();
      showToast?.(
        res.updatedCount > 0
          ? `Metas diarias sincronizadas (${res.updatedCount} actualizadas)`
          : 'Tus metas diarias ya coinciden con tus comidas'
      );
    } catch (err) {
      showToast?.(err.message || 'No se pudo sincronizar.');
    } finally {
      setSyncingTargets(false);
    }
  }

  // ---------- Drag-to-reorder Meals ----------
  function handleMealDragStart(e, mealId) {
    if (mealsRef.current.length < 2) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unsupported
    }
    dragInfoRef.current = {
      activeId: mealId,
      initialOrder: mealsRef.current.map((m) => m.id).join(','),
    };
    setDraggingMealId(mealId);
  }

  function handleMealDragMove(e) {
    const activeId = dragInfoRef.current.activeId;
    if (!activeId) return;

    const currentList = mealsRef.current;
    const fromIdx = currentList.findIndex((m) => m.id === activeId);
    if (fromIdx === -1) return;

    const pointerY = e.clientY;
    let toIdx = fromIdx;

    for (let i = 0; i < currentList.length; i++) {
      const el = mealNodeRefs.current.get(currentList[i].id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (i < fromIdx && pointerY < midY) {
        toIdx = i;
        break;
      }
      if (i > fromIdx && pointerY > midY) {
        toIdx = i;
      }
    }

    if (toIdx !== fromIdx) {
      const next = [...currentList];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      mealsRef.current = next;
      setMeals(next);
    }
  }

  async function handleMealDragEnd(e) {
    const activeId = dragInfoRef.current.activeId;
    if (!activeId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const prevOrder = dragInfoRef.current.initialOrder;
    dragInfoRef.current = { activeId: null, initialOrder: '' };
    setDraggingMealId(null);

    const nextIds = mealsRef.current.map((m) => m.id);
    if (nextIds.join(',') !== prevOrder) {
      try {
        const res = await apiRequest('/meals/reorder', {
          method: 'PUT',
          body: { mealIds: nextIds },
        });
        setMeals(res.meals || []);
        setMealSummary(res.summaryByNutrient || []);
        showToast?.('Orden de comidas actualizado');
      } catch (err) {
        showToast?.(err.message || 'No se pudo guardar el nuevo orden.');
        await loadData();
      }
    }
  }

  // Live preview of formula pills inside Meal Modal
  const mealPreviewItems = nutrients
    .filter((n) => Number(mealForm.portions[n.id] || 0) > 0)
    .map((n) => ({
      nutrientId: n.id,
      name: n.name,
      icon: n.icon,
      color: n.color,
      portions: Number(mealForm.portions[n.id]),
    }));

  const hasTargetDiff = mealSummary.some((s) => s.plannedTotal >= 0.5 && s.diff !== 0);

  // ---------- Password Change ----------
  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (newPassword.length < 6) {
      setPwErr('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('Las contraseñas nuevas no coinciden.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await apiRequest('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setPwMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwErr(err.message || 'Error cambiando contraseña.');
    } finally {
      setPwBusy(false);
    }
  }

  const existingNamesLower = new Set(nutrients.map((n) => n.name.toLowerCase()));
  const availableTemplates = QUICK_TEMPLATES.filter(
    (t) => !existingNamesLower.has(t.name.toLowerCase())
  );

  return (
    <div className="section-stack">
      {/* ==================== 1. PLAN DE COMIDAS ==================== */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 8,
            flexWrap: 'wrap',
          }}
        >
          <h2 className="card-title" style={{ margin: 0 }}>
            <UtensilsCrossed size={18} style={{ color: 'var(--accent-strong)' }} />
            Plan de comidas ({meals.length})
          </h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateMeal}>
            <Plus size={16} />
            Agregar comida
          </button>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>
          Divide tus nutrientes en las comidas que tú quieras (Desayuno, Almuerzo, Cena, Colaciones...).
          Arrastra desde los puntos <strong>⋮⋮</strong> para cambiar el orden; se reflejará en el dashboard.
        </p>

        {loading ? (
          <div style={{ color: 'var(--text-muted)', fontWeight: 700 }}>Cargando pauta...</div>
        ) : meals.length === 0 ? (
          <div className="meal-example-box" style={{ textAlign: 'center' }}>
            Aún no tienes comidas configuradas. Toca &ldquo;Agregar comida&rdquo; para crear tu pauta.
          </div>
        ) : (
          <div className="section-stack" style={{ gap: 10 }}>
            {meals.map((meal) => (
              <div
                key={meal.id}
                ref={(el) => {
                  if (el) mealNodeRefs.current.set(meal.id, el);
                  else mealNodeRefs.current.delete(meal.id);
                }}
                className={`meal-card ${draggingMealId === meal.id ? 'is-dragging' : ''}`}
              >
                <div className="meal-header">
                  <div className="meal-title" style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="meal-drag-handle"
                      onPointerDown={(e) => handleMealDragStart(e, meal.id)}
                      onPointerMove={handleMealDragMove}
                      onPointerUp={handleMealDragEnd}
                      onPointerCancel={handleMealDragEnd}
                      title="Arrastrar para reordenar"
                      aria-label={`Arrastrar para reordenar ${meal.name}`}
                    >
                      <GripVertical size={18} />
                    </button>
                    {meal.name}
                    <span className="badge badge-accent">
                      {formatPortion(meal.totalPortions)} porc.
                    </span>
                    {meal.startTime && meal.endTime && (
                      <span
                        className="badge"
                        style={{ background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                      >
                        <Clock size={11} />
                        {meal.startTime}–{meal.endTime}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 34 }}
                      onClick={() => openEditMeal(meal)}
                      title="Editar comida"
                      aria-label={`Editar ${meal.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 34, color: 'var(--danger)' }}
                      onClick={() => handleDeleteMeal(meal)}
                      title="Eliminar comida"
                      aria-label={`Eliminar ${meal.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <MealFormulaPills items={meal.items} />

                {meal.exampleText && (
                  <div className="meal-example-box">{meal.exampleText}</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Comparison between planned meals sum vs daily targets */}
        {mealSummary.length > 0 && (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 16,
              background: 'var(--nested-glass)',
              border: '1px solid var(--border)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
                marginBottom: 8,
              }}
            >
              <span style={{ fontSize: '0.82rem', fontWeight: 900 }}>
                Total en comidas vs. Meta diaria
              </span>
              {hasTargetDiff && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={syncingTargets}
                  onClick={handleSyncTargets}
                >
                  <RefreshCw size={14} />
                  {syncingTargets ? 'Sincronizando...' : 'Igualar metas diarias'}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {mealSummary.map((s) => {
                const match = s.plannedTotal === s.dailyTarget;
                return (
                  <span
                    key={s.nutrientId}
                    className={`badge ${match ? 'badge-success' : 'badge-warning'}`}
                  >
                    {s.name}: {formatPortion(s.plannedTotal)} / {formatPortion(s.dailyTarget)}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ==================== 2. METAS DIARIAS DE NUTRIENTES ==================== */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 10,
            flexWrap: 'wrap',
          }}
        >
          <h2 className="card-title" style={{ margin: 0 }}>
            <Sliders size={18} style={{ color: 'var(--accent-strong)' }} />
            Nutrientes y metas diarias
          </h2>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openCreateNutrient()}
          >
            <Plus size={16} />
            Nuevo nutriente
          </button>
        </div>

        <div className="section-stack" style={{ gap: 9 }}>
          {nutrients.map((n) => {
            const Icon = getNutrientIcon(n.icon);
            const colorObj = getNutrientColor(n.color);
            return (
              <div
                key={n.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 16,
                  background: 'var(--nested-glass)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div
                    className="nutrient-icon-box"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      backgroundColor: colorObj.soft,
                      color: colorObj.hex,
                    }}
                  >
                    <Icon size={19} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 900, fontSize: '0.94rem' }}>{n.name}</div>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      Meta: {formatPortion(n.dailyTarget)} · {getImportanceLabel(n.importance)} ·{' '}
                      {getDeficitLabel(n.deficitRule)} · Exceso: {getExcessLabel(n.excessRule)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => handleQuickTargetDelta(n, -0.5)}
                    aria-label={`Reducir meta de ${n.name}`}
                  >
                    <Minus size={14} />
                  </button>
                  <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 900, fontSize: '0.92rem' }}>
                    {formatPortion(n.dailyTarget)}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => handleQuickTargetDelta(n, 0.5)}
                    aria-label={`Aumentar meta de ${n.name}`}
                  >
                    <Plus size={14} />
                  </button>

                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32 }}
                    onClick={() => openEditNutrient(n)}
                    title="Editar"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 32, height: 32, color: 'var(--danger)' }}
                    onClick={() => handleDeleteNutrient(n)}
                    title="Quitar"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {availableTemplates.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
              Catálogo nutricional precalibrado (1 toque para agregar con su nivel y reglas):
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {availableTemplates.map((tpl) => {
                const Icon = getNutrientIcon(tpl.icon);
                const colorObj = getNutrientColor(tpl.color);
                return (
                  <button
                    key={tpl.name}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openCreateNutrient(tpl)}
                    title={`Importancia: ${getImportanceLabel(tpl.importance)} · Exceso: ${getExcessLabel(tpl.excessRule)}`}
                    style={{ gap: 6 }}
                  >
                    <Icon size={14} style={{ color: colorObj.hex }} />
                    <span>+ {tpl.name}</span>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        opacity: 0.78,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: 'var(--nested-glass)',
                      }}
                    >
                      {getImportanceLabel(tpl.importance)}
                      {tpl.excessRule === 'free' ? ' · Libre' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ==================== 3. APARIENCIA Y TEMAS ==================== */}
      <section className="card">
        <h2 className="card-title">
          <Palette size={18} style={{ color: 'var(--accent-strong)' }} />
          Apariencia y temas
        </h2>

        <div className="section-stack">
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
              Modo de pantalla
            </div>
            <div className="mode-pills">
              {COLOR_MODES.map((m) => {
                const Icon = m.id === 'light' ? Sun : m.id === 'dark' ? Moon : Monitor;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`mode-pill ${colorMode === m.id ? 'active' : ''}`}
                    onClick={() => updatePreferences({ colorMode: m.id })}
                  >
                    <Icon size={16} />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
              Tema de color predefinido
            </div>
            <div className="theme-grid">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`theme-card ${theme === t.id ? 'active' : ''}`}
                  onClick={() => updatePreferences({ theme: t.id })}
                >
                  <div className="theme-swatch-row">
                    <span className="theme-swatch" style={{ background: t.swatch }} />
                    <span className="theme-swatch" style={{ background: t.swatch2, width: 16, height: 16 }} />
                    {theme === t.id && <Check size={16} style={{ color: 'var(--accent-strong)', marginLeft: 4 }} />}
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '0.88rem' }}>{t.name}</div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {t.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
              Fondo animado (Ondas topográficas punteadas)
            </div>
            <div className="section-stack" style={{ gap: 10 }}>
              <div className="bg-toggle-row">
                <div>
                  <div style={{ fontWeight: 900, fontSize: '0.9rem' }}>Efecto de ondas interactivas</div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    Puntuado multicolor adaptado a tu tema (se pausa en segundo plano)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={bgPrefs.enabled}
                  aria-label="Activar o desactivar fondo animado"
                  className={`toggle-switch ${bgPrefs.enabled ? 'is-on' : ''}`}
                  onClick={() => updateBgPrefs({ enabled: !bgPrefs.enabled })}
                >
                  <span className="toggle-switch-knob" />
                </button>
              </div>

              {bgPrefs.enabled && (
                <div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Intensidad visual del fondo
                  </div>
                  <div className="mode-pills">
                    {[
                      { value: 0.65, label: 'Sutil' },
                      { value: 1.0, label: 'Normal' },
                      { value: 1.35, label: 'Vibrante' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        className={`mode-pill ${Math.abs(bgPrefs.intensity - opt.value) < 0.1 ? 'active' : ''}`}
                        onClick={() => updateBgPrefs({ intensity: opt.value })}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
              Incremento por defecto en botones +/-
            </div>
            <div className="mode-pills" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <button
                type="button"
                className={`mode-pill ${portionStep === 0.5 ? 'active' : ''}`}
                onClick={() => updatePreferences({ portionStep: '0.5' })}
              >
                Medias porciones (±0.5)
              </button>
              <button
                type="button"
                className={`mode-pill ${portionStep === 1 ? 'active' : ''}`}
                onClick={() => updatePreferences({ portionStep: '1' })}
              >
                Porciones enteras (±1)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 4. MI CUENTA Y DATOS ==================== */}
      <section className="card">
        <h2 className="card-title">
          <KeyRound size={18} style={{ color: 'var(--accent-strong)' }} />
          Mi cuenta y respaldos ({user?.username})
        </h2>

        <div className="section-stack">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a
              href={`${API_BASE}/logs/export?format=csv`}
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <Download size={15} />
              Exportar CSV
            </a>
            <a
              href={`${API_BASE}/logs/export?format=json`}
              className="btn btn-secondary btn-sm"
              style={{ textDecoration: 'none' }}
            >
              <Download size={15} />
              Exportar JSON
            </a>
          </div>

          <form onSubmit={handlePasswordSubmit} className="section-stack" style={{ gap: 10 }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 900 }}>Cambiar mi contraseña</div>
            {pwErr && <div className="alert alert-error">{pwErr}</div>}
            {pwMsg && <div className="alert alert-success">{pwMsg}</div>}

            <input
              type="password"
              className="input"
              placeholder="Contraseña actual"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <input
              type="password"
              className="input"
              placeholder="Nueva contraseña (mín. 6 caracteres)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <input
              type="password"
              className="input"
              placeholder="Confirmar nueva contraseña"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={pwBusy}>
                {pwBusy ? 'Guardando...' : 'Actualizar contraseña'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={logout}
                style={{ color: 'var(--danger)' }}
              >
                <LogOut size={15} />
                Cerrar sesión
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* ==================== MODAL: CREAR / EDITAR NUTRIENTE ==================== */}
      <Modal
        open={nutModalOpen}
        title={editingNutrient ? 'Editar nutriente' : 'Agregar nutriente'}
        onClose={() => setNutModalOpen(false)}
      >
        <form onSubmit={handleSaveNutrient} className="section-stack">
          <div className="field">
            <label htmlFor="nut-name">Nombre</label>
            <input
              id="nut-name"
              type="text"
              className="input"
              placeholder="Ej. Verduras, Proteínas, Agua..."
              value={nutForm.name}
              onChange={(e) => setNutForm((f) => ({ ...f, name: e.target.value }))}
              required
              maxLength={40}
            />
          </div>

          <div className="field">
            <label htmlFor="nut-target">Meta diaria (porciones, acepta 0.5)</label>
            <input
              id="nut-target"
              type="number"
              step="0.5"
              min="0.5"
              max="50"
              className="input"
              value={nutForm.dailyTarget}
              onChange={(e) => setNutForm((f) => ({ ...f, dailyTarget: e.target.value }))}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="nut-importance">Nivel de importancia nutricional</label>
            <select
              id="nut-importance"
              className="select"
              value={nutForm.importance}
              onChange={(e) => setNutForm((f) => ({ ...f, importance: e.target.value }))}
            >
              {IMPORTANCE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} — {opt.hint}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label htmlFor="nut-deficit">Penalización por falta</label>
              <select
                id="nut-deficit"
                className="select"
                value={nutForm.deficitRule}
                onChange={(e) => setNutForm((f) => ({ ...f, deficitRule: e.target.value }))}
              >
                {DEFICIT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="nut-excess">Penalización por exceso</label>
              <select
                id="nut-excess"
                className="select"
                value={nutForm.excessRule}
                onChange={(e) => setNutForm((f) => ({ ...f, excessRule: e.target.value }))}
              >
                {EXCESS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>Ícono de nutrición</label>
            <div className="icon-picker-grid">
              {Object.entries(NUTRITION_ICONS).map(([key, info]) => {
                const Icon = info.component;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`icon-pick-btn ${nutForm.icon === key ? 'active' : ''}`}
                    onClick={() => setNutForm((f) => ({ ...f, icon: key }))}
                    title={info.label}
                  >
                    <Icon size={20} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <label>Color</label>
            <div className="color-picker-row">
              {NUTRIENT_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`color-dot-btn ${nutForm.color === c.id ? 'active' : ''}`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => setNutForm((f) => ({ ...f, color: c.id }))}
                  title={c.label}
                />
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={savingNut}>
            {savingNut ? 'Guardando...' : editingNutrient ? 'Guardar cambios' : 'Agregar nutriente'}
          </button>
        </form>
      </Modal>

      {/* ==================== MODAL: CREAR / EDITAR COMIDA ==================== */}
      <Modal
        open={mealModalOpen}
        title={editingMeal ? `Editar ${editingMeal.name}` : 'Nueva comida en tu pauta'}
        onClose={() => setMealModalOpen(false)}
      >
        <form onSubmit={handleSaveMeal} className="section-stack">
          <div className="field">
            <label htmlFor="meal-name">Nombre de la comida</label>
            <input
              id="meal-name"
              type="text"
              className="input"
              placeholder="Ej. Desayuno, Colación AM, Almuerzo..."
              value={mealForm.name}
              onChange={(e) => setMealForm((f) => ({ ...f, name: e.target.value }))}
              required
              maxLength={50}
            />
            {!editingMeal && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                {MEAL_NAME_SUGGESTIONS.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                    onClick={() =>
                      setMealForm((f) => ({
                        ...f,
                        name: s.name,
                        startTime: s.startTime,
                        endTime: s.endTime,
                      }))
                    }
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="field">
            <label>Rango horario (para calcular tu puntaje según la hora del día)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="field" style={{ gap: 4 }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  Desde
                </span>
                <input
                  type="time"
                  className="input"
                  value={mealForm.startTime}
                  onChange={(e) => setMealForm((f) => ({ ...f, startTime: e.target.value }))}
                />
              </div>
              <div className="field" style={{ gap: 4 }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  Hasta
                </span>
                <input
                  type="time"
                  className="input"
                  value={mealForm.endTime}
                  onChange={(e) => setMealForm((f) => ({ ...f, endTime: e.target.value }))}
                />
              </div>
            </div>
            {(mealForm.startTime || mealForm.endTime) && (
              <button
                type="button"
                className="btn-ghost"
                style={{ alignSelf: 'flex-start', fontSize: '0.74rem', padding: '2px 6px' }}
                onClick={() => setMealForm((f) => ({ ...f, startTime: '', endTime: '' }))}
              >
                Quitar horario (comida sin horario fijo)
              </button>
            )}
          </div>

          <div className="field">
            <label>Porciones de nutrientes en esta comida</label>
            <div className="section-stack" style={{ gap: 7 }}>
              {nutrients.map((n) => {
                const Icon = getNutrientIcon(n.icon);
                const colorObj = getNutrientColor(n.color);
                const qty = Number(mealForm.portions[n.id] || 0);
                return (
                  <div
                    key={n.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: qty > 0 ? colorObj.soft : 'var(--nested-glass)',
                      border: `1px solid ${qty > 0 ? `${colorObj.hex}44` : 'var(--border)'}`,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.88rem' }}>
                      <Icon size={16} style={{ color: colorObj.hex }} />
                      {n.name}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32 }}
                        disabled={qty <= 0}
                        onClick={() => adjustMealNutrient(n.id, -0.5)}
                      >
                        <Minus size={14} />
                      </button>
                      <span style={{ minWidth: 30, textAlign: 'center', fontWeight: 900 }}>
                        {formatPortion(qty)}
                      </span>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32 }}
                        onClick={() => adjustMealNutrient(n.id, 0.5)}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live visual formula preview */}
          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: 'var(--nested-glass)',
              border: '1px solid var(--border)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.76rem',
                fontWeight: 900,
                color: 'var(--text-muted)',
                marginBottom: 8,
              }}
            >
              <Sparkles size={13} />
              Resumen calculado automáticamente:
            </div>
            <MealFormulaPills
              items={mealPreviewItems}
              emptyText="Suma porciones arriba para ver el cálculo amigable aquí."
            />
          </div>

          <div className="field">
            <label htmlFor="meal-example">Ejemplo de comida (texto libre)</label>
            <textarea
              id="meal-example"
              className="textarea"
              placeholder="Ej. 2 huevos revueltos + 2 rebanadas de pan integral + 1 vaso de leche + 1 manzana"
              value={mealForm.exampleText}
              onChange={(e) => setMealForm((f) => ({ ...f, exampleText: e.target.value }))}
              maxLength={400}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={savingMeal}>
            {savingMeal ? 'Guardando...' : editingMeal ? 'Guardar comida' : 'Crear comida'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
