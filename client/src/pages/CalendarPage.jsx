import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Star,
  StickyNote,
} from 'lucide-react';
import MascotCard from '../components/MascotCard.jsx';
import { apiRequest } from '../lib/api.js';
import {
  formatFriendlyDate,
  formatMonthTitle,
  formatPortion,
  getMonthLeadingEmptyCells,
  getNowTimeHM,
  getTodayYMD,
  shiftMonth,
} from '../lib/date.js';
import { getNutrientColor, getNutrientIcon } from '../lib/icons.js';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function CalendarPage({ onJumpToDate, showToast }) {
  const [today, setToday] = useState(() => getTodayYMD());
  const currentMonth = today.slice(0, 7);

  const [month, setMonth] = useState(currentMonth);
  const [monthData, setMonthData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [selectedDay, setSelectedDay] = useState(today);
  const [dayPreview, setDayPreview] = useState(null);
  const [loadingDay, setLoadingDay] = useState(false);

  const loadMonth = useCallback(async (ym, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const freshToday = getTodayYMD();
      setToday(freshToday);
      const data = await apiRequest(
        `/logs/month/${ym}?today=${freshToday}&nowTime=${getNowTimeHM()}&_t=${Date.now()}`
      );
      setMonthData(data);
    } catch (err) {
      if (!silent) showToast?.(err.message || 'No se pudo cargar el calendario.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  const loadDayPreview = useCallback(async (ymd, silent = false) => {
    if (!ymd) return;
    if (!silent) setLoadingDay(true);
    try {
      const freshToday = getTodayYMD();
      const res = await apiRequest(
        `/logs/day/${ymd}?today=${freshToday}&nowTime=${getNowTimeHM()}&_t=${Date.now()}`
      );
      setDayPreview(res.day);
    } catch {
      if (!silent) setDayPreview(null);
    } finally {
      if (!silent) setLoadingDay(false);
    }
  }, []);

  useEffect(() => {
    loadMonth(month);
  }, [month, loadMonth]);

  useEffect(() => {
    if (selectedDay && selectedDay.startsWith(month)) {
      loadDayPreview(selectedDay);
    } else {
      setDayPreview(null);
    }
  }, [selectedDay, month, loadDayPreview]);

  // Real-time refresh when app regains focus/visibility or every 60s for schedule changes
  useEffect(() => {
    function handleResume() {
      if (document.visibilityState === 'hidden') return;
      loadMonth(month, true);
      if (selectedDay && selectedDay.startsWith(month)) {
        loadDayPreview(selectedDay, true);
      }
    }

    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    const interval = setInterval(handleResume, 60000);

    return () => {
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
      clearInterval(interval);
    };
  }, [month, selectedDay, loadMonth, loadDayPreview]);

  const leadingEmpty = getMonthLeadingEmptyCells(month);

  return (
    <div className="section-stack">
      <div className="date-nav">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setMonth((m) => shiftMonth(m, -1))}
          aria-label="Mes anterior"
        >
          <ChevronLeft size={20} />
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '1.05rem', fontWeight: 900 }}>{formatMonthTitle(month)}</div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            Histórico mensual en tiempo real
          </div>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setMonth((m) => shiftMonth(m, 1))}
          disabled={month >= currentMonth}
          aria-label="Mes siguiente"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {monthData && <MascotCard monthly={monthData} />}

      {monthData && (
        <div className="stats-row">
          <div className="stat-box">
            <div
              className="stat-value"
              style={{
                color: '#f59e0b',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <Star size={17} fill="currentColor" />
              {monthData.perfectDays ?? 0}
            </div>
            <div className="stat-label">Perfectos (&gt;95%)</div>
          </div>
          <div className="stat-box">
            <div className="stat-value" style={{ color: 'var(--success)' }}>
              {monthData.completedDays ?? 0}
            </div>
            <div className="stat-label">Cumplidos (75–95%)</div>
          </div>
          <div className="stat-box">
            <div className="stat-value" style={{ color: '#ef4444' }}>
              {monthData.incompleteDays ?? 0}
            </div>
            <div className="stat-label">Incompletos (&lt;75%)</div>
          </div>
        </div>
      )}

      <section className="card">
        <div className="calendar-weekdays">
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>

        {loading && !monthData ? (
          <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontWeight: 800 }}>
            Cargando calendario...
          </div>
        ) : (
          <div className="calendar-grid">
            {Array.from({ length: leadingEmpty }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {monthData?.days?.map((d) => (
              <button
                key={d.date}
                type="button"
                disabled={d.isFuture}
                onClick={() => setSelectedDay(d.date)}
                className={`cal-day status-${d.status} ${d.isFuture ? 'is-future' : ''} ${
                  d.isToday ? 'is-today' : ''
                } ${selectedDay === d.date ? 'is-selected' : ''}`}
                title={
                  d.status === 'perfect'
                    ? `${d.date}: Día perfecto (${d.score}%)`
                    : `${d.date}: ${d.score}%`
                }
              >
                <span>{d.day}</span>
                {d.totalConsumed > 0 &&
                  (d.status === 'perfect' ? (
                    <span className="cal-day-star" aria-label="Día perfecto">
                      <Star size={12} fill="currentColor" />
                    </span>
                  ) : (
                    <span className="cal-day-sub">{d.score}%</span>
                  ))}
                {d.hasNote && <span className="cal-note-dot" />}
              </button>
            ))}
          </div>
        )}

        <div className="calendar-legend">
          <span className="legend-item">
            <span
              className="legend-dot"
              style={{
                background: 'linear-gradient(135deg, var(--success), #f59e0b)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fef08a',
              }}
            >
              <Star size={8} fill="currentColor" />
            </span>
            Perfecto (&gt;95%)
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: 'var(--success)' }} />
            Cumplido (75–95%)
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#ef4444' }} />
            Incompleto (&lt;75%)
          </span>
          <span className="legend-item">
            <span
              className="legend-dot"
              style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-strong)' }}
            />
            Sin registro
          </span>
        </div>
      </section>

      {/* Selected Day Preview */}
      {dayPreview && (
        <section className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontWeight: 900, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>
                  {formatFriendlyDate(dayPreview.date).primary} ·{' '}
                  {formatFriendlyDate(dayPreview.date).secondary}
                </span>
                {dayPreview.summary.status === 'perfect' && (
                  <span className="badge badge-warning">
                    <Star size={11} fill="currentColor" />
                    Perfecto
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                Cumplimiento del día: {dayPreview.summary.score}%
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onJumpToDate(dayPreview.date)}
            >
              Ver / Editar día
              <ArrowRight size={15} />
            </button>
          </div>

          {loadingDay ? (
            <div style={{ color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.86rem' }}>
              Cargando detalle...
            </div>
          ) : (
            <div className="section-stack" style={{ gap: 8 }}>
              {dayPreview.items.map((it) => {
                const Icon = getNutrientIcon(it.icon);
                const colorObj = getNutrientColor(it.color);
                return (
                  <div
                    key={it.nutrientId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: it.isExcess ? 'var(--danger-soft)' : 'var(--bg)',
                      border: it.isExcess
                        ? '1px solid rgba(239, 68, 68, 0.35)'
                        : '1px solid var(--border)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.9rem' }}>
                      <Icon size={16} style={{ color: it.isExcess ? 'var(--danger)' : colorObj.hex }} />
                      {it.name}
                    </span>

                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 900, fontSize: '0.88rem' }}>
                      {formatPortion(it.consumed)} / {formatPortion(it.target)}
                      {it.isExcess && <AlertTriangle size={14} style={{ color: 'var(--danger)' }} />}
                      {(it.isCompleted || it.isFreeExtra) && (
                        <CheckCircle2 size={14} style={{ color: 'var(--success)' }} />
                      )}
                    </span>
                  </div>
                );
              })}

              {dayPreview.note && (
                <div className="meal-example-box" style={{ display: 'flex', gap: 7, alignItems: 'flex-start' }}>
                  <StickyNote size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{dayPreview.note}</span>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Monthly Breakdown by Nutrient */}
      {monthData?.nutrientStats?.length > 0 && (
        <section className="card">
          <h3 className="card-title">
            <BarChart3 size={18} style={{ color: 'var(--accent-strong)' }} />
            Resumen del mes por nutriente
          </h3>
          <div className="section-stack" style={{ gap: 10 }}>
            {monthData.nutrientStats.map((st) => {
              const Icon = getNutrientIcon(st.icon);
              const colorObj = getNutrientColor(st.color);
              const barPct = Math.min(100, st.avgPercent);
              const isOverBad = st.avgPercent > 100 && st.excessRule !== 'free';
              return (
                <div key={st.nutrientId}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.85rem',
                      fontWeight: 800,
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Icon size={15} style={{ color: colorObj.hex }} />
                      {st.name}
                    </span>
                    <span style={{ color: isOverBad ? 'var(--danger)' : 'var(--text-muted)' }}>
                      {st.avgPercent}% promedio · {st.excessDays} exceso{st.excessDays === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="nutrient-bar-track" style={{ height: 7 }}>
                    <div
                      className="nutrient-bar-fill"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: isOverBad ? 'var(--danger)' : colorObj.hex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
