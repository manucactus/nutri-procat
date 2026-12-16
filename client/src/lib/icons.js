import {
  Apple,
  Bean,
  Beef,
  Carrot,
  Citrus,
  Coffee,
  Cookie,
  Droplet,
  Egg,
  Fish,
  Flame,
  GlassWater,
  Leaf,
  Milk,
  Nut,
  Salad,
  Sandwich,
  Soup,
  Utensils,
  Wheat,
} from 'lucide-react';

export const NUTRITION_ICONS = {
  beef: { component: Beef, label: 'Proteínas' },
  wheat: { component: Wheat, label: 'Carbohidratos' },
  droplet: { component: Droplet, label: 'Grasas' },
  milk: { component: Milk, label: 'Lácteos' },
  apple: { component: Apple, label: 'Frutas' },
  salad: { component: Salad, label: 'Verduras' },
  'glass-water': { component: GlassWater, label: 'Agua' },
  egg: { component: Egg, label: 'Huevo' },
  fish: { component: Fish, label: 'Pescado' },
  nut: { component: Nut, label: 'Frutos secos' },
  carrot: { component: Carrot, label: 'Vegetales' },
  citrus: { component: Citrus, label: 'Cítricos' },
  bean: { component: Bean, label: 'Legumbres' },
  leaf: { component: Leaf, label: 'Fibra' },
  soup: { component: Soup, label: 'Comida' },
  sandwich: { component: Sandwich, label: 'Colación' },
  cookie: { component: Cookie, label: 'Dulces / Snacks' },
  coffee: { component: Coffee, label: 'Café / Té' },
  flame: { component: Flame, label: 'Energía' },
  utensils: { component: Utensils, label: 'General' },
};

export function getNutrientIcon(iconKey) {
  return NUTRITION_ICONS[iconKey]?.component || Utensils;
}

export const NUTRIENT_COLORS = [
  { id: 'rose', label: 'Frambuesa', hex: '#e11d48', soft: 'rgba(225, 29, 72, 0.14)' },
  { id: 'amber', label: 'Trigo', hex: '#d97706', soft: 'rgba(217, 119, 6, 0.15)' },
  { id: 'yellow', label: 'Oliva', hex: '#ca8a04', soft: 'rgba(202, 138, 4, 0.16)' },
  { id: 'sky', label: 'Cielo', hex: '#0284c7', soft: 'rgba(2, 132, 199, 0.15)' },
  { id: 'emerald', label: 'Manzana', hex: '#059669', soft: 'rgba(5, 150, 105, 0.15)' },
  { id: 'teal', label: 'Menta', hex: '#0d9488', soft: 'rgba(13, 148, 136, 0.15)' },
  { id: 'violet', label: 'Uva', hex: '#7c3aed', soft: 'rgba(124, 58, 237, 0.15)' },
  { id: 'orange', label: 'Naranja', hex: '#ea580c', soft: 'rgba(234, 88, 12, 0.15)' },
  { id: 'pink', label: 'Fresa', hex: '#db2777', soft: 'rgba(219, 39, 119, 0.15)' },
  { id: 'indigo', label: 'Arándano', hex: '#4f46e5', soft: 'rgba(79, 70, 229, 0.15)' },
];

export function getNutrientColor(colorId) {
  return NUTRIENT_COLORS.find((c) => c.id === colorId) || NUTRIENT_COLORS[4];
}

export const IMPORTANCE_OPTIONS = [
  { id: 'esencial', label: 'Esencial (3×)', short: 'Esencial', hint: 'Máximo peso diario (ej. Proteínas)' },
  { id: 'alta', label: 'Alta (2×)', short: 'Alta', hint: 'Muy relevante (ej. Carbohidratos, Verduras, Agua)' },
  { id: 'media', label: 'Media (1.5×)', short: 'Media', hint: 'Importante en equilibrio (ej. Grasas, Fibra)' },
  { id: 'complementaria', label: 'Complementaria (1.1×)', short: 'Complem.', hint: 'Aporte de apoyo (ej. Frutas, Lácteos)' },
  { id: 'control', label: 'Control de tope (0.8×)', short: 'Control', hint: 'Para vigilar máximos (ej. Dulces, Snacks)' },
];

export const DEFICIT_OPTIONS = [
  { id: 'high', label: 'Alta (exigente)', short: 'Déficit alto' },
  { id: 'normal', label: 'Normal', short: 'Déficit normal' },
  { id: 'low', label: 'Suave (flexible)', short: 'Déficit suave' },
  { id: 'none', label: 'Sin exigencia mínima', short: 'Sin mínimo' },
];

export const EXCESS_OPTIONS = [
  { id: 'free', label: 'Libre (0% penalización, nunca rojo)', short: 'Libre' },
  { id: 'tolerant', label: 'Tolerante (+20% margen, luego suave)', short: 'Tolerante' },
  { id: 'soft', label: 'Suave (+10% margen)', short: 'Suave' },
  { id: 'moderate', label: 'Moderada (estándar)', short: 'Moderada' },
  { id: 'strict', label: 'Estricta (penaliza fuerte y marca rojo)', short: 'Estricta' },
];

export function getImportanceLabel(id) {
  return IMPORTANCE_OPTIONS.find((o) => o.id === id)?.short || 'Media';
}

export function getExcessLabel(id) {
  return EXCESS_OPTIONS.find((o) => o.id === id)?.short || 'Moderada';
}

export function getDeficitLabel(id) {
  return DEFICIT_OPTIONS.find((o) => o.id === id)?.short || 'Normal';
}

/**
 * Broad pre-calibrated nutritional catalog covering everyday dietary groups.
 */
export const QUICK_TEMPLATES = [
  {
    name: 'Verduras',
    icon: 'salad',
    color: 'teal',
    dailyTarget: 3,
    importance: 'alta',
    deficitRule: 'normal',
    excessRule: 'free',
  },
  {
    name: 'Agua (vasos)',
    icon: 'glass-water',
    color: 'sky',
    dailyTarget: 8,
    importance: 'alta',
    deficitRule: 'high',
    excessRule: 'free',
  },
  {
    name: 'Fibra',
    icon: 'leaf',
    color: 'emerald',
    dailyTarget: 2,
    importance: 'media',
    deficitRule: 'normal',
    excessRule: 'free',
  },
  {
    name: 'Legumbres',
    icon: 'bean',
    color: 'orange',
    dailyTarget: 1,
    importance: 'alta',
    deficitRule: 'normal',
    excessRule: 'moderate',
  },
  {
    name: 'Pescado / Omega-3',
    icon: 'fish',
    color: 'indigo',
    dailyTarget: 1,
    importance: 'alta',
    deficitRule: 'low',
    excessRule: 'tolerant',
  },
  {
    name: 'Huevos',
    icon: 'egg',
    color: 'amber',
    dailyTarget: 2,
    importance: 'esencial',
    deficitRule: 'normal',
    excessRule: 'tolerant',
  },
  {
    name: 'Frutos secos',
    icon: 'nut',
    color: 'yellow',
    dailyTarget: 1,
    importance: 'media',
    deficitRule: 'low',
    excessRule: 'strict',
  },
  {
    name: 'Grasas saludables',
    icon: 'droplet',
    color: 'emerald',
    dailyTarget: 2,
    importance: 'media',
    deficitRule: 'low',
    excessRule: 'strict',
  },
  {
    name: 'Cereales integrales',
    icon: 'wheat',
    color: 'amber',
    dailyTarget: 2,
    importance: 'alta',
    deficitRule: 'normal',
    excessRule: 'moderate',
  },
  {
    name: 'Colación proteica',
    icon: 'sandwich',
    color: 'rose',
    dailyTarget: 1,
    importance: 'alta',
    deficitRule: 'low',
    excessRule: 'tolerant',
  },
  {
    name: 'Café / Té',
    icon: 'coffee',
    color: 'violet',
    dailyTarget: 2,
    importance: 'complementaria',
    deficitRule: 'none',
    excessRule: 'soft',
  },
  {
    name: 'Snacks / Dulces (tope)',
    icon: 'cookie',
    color: 'pink',
    dailyTarget: 1,
    importance: 'control',
    deficitRule: 'none',
    excessRule: 'strict',
  },
];
