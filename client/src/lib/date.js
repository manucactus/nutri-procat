export function formatYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayYMD() {
  return formatYMD(new Date());
}

export function getNowTimeHM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function parseYMD(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function shiftDate(ymd, deltaDays) {
  const dt = parseYMD(ymd);
  dt.setDate(dt.getDate() + deltaDays);
  return formatYMD(dt);
}

export function shiftMonth(ym, deltaMonths) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + deltaMonths, 1, 12, 0, 0);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const WEEKDAYS_FULL = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_FULL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export function formatFriendlyDate(ymd) {
  const today = getTodayYMD();
  const yesterday = shiftDate(today, -1);
  const dt = parseYMD(ymd);
  const day = dt.getDate();
  const monthShort = MONTHS_SHORT[dt.getMonth()];
  const weekday = WEEKDAYS_SHORT[dt.getDay()];

  if (ymd === today) return { primary: 'Hoy', secondary: `${weekday} ${day} ${monthShort}` };
  if (ymd === yesterday) return { primary: 'Ayer', secondary: `${weekday} ${day} ${monthShort}` };
  return {
    primary: `${WEEKDAYS_FULL[dt.getDay()]} ${day}`,
    secondary: `${MONTHS_FULL[dt.getMonth()]} ${dt.getFullYear()}`,
  };
}

export function formatMonthTitle(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS_FULL[m - 1]} ${y}`;
}

export function formatPortion(val) {
  const n = Number(val) || 0;
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1).replace(/\.0$/, '');
}

export function getMonthLeadingEmptyCells(ym) {
  // Monday-first grid: Mon=0 ... Sun=6
  const [y, m] = ym.split('-').map(Number);
  const dow = new Date(y, m - 1, 1).getDay();
  return (dow + 6) % 7;
}
