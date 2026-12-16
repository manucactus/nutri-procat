import React from 'react';
import { formatPortion } from '../lib/date.js';
import { getNutrientColor, getNutrientIcon } from '../lib/icons.js';

export default function MealFormulaPills({ items, emptyText = 'Sin porciones asignadas aún.' }) {
  if (!items || items.length === 0) {
    return (
      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>
        {emptyText}
      </span>
    );
  }

  return (
    <div className="meal-formula-row">
      {items.map((it, idx) => {
        const Icon = getNutrientIcon(it.icon);
        const colorObj = getNutrientColor(it.color);
        return (
          <React.Fragment key={it.nutrientId || idx}>
            {idx > 0 && <span className="meal-plus-sep">+</span>}
            <span
              className="meal-chip"
              style={{
                backgroundColor: colorObj.soft,
                color: colorObj.hex,
                borderColor: `${colorObj.hex}33`,
              }}
            >
              <Icon size={14} />
              <span>
                {formatPortion(it.portions)} {it.name}
              </span>
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
}
