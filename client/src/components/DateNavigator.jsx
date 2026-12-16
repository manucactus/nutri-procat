import React from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { formatFriendlyDate, getTodayYMD } from '../lib/date.js';

export default function DateNavigator({ date, onPrev, onNext, onSelectDate, onToday }) {
  const today = getTodayYMD();
  const isToday = date === today;
  const isFuture = date >= today;
  const friendly = formatFriendlyDate(date);

  return (
    <div className="date-nav">
      <button
        type="button"
        className="icon-btn"
        onClick={onPrev}
        aria-label="Día anterior"
        title="Día anterior"
      >
        <ChevronLeft size={20} />
      </button>

      <div className="date-center-btn" title="Elegir fecha en calendario">
        <div className="date-primary-row">
          <CalendarDays size={16} style={{ color: 'var(--accent-strong)' }} />
          <span>{friendly.primary}</span>
        </div>
        <span className="date-secondary">{friendly.secondary}</span>
        <input
          type="date"
          className="hidden-date-input"
          value={date}
          max={today}
          onChange={(e) => {
            if (e.target.value) onSelectDate(e.target.value);
          }}
          aria-label="Seleccionar fecha histórica"
        />
      </div>

      {!isToday && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onToday}
          title="Volver a hoy"
          style={{ padding: '8px 10px' }}
        >
          <RotateCcw size={14} />
          Hoy
        </button>
      )}

      <button
        type="button"
        className="icon-btn"
        onClick={onNext}
        disabled={isFuture}
        aria-label="Día siguiente"
        title="Día siguiente"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
