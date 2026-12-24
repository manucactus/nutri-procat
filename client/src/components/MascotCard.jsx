import React from 'react';
import { AlertTriangle, Clock, Flame, Leaf, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { assetUrl } from '../lib/api.js';
import { formatMonthTitle } from '../lib/date.js';

const MASCOT_IMG = {
  angry: 'mascot/procat-angry.png?v=2',
  happy: 'mascot/procat-happy.png?v=2',
  ecstatic: 'mascot/procat-ecstatic.png?v=2',
};

const MOOD_BADGE_CLASS = {
  angry: 'badge-danger',
  happy: 'badge-success',
  ecstatic: 'badge-warning',
};

const MOOD_BAR_COLOR = {
  angry: '#ef4444',
  happy: 'var(--success)',
  ecstatic: '#f59e0b',
};

export default function MascotCard({ monthly, daySummary }) {
  if (!monthly) return null;
  const mood = monthly.mascot?.mood || 'happy';
  const imgSrc = assetUrl(MASCOT_IMG[mood] || MASCOT_IMG.happy);
  const score = monthly.monthlyScore ?? 0;

  // Prefer day-specific diagnostics when viewing a specific day, fallback to monthly mascot diagnostics
  const diag = daySummary?.diagnostics || null;
  const alerts = diag?.alerts || monthly.mascot?.alerts || [];
  const schedule = diag?.schedule || monthly.mascot?.schedule || null;
  const message =
    diag?.message ||
    (monthly.hasAnyActivity
      ? monthly.mascot?.message
      : '¡Aún no hay porciones registradas este mes! Empieza hoy para animar a Procat.');

  const showPacedDetail = Boolean(
    daySummary && schedule?.active && !schedule?.allClosed
  );

  return (
    <section className={`mascot-card mood-${mood}`} aria-label="Mascota Procat y puntaje mensual">
      <div className="mascot-avatar-wrap">
        <img
          src={imgSrc}
          alt={`Procat nutricionista — ${monthly.mascot?.label}`}
          className="mascot-avatar"
        />
      </div>

      <div className="mascot-info">
        <div className="mascot-top-row">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span className="mascot-score-big">{score}%</span>
            <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              {formatMonthTitle(monthly.month)}
            </span>
          </div>
          <span className={`badge ${MOOD_BADGE_CLASS[mood]}`}>
            <Sparkles size={12} />
            {monthly.mascot?.label} ({monthly.mascot?.thresholdText})
          </span>
        </div>

        <p className="mascot-msg">{message}</p>

        {alerts.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
            {alerts.map((al, i) => {
              if (al.type === 'excess') {
                return (
                  <span key={i} className="badge badge-danger" style={{ fontSize: '0.7rem' }}>
                    <AlertTriangle size={11} />
                    Exceso {al.nutrient}: {al.detail}
                  </span>
                );
              }
              if (al.type === 'deficit') {
                return (
                  <span key={i} className="badge badge-warning" style={{ fontSize: '0.7rem' }}>
                    <TrendingDown size={11} />
                    Déficit {al.nutrient}: {al.detail}
                  </span>
                );
              }
              return (
                <span key={i} className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                  <Leaf size={11} />
                  {al.nutrient}: {al.detail}
                </span>
              );
            })}
          </div>
        )}

        <div className="score-bar-track" title="Metas: 75% Alegre, 95% Muy contento">
          <div
            className="score-bar-fill"
            style={{
              width: `${Math.min(100, Math.max(0, score))}%`,
              backgroundColor: MOOD_BAR_COLOR[mood],
            }}
          />
          <span className="score-marker" style={{ left: '75%' }} title="75% Alegre" />
          <span className="score-marker" style={{ left: '95%' }} title="95% Muy contento" />
        </div>

        <div className="mascot-meta-row">
          {daySummary && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <TrendingUp size={13} />
              {showPacedDetail
                ? `Ritmo (${schedule.nowTime}): ${daySummary.score}%`
                : `Día: ${daySummary.score}%`}
            </span>
          )}
          {showPacedDetail && daySummary.fullDayScore !== daySummary.score && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, opacity: 0.85 }}>
              <Clock size={12} />
              Meta total: {daySummary.fullDayScore}%
            </span>
          )}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Flame size={13} style={{ color: '#f97316' }} />
            Racha: {monthly.streak || 0}d
          </span>
        </div>
      </div>
    </section>
  );
}
