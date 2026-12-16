import React from 'react';
import { AlertTriangle, CheckCircle2, Leaf, Minus, Plus } from 'lucide-react';
import { formatPortion } from '../lib/date.js';
import {
  getExcessLabel,
  getImportanceLabel,
  getNutrientColor,
  getNutrientIcon,
} from '../lib/icons.js';

export default function NutrientCard({ item, step, onDelta, busy, isToday }) {
  const Icon = getNutrientIcon(item.icon);
  const colorObj = getNutrientColor(item.color);

  const fillPct = Math.min(100, Math.round((item.consumed / Math.max(0.5, item.target)) * 100));
  const barColor = item.isExcess
    ? 'var(--danger)'
    : item.isCompleted || item.isFreeExtra
    ? 'var(--success)'
    : colorObj.hex;

  const remaining = Math.max(0, Number((item.target - item.consumed).toFixed(2)));
  const showExpectedHint =
    isToday &&
    item.expectedTarget !== undefined &&
    item.expectedTarget > 0 &&
    item.expectedTarget < item.target &&
    !item.isCompleted &&
    !item.isExcess;

  return (
    <article
      className={`nutrient-card ${item.isExcess ? 'is-excess' : ''} ${
        item.isCompleted || item.isFreeExtra ? 'is-completed' : ''
      }`}
    >
      <div className="nutrient-top">
        <div className="nutrient-id-group">
          <div
            className="nutrient-icon-box"
            style={{
              backgroundColor: item.isExcess ? 'var(--danger-soft)' : colorObj.soft,
              color: item.isExcess ? 'var(--danger)' : colorObj.hex,
            }}
          >
            <Icon size={22} />
          </div>

          <div style={{ minWidth: 0 }}>
            <div className="nutrient-name">{item.name}</div>
            <div className="nutrient-sub">
              {getImportanceLabel(item.importance)} ·{' '}
              {item.excessRule === 'free' ? 'Exceso libre' : `Exceso ${getExcessLabel(item.excessRule).toLowerCase()}`}
              {item.archived ? ' · histórico' : ''}
            </div>
          </div>
        </div>

        <div className="nutrient-controls">
          <button
            type="button"
            className="qty-btn qty-btn-minus"
            onClick={() => onDelta(item.nutrientId, -step)}
            disabled={busy || item.consumed <= 0}
            aria-label={`Restar ${step} porción de ${item.name}`}
          >
            <Minus size={20} />
          </button>

          <div className="qty-readout">
            <div className="qty-current">{formatPortion(item.consumed)}</div>
            <div className="qty-target">/ {formatPortion(item.target)}</div>
          </div>

          <button
            type="button"
            className="qty-btn qty-btn-plus"
            onClick={() => onDelta(item.nutrientId, step)}
            disabled={busy}
            aria-label={`Sumar ${step} porción de ${item.name}`}
          >
            <Plus size={20} />
          </button>
        </div>
      </div>

      <div className="nutrient-progress-wrap">
        <div className="nutrient-bar-track">
          <div
            className="nutrient-bar-fill"
            style={{
              width: `${fillPct}%`,
              backgroundColor: barColor,
            }}
          />
        </div>

        <div className="nutrient-footer">
          {item.isFreeExtra ? (
            <span
              style={{
                color: 'var(--success)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Leaf size={14} />
              +{formatPortion(item.excessAmount)} extra saludable (sin penalización)
            </span>
          ) : item.isExcess ? (
            <span
              style={{
                color: 'var(--danger)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <AlertTriangle size={14} />
              Exceso de +{formatPortion(item.excessAmount)} porc.
            </span>
          ) : item.isMildExcess ? (
            <span
              style={{
                color: 'var(--success)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <CheckCircle2 size={14} />
              +{formatPortion(item.excessAmount)} dentro del margen tolerante
            </span>
          ) : item.isCompleted ? (
            <span
              style={{
                color: 'var(--success)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <CheckCircle2 size={14} />
              ¡Meta cumplida!
            </span>
          ) : showExpectedHint ? (
            <span style={{ color: 'var(--text-muted)' }}>
              Esperado a esta hora: {formatPortion(item.expectedTarget)} · Faltan {formatPortion(remaining)}
            </span>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>
              Faltan {formatPortion(remaining)} {remaining === 1 ? 'porción' : 'porciones'}
            </span>
          )}

          <span style={{ color: item.isExcess ? 'var(--danger)' : 'var(--text-muted)' }}>
            {item.percent}%
          </span>
        </div>
      </div>
    </article>
  );
}
