import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Hand,
  Minus,
  NotebookPen,
  Plus,
  PlusCircle,
  Save,
  UtensilsCrossed,
} from 'lucide-react';
import DailyTipsCard from '../components/DailyTipsCard.jsx';
import DateNavigator from '../components/DateNavigator.jsx';
import MascotCard from '../components/MascotCard.jsx';
import NutrientCard from '../components/NutrientCard.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { apiRequest } from '../lib/api.js';
import { formatPortion, getNowTimeHM, getTodayYMD, shiftDate } from '../lib/date.js';
import { getNutrientColor, getNutrientIcon } from '../lib/icons.js';

export default function DashboardPage({ selectedDate, onChangeDate, showToast }) {
  const { portionStep, updatePreferences } = useTheme();
  const [dayData, setDayData] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [meals, setMeals] = useState([]);
  const [mealProgress, setMealProgress] = useState({});
  const [showMealGuide, setShowMealGuide] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busyNutrient, setBusyNutrient] = useState(null);
  const [busyMealTile, setBusyMealTile] = useState(null);
  const [applyingMealId, setApplyingMealId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [slideAnim, setSlideAnim] = useState('');

  // Touch swipe tracking
  const touchStartRef = useRef({ x: 0, y: 0, time: 0 });

  const loadDay = useCallback(async (dateStr) => {
    setLoading(true);
    try {
      const today = getTodayYMD();
      const nowTime = getNowTimeHM();
      const [dayRes, mealsRes] = await Promise.all([
        apiRequest(`/logs/day/${dateStr}?today=${today}&nowTime=${nowTime}`),
        apiRequest('/meals'),
      ]);
      setDayData(dayRes.day);
      setMonthly(dayRes.monthly);
      setMealProgress(dayRes.mealProgress || {});
      setNoteDraft(dayRes.day?.note || '');
      setMeals(mealsRes.meals || []);
    } catch (err) {
      showToast?.(err.message || 'Error al cargar el día.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDay(selectedDate);
  }, [selectedDate, loadDay]);

  function triggerDateChange(nextDate, direction) {
    setSlideAnim(direction === 'left' ? 'anim-slide-left' : 'anim-slide-right');
    onChangeDate(nextDate);
    setTimeout(() => setSlideAnim(''), 250);
  }

  function handlePrevDay() {
    triggerDateChange(shiftDate(selectedDate, -1), 'right');
  }

  function handleNextDay() {
    const today = getTodayYMD();
    if (selectedDate >= today) return;
    triggerDateChange(shiftDate(selectedDate, 1), 'left');
  }

  function handleTouchStart(e) {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  }

  function handleTouchEnd(e) {
    if (!e.changedTouches.length) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const elapsed = Date.now() - touchStartRef.current.time;

    if (elapsed < 600 && Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx > 0) {
        handlePrevDay();
      } else {
        handleNextDay();
      }
    }
  }

  async function handleDelta(nutrientId, delta) {
    setBusyNutrient(nutrientId);
    try {
      const res = await apiRequest(`/logs/day/${selectedDate}/nutrient/${nutrientId}`, {
        method: 'PUT',
        body: { delta, today: getTodayYMD(), nowTime: getNowTimeHM() },
      });
      setDayData(res.day);
      setMonthly(res.monthly);
      if (res.mealProgress) setMealProgress(res.mealProgress);
    } catch (err) {
      showToast?.(err.message || 'No se pudo actualizar la porción.');
    } finally {
      setBusyNutrient(null);
    }
  }

  async function handleMealNutrientDelta(mealId, item, delta) {
    const key = `${mealId}-${item.nutrientId}`;
    setBusyMealTile(key);
    try {
      const res = await apiRequest(
        `/logs/day/${selectedDate}/meal/${mealId}/nutrient/${item.nutrientId}`,
        {
          method: 'POST',
          body: { delta, today: getTodayYMD(), nowTime: getNowTimeHM() },
        }
      );
      setDayData(res.day);
      setMonthly(res.monthly);
      setMealProgress(res.mealProgress || {});
    } catch (err) {
      showToast?.(err.message || 'No se pudo registrar la porción.');
    } finally {
      setBusyMealTile(null);
    }
  }

  async function handleApplyMeal(meal) {
    setApplyingMealId(meal.id);
    try {
      const res = await apiRequest(`/logs/day/${selectedDate}/apply-meal/${meal.id}`, {
        method: 'POST',
        body: { today: getTodayYMD(), nowTime: getNowTimeHM() },
      });
      setDayData(res.day);
      setMonthly(res.monthly);
      setMealProgress(res.mealProgress || {});
      showToast?.(
        res.alreadyCompleted
          ? `"${meal.name}" ya estaba completa`
          : `Porciones restantes de "${meal.name}" sumadas`
      );
    } catch (err) {
      showToast?.(err.message || 'No se pudo aplicar la comida.');
    } finally {
      setApplyingMealId(null);
    }
  }

  async function handleSaveNote(e) {
    e.preventDefault();
    setSavingNote(true);
    try {
      await apiRequest(`/logs/day/${selectedDate}/note`, {
        method: 'PUT',
        body: { note: noteDraft },
      });
      setDayData((prev) => (prev ? { ...prev, note: noteDraft } : prev));
      showToast?.('Nota guardada');
    } catch (err) {
      showToast?.(err.message || 'No se pudo guardar la nota.');
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div
      className={`section-stack swipe-zone ${slideAnim}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <DateNavigator
        date={selectedDate}
        onPrev={handlePrevDay}
        onNext={handleNextDay}
        onSelectDate={(d) => onChangeDate(d)}
        onToday={() => onChangeDate(getTodayYMD())}
      />

      <MascotCard monthly={monthly} daySummary={dayData?.summary} />

      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          alignSelf: 'flex-end',
          gap: 6,
          fontSize: '0.78rem',
          fontWeight: 800,
          color: 'var(--text-muted)',
          paddingRight: 4,
        }}
      >
        <Hand size={14} />
        Desliza a los lados para cambiar de día
      </div>

      {/* Expanded-by-default Interactive Meal Plan Guide */}
      {meals.length > 0 && (
        <section className="card" style={{ padding: '14px' }}>
          <button
            type="button"
            onClick={() => setShowMealGuide((v) => !v)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontWeight: 900,
              fontSize: '0.96rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <UtensilsCrossed size={17} style={{ color: 'var(--accent-strong)' }} />
              Pauta por comidas ({meals.length})
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {showMealGuide ? 'Ocultar' : 'Mostrar'}
              {showMealGuide ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </span>
          </button>

          {showMealGuide && (
            <div className="section-stack" style={{ marginTop: 10 }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                Toca cualquier nutriente para sumar 1 porción a esa comida y a tu total diario.
              </div>

              {meals.map((meal) => {
                const progForMeal = mealProgress[meal.id] || {};
                const allDone =
                  meal.items.length > 0 &&
                  meal.items.every((it) => (progForMeal[it.nutrientId] || 0) >= it.portions);
                const nowHM = getNowTimeHM();
                const isCurrentWindow =
                  dayData?.isToday &&
                  meal.startTime &&
                  meal.endTime &&
                  nowHM >= meal.startTime &&
                  nowHM < meal.endTime;

                return (
                  <div key={meal.id} className="meal-card">
                    <div className="meal-header">
                      <div className="meal-title" style={{ flexWrap: 'wrap' }}>
                        {meal.name}
                        {meal.startTime && meal.endTime && (
                          <span
                            className={`badge ${isCurrentWindow ? 'badge-accent' : ''}`}
                            style={
                              isCurrentWindow
                                ? undefined
                                : { background: 'var(--bg-subtle)', color: 'var(--text-muted)' }
                            }
                          >
                            <Clock size={11} />
                            {meal.startTime}–{meal.endTime}
                            {isCurrentWindow ? ' · Ahora' : ''}
                          </span>
                        )}
                        {allDone && (
                          <span className="badge badge-success">
                            <CheckCircle2 size={12} />
                            Lista
                          </span>
                        )}
                      </div>
                      {meal.items.length > 0 && (
                        <button
                          type="button"
                          className={`btn btn-sm ${allDone ? 'btn-secondary' : 'btn-primary'}`}
                          disabled={applyingMealId === meal.id || allDone}
                          onClick={() => handleApplyMeal(meal)}
                          title="Completar todas las porciones restantes de esta comida"
                        >
                          {allDone ? <CheckCircle2 size={15} /> : <PlusCircle size={15} />}
                          {applyingMealId === meal.id
                            ? 'Sumando...'
                            : allDone
                            ? 'Completada'
                            : 'Completar todo'}
                        </button>
                      )}
                    </div>

                    {meal.items.length > 0 ? (
                      <div className="meal-nut-grid">
                        {meal.items.map((it) => {
                          const Icon = getNutrientIcon(it.icon);
                          const colorObj = getNutrientColor(it.color);
                          const consumed = Number(progForMeal[it.nutrientId] || 0);
                          const target = Number(it.portions);
                          const pct = Math.min(100, Math.round((consumed / Math.max(0.5, target)) * 100));
                          const isExcess = consumed > target;
                          const isCompleted = !isExcess && consumed >= target;
                          const tileKey = `${meal.id}-${it.nutrientId}`;
                          const isBusy = busyMealTile === tileKey;

                          // Clicking adds 1 portion (or finishes a 0.5 remainder cleanly!)
                          const rem = Number((target - consumed).toFixed(2));
                          const addStep = rem > 0 && rem < 1 ? rem : 1;
                          const subStep = consumed > 0 && consumed < 1 ? consumed : 1;

                          const barColor = isExcess
                            ? 'var(--danger)'
                            : isCompleted
                            ? 'var(--success)'
                            : colorObj.hex;

                          return (
                            <div
                              key={it.nutrientId}
                              role="button"
                              tabIndex={0}
                              className={`meal-nut-tile ${isCompleted ? 'is-completed' : ''} ${
                                isExcess ? 'is-excess' : ''
                              }`}
                              onClick={() => {
                                if (!isBusy) handleMealNutrientDelta(meal.id, it, addStep);
                              }}
                              onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && !isBusy) {
                                  e.preventDefault();
                                  handleMealNutrientDelta(meal.id, it, addStep);
                                }
                              }}
                              aria-label={`Sumar ${addStep} porción de ${it.name} en ${meal.name}`}
                            >
                              <div className="meal-nut-tile-top">
                                <span
                                  className="meal-nut-tile-name"
                                  style={{ color: isExcess ? 'var(--danger)' : 'var(--text)' }}
                                >
                                  <Icon
                                    size={15}
                                    style={{ color: isExcess ? 'var(--danger)' : colorObj.hex, flexShrink: 0 }}
                                  />
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {it.name}
                                  </span>
                                </span>

                                {consumed > 0 ? (
                                  <button
                                    type="button"
                                    className="meal-nut-undo"
                                    disabled={isBusy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMealNutrientDelta(meal.id, it, -subStep);
                                    }}
                                    title={`Restar ${subStep} porción`}
                                    aria-label={`Restar ${subStep} porción de ${it.name}`}
                                  >
                                    <Minus size={13} />
                                  </button>
                                ) : (
                                  <Plus size={14} style={{ color: colorObj.hex, flexShrink: 0 }} />
                                )}
                              </div>

                              <div className="meal-nut-bar-track">
                                <div
                                  className="meal-nut-bar-fill"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: barColor,
                                  }}
                                />
                              </div>

                              <div className="meal-nut-tile-bottom">
                                <span
                                  style={{
                                    color: isExcess
                                      ? 'var(--danger)'
                                      : isCompleted
                                      ? 'var(--success)'
                                      : 'var(--text-muted)',
                                  }}
                                >
                                  {formatPortion(consumed)} / {formatPortion(target)}
                                </span>
                                {isExcess ? (
                                  <AlertTriangle size={13} style={{ color: 'var(--danger)' }} />
                                ) : isCompleted ? (
                                  <CheckCircle2 size={13} style={{ color: 'var(--success)' }} />
                                ) : (
                                  <span style={{ fontSize: '0.7rem', color: colorObj.hex }}>
                                    +{formatPortion(addStep)}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                        Sin porciones asignadas aún.
                      </span>
                    )}

                    {meal.exampleText && (
                      <div className="meal-example-box">{meal.exampleText}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {loading && !dayData ? (
        <div className="card" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontWeight: 800 }}>
          Cargando tus porciones...
        </div>
      ) : (
        <>
          <section className="card" aria-label="Nutrientes totales diarios">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 14,
              }}
            >
              <div>
                <h2 className="card-title" style={{ margin: 0 }}>
                  <BarChart3 size={18} style={{ color: 'var(--accent-strong)' }} />
                  Nutrientes totales diarios
                </h2>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', marginTop: 2 }}>
                  {dayData?.summary?.completedCount ?? 0} de {dayData?.summary?.nutrientCount ?? 0} metas cumplidas
                  {dayData?.summary?.excessCount > 0
                    ? ` · ${dayData.summary.excessCount} con exceso`
                    : ''}
                </div>
              </div>

              <div className="step-toggle" role="group" aria-label="Tamaño de paso al sumar/restar">
                <span style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--text-muted)', padding: '0 6px' }}>
                  Paso:
                </span>
                <button
                  type="button"
                  className={portionStep === 0.5 ? 'active' : ''}
                  onClick={() => updatePreferences({ portionStep: '0.5' })}
                >
                  ±0.5
                </button>
                <button
                  type="button"
                  className={portionStep === 1 ? 'active' : ''}
                  onClick={() => updatePreferences({ portionStep: '1' })}
                >
                  ±1
                </button>
              </div>
            </div>

            <div className="nutrients-grid">
              {dayData?.items?.map((item) => (
                <NutrientCard
                  key={item.nutrientId}
                  item={item}
                  step={portionStep}
                  onDelta={handleDelta}
                  busy={busyNutrient === item.nutrientId}
                  isToday={dayData?.isToday}
                />
              ))}
            </div>
          </section>

          <form onSubmit={handleSaveNote} className="card">
            <div className="card-title" style={{ marginBottom: 8 }}>
              <NotebookPen size={17} style={{ color: 'var(--accent-strong)' }} />
              Nota del día (opcional)
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <input
                type="text"
                className="input"
                placeholder="Ej. Entrenamiento intenso, comida fuera de casa..."
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                maxLength={500}
              />
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={savingNote || noteDraft === (dayData?.note || '')}
                style={{ flexShrink: 0 }}
              >
                <Save size={16} />
                {savingNote ? '...' : 'Guardar'}
              </button>
            </div>
          </form>

          <DailyTipsCard insights={monthly?.insights || []} />
        </>
      )}
    </div>
  );
}
