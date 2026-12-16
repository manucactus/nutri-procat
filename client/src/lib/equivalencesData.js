/**
 * Equivalencias Nutricionales Oficiales — Híbrido INTA (Universidad de Chile) / MINSAL
 * + alimentos deportivos y suplementos cotidianos.
 *
 * Cada ítem representa EXACTAMENTE 1 porción de intercambio del grupo correspondiente
 * y se recalcula en vivo con el multiplicador (×0.5, ×1, ×1.5, ×2, ×3).
 */

export const EQUIVALENCE_GROUPS = [
  {
    key: 'proteinas',
    name: 'Proteínas',
    subtitle: 'Carnes magras, pescados, huevos, legumbres y suplementos',
    icon: 'beef',
    color: 'rose',
    source: 'INTA Chile · Carnes bajas en grasa',
    perPortion: { kcal: 65, protein: 11, carbs: 1, fat: 2 },
    tip: '1 porción INTA aporta ~11 g de proteína. 1 scoop entero de proteína whey (~30 g) equivale a ~2 porciones.',
    items: [
      { key: 'pollo', name: 'Pechuga de pollo o pavo (cocida)', subgroup: 'Magra', householdQty: 1, householdUnit: 'trozo palma chica', weightQty: 50, weightUnit: 'g', note: 'En crudo ≈ 65 g' },
      { key: 'vacuno-magro', name: 'Vacuno magro (posta, lomo liso, filete)', subgroup: 'Magra', householdQty: 1, householdUnit: 'trozo chico', weightQty: 50, weightUnit: 'g', note: 'Sin grasa visible' },
      { key: 'cerdo-magro', name: 'Lomo de cerdo o filete magro', subgroup: 'Magra', householdQty: 1, householdUnit: 'trozo chico', weightQty: 50, weightUnit: 'g', note: '' },
      { key: 'pescado-blanco', name: 'Pescado blanco (reineta, merluza, congrio)', subgroup: 'Pescado', householdQty: 1, householdUnit: 'filete pequeño', weightQty: 80, weightUnit: 'g', note: 'Peso en crudo' },
      { key: 'salmon-jurel', name: 'Salmón, jurel o atún al agua', subgroup: 'Omega-3', householdQty: 0.5, householdUnit: 'lata drenada / filete chico', weightQty: 60, weightUnit: 'g', note: 'Rico en Omega-3' },
      { key: 'huevo', name: 'Huevo entero de gallina', subgroup: 'Huevo', householdQty: 1, householdUnit: 'unidad mediana', weightQty: 50, weightUnit: 'g', note: '~6–7 g prot + grasa saludable' },
      { key: 'claras', name: 'Claras de huevo', subgroup: 'Deportivo', householdQty: 3, householdUnit: 'unidades', weightQty: 100, weightUnit: 'g', note: 'Proteína pura sin grasa' },
      { key: 'jamon-pavo', name: 'Jamón de pavo cocido (bajo en grasa)', subgroup: 'Magra', householdQty: 2, householdUnit: 'láminas', weightQty: 50, weightUnit: 'g', note: 'Preferir reducido en sodio' },
      { key: 'quesillo-prot', name: 'Quesillo / queso fresco descremado', subgroup: 'Lácteo magro', householdQty: 1, householdUnit: 'rodela (3 cm)', weightQty: 60, weightUnit: 'g', note: '' },
      { key: 'whey', name: 'Proteína Whey o Vegana en polvo', subgroup: 'Deportivo', householdQty: 0.5, householdUnit: 'scoop', weightQty: 15, weightUnit: 'g', note: '1 scoop completo (30 g) = 2 porciones' },
      { key: 'tofu', name: 'Tofu firme', subgroup: 'Vegetal', householdQty: 1, householdUnit: 'trozo mediano', weightQty: 70, weightUnit: 'g', note: '' },
      { key: 'carne-soya', name: 'Carne de soya hidratada', subgroup: 'Vegetal', householdQty: 0.5, householdUnit: 'taza', weightQty: 60, weightUnit: 'g', note: '25 g en seco' },
      { key: 'legumbres-prot', name: 'Lentejas, porotos o garbanzos cocidos', subgroup: 'Vegetal mixto', householdQty: 0.75, householdUnit: 'taza cocida', weightQty: 130, weightUnit: 'g', note: 'También aporta 1 porc. de carbohidrato' },
    ],
  },
  {
    key: 'carbohidratos',
    name: 'Carbohidratos',
    subtitle: 'Cereales, panes, papas, pastas y legumbres',
    icon: 'wheat',
    color: 'amber',
    source: 'INTA Chile · Cereales y papas',
    perPortion: { kcal: 140, protein: 3, carbs: 30, fat: 1 },
    tip: '1 porción INTA equivale a ~30 g de carbohidratos disponibles. Prefiere versiones integrales por su fibra.',
    items: [
      { key: 'arroz-cocido', name: 'Arroz blanco o integral (cocido)', subgroup: 'Cereal', householdQty: 0.75, householdUnit: 'taza', weightQty: 100, weightUnit: 'g', note: 'En crudo ≈ 40 g (¼ taza)' },
      { key: 'fideos-cocidos', name: 'Fideos / pasta (cocida)', subgroup: 'Cereal', householdQty: 0.75, householdUnit: 'taza', weightQty: 110, weightUnit: 'g', note: 'En crudo ≈ 40 g' },
      { key: 'quinoa-cocida', name: 'Quinoa (cocida)', subgroup: 'Integral', householdQty: 0.75, householdUnit: 'taza', weightQty: 110, weightUnit: 'g', note: 'En crudo ≈ 40 g' },
      { key: 'avena', name: 'Avena tradicional o instantánea (cruda)', subgroup: 'Integral', householdQty: 0.5, householdUnit: 'taza', weightQty: 40, weightUnit: 'g', note: '4 cucharadas colmadas' },
      { key: 'marraqueta', name: 'Pan marraqueta / batido', subgroup: 'Pan', householdQty: 0.5, householdUnit: 'unidad (1 diente)', weightQty: 50, weightUnit: 'g', note: '1 marraqueta entera = 2 porciones' },
      { key: 'hallulla', name: 'Pan hallulla', subgroup: 'Pan', householdQty: 0.5, householdUnit: 'unidad', weightQty: 50, weightUnit: 'g', note: 'Contiene más grasa que marraqueta' },
      { key: 'pan-molde', name: 'Pan de molde integral o blanco', subgroup: 'Pan', householdQty: 2, householdUnit: 'rebanadas', weightQty: 50, weightUnit: 'g', note: '' },
      { key: 'pan-pita', name: 'Pan pita integral o blanco', subgroup: 'Pan', householdQty: 1, householdUnit: 'unidad mediana', weightQty: 50, weightUnit: 'g', note: '' },
      { key: 'tortilla-trigo', name: 'Tortilla de trigo / fajita mediana', subgroup: 'Pan', householdQty: 1, householdUnit: 'unidad', weightQty: 45, weightUnit: 'g', note: '' },
      { key: 'papa', name: 'Papa cocida o al horno', subgroup: 'Tubérculo', householdQty: 1, householdUnit: 'unidad regular', weightQty: 150, weightUnit: 'g', note: '' },
      { key: 'camote', name: 'Camote / batata cocida', subgroup: 'Tubérculo', householdQty: 1, householdUnit: 'unidad pequeña', weightQty: 120, weightUnit: 'g', note: '' },
      { key: 'choclo', name: 'Choclo cocido desgranado', subgroup: 'Cereal', householdQty: 1, householdUnit: 'taza', weightQty: 160, weightUnit: 'g', note: '' },
      { key: 'galletas-arroz', name: 'Galletas de arroz inflado', subgroup: 'Deportivo', householdQty: 4, householdUnit: 'unidades', weightQty: 35, weightUnit: 'g', note: 'Rápida digestión pre-entreno' },
      { key: 'galletas-soda', name: 'Galletas de soda o agua', subgroup: 'Snack', householdQty: 7, householdUnit: 'unidades', weightQty: 40, weightUnit: 'g', note: '' },
      { key: 'cuscus', name: 'Cuscús cocido', subgroup: 'Cereal', householdQty: 0.75, householdUnit: 'taza', weightQty: 110, weightUnit: 'g', note: '' },
      { key: 'legumbres-carb', name: 'Porotos, lentejas o garbanzos cocidos', subgroup: 'Legumbre', householdQty: 0.75, householdUnit: 'taza', weightQty: 140, weightUnit: 'g', note: '170 kcal · 30g C · 11g P' },
    ],
  },
  {
    key: 'grasas',
    name: 'Grasas saludables',
    subtitle: 'Aceites, palta, frutos secos, semillas y mantequillas de frutos',
    icon: 'droplet',
    color: 'yellow',
    source: 'INTA Chile · Aceites y alimentos ricos en lípidos',
    perPortion: { kcal: 175, protein: 3, carbs: 4, fat: 17 },
    tip: '1 porción oficial INTA aporta ~175–180 kcal. En aceites puros, ½ porción = 2 cucharaditas (10 ml / 90 kcal).',
    items: [
      { key: 'aceite-oliva', name: 'Aceite de oliva, canola o maravilla', subgroup: 'Aceite', householdQty: 4, householdUnit: 'cucharaditas', weightQty: 20, weightUnit: 'ml', note: '½ porción = 2 cdtas (10 ml)' },
      { key: 'palta', name: 'Palta (aguacate)', subgroup: 'Saludable', householdQty: 3, householdUnit: 'cucharadas (½ palta med.)', weightQty: 90, weightUnit: 'g', note: '' },
      { key: 'almendras', name: 'Almendras naturales', subgroup: 'Fruto seco', householdQty: 26, householdUnit: 'unidades', weightQty: 30, weightUnit: 'g', note: '1 puñado cerrado' },
      { key: 'nueces', name: 'Nueces mariposa', subgroup: 'Fruto seco', householdQty: 5, householdUnit: 'unidades enteras', weightQty: 25, weightUnit: 'g', note: '10 mitades' },
      { key: 'mani', name: 'Maní sin sal', subgroup: 'Fruto seco', householdQty: 30, householdUnit: 'unidades', weightQty: 30, weightUnit: 'g', note: '' },
      { key: 'mantequilla-mani', name: 'Mantequilla de maní o almendra 100%', subgroup: 'Deportivo', householdQty: 2, householdUnit: 'cucharadas rasas', weightQty: 30, weightUnit: 'g', note: 'Sin azúcar añadida' },
      { key: 'semillas', name: 'Semillas (chía, linaza, zapallo, maravilla)', subgroup: 'Semilla', householdQty: 2, householdUnit: 'cucharadas', weightQty: 30, weightUnit: 'g', note: 'Ricas en fibra y Omega-3' },
      { key: 'aceitunas', name: 'Aceitunas', subgroup: 'Saludable', householdQty: 11, householdUnit: 'unidades', weightQty: 115, weightUnit: 'g', note: '' },
      { key: 'mantequilla', name: 'Mantequilla tradicional', subgroup: 'Saturada', householdQty: 4, householdUnit: 'cucharaditas', weightQty: 24, weightUnit: 'g', note: 'Preferir uso moderado' },
      { key: 'chocolate-amargo', name: 'Chocolate amargo (≥70% cacao)', subgroup: 'Extra', householdQty: 3, householdUnit: 'cuadritos', weightQty: 30, weightUnit: 'g', note: '' },
    ],
  },
  {
    key: 'lacteos',
    name: 'Lácteos',
    subtitle: 'Leches, yogures, kéfir, quesillo y bebidas vegetales fortificadas',
    icon: 'milk',
    color: 'sky',
    source: 'INTA Chile · Lácteos bajos/medios en grasa',
    perPortion: { kcal: 85, protein: 7, carbs: 10, fat: 2 },
    tip: '1 porción descremada aporta ~70–85 kcal y ~240 mg de calcio. Los yogures proteicos suman proteína extra.',
    items: [
      { key: 'leche-descremada', name: 'Leche descremada líquida', subgroup: 'Bajo en grasa', householdQty: 1, householdUnit: 'taza', weightQty: 200, weightUnit: 'ml', note: '~70 kcal · 0g grasa' },
      { key: 'leche-semi', name: 'Leche semidescremada líquida', subgroup: 'Medio en grasa', householdQty: 1, householdUnit: 'taza', weightQty: 200, weightUnit: 'ml', note: '~90 kcal · 3g grasa' },
      { key: 'leche-polvo', name: 'Leche descremada en polvo', subgroup: 'Bajo en grasa', householdQty: 3, householdUnit: 'cucharadas rasas', weightQty: 25, weightUnit: 'g', note: '' },
      { key: 'yogur-natural', name: 'Yogur natural o griego bajo en grasa', subgroup: 'Bajo en grasa', householdQty: 1, householdUnit: 'pote / ¾ taza', weightQty: 150, weightUnit: 'g', note: 'Sin azúcar añadida' },
      { key: 'yogur-proteico', name: 'Yogur proteico (alto en proteína)', subgroup: 'Deportivo', householdQty: 1, householdUnit: 'pote', weightQty: 150, weightUnit: 'g', note: 'Aporta ~12–15 g de proteína' },
      { key: 'kefir', name: 'Kéfir / leche cultivada descremada', subgroup: 'Probiótico', householdQty: 1, householdUnit: 'taza', weightQty: 200, weightUnit: 'ml', note: 'Excelente para microbiota' },
      { key: 'quesillo-lac', name: 'Quesillo / queso fresco descremado', subgroup: 'Bajo en grasa', householdQty: 1, householdUnit: 'rodela (3 cm)', weightQty: 60, weightUnit: 'g', note: '' },
      { key: 'ricotta', name: 'Ricotta descremada', subgroup: 'Bajo en grasa', householdQty: 3, householdUnit: 'cucharadas', weightQty: 60, weightUnit: 'g', note: '' },
      { key: 'queso-gauda', name: 'Queso gauda, chanco o mantecoso', subgroup: 'Alto en grasa', householdQty: 1, householdUnit: 'lámina', weightQty: 30, weightUnit: 'g', note: '~110 kcal · 8g grasa' },
      { key: 'bebida-soya', name: 'Bebida de soya sin azúcar (fortificada)', subgroup: 'Vegetal', householdQty: 1, householdUnit: 'taza', weightQty: 200, weightUnit: 'ml', note: 'Única vegetal con proteína similar a leche' },
    ],
  },
  {
    key: 'frutas',
    name: 'Frutas',
    subtitle: 'Frutas frescas enteras y deshidratadas',
    icon: 'apple',
    color: 'emerald',
    source: 'INTA Chile · Grupo Frutas',
    perPortion: { kcal: 65, protein: 1, carbs: 15, fat: 0 },
    tip: '1 porción de fruta equivale a ~15 g de carbohidratos naturales con fibra. Preferir siempre fruta entera sobre jugos.',
    items: [
      { key: 'manzana', name: 'Manzana', subgroup: 'Fresca', householdQty: 1, householdUnit: 'unidad chica', weightQty: 100, weightUnit: 'g', note: 'Con cáscara aporta más fibra' },
      { key: 'platano', name: 'Plátano', subgroup: 'Deportivo', householdQty: 0.5, householdUnit: 'unidad mediana', weightQty: 60, weightUnit: 'g', note: '1 plátano grande ≈ 2 porciones' },
      { key: 'naranja-pera', name: 'Naranja, pera o durazno', subgroup: 'Fresca', householdQty: 1, householdUnit: 'unidad mediana', weightQty: 120, weightUnit: 'g', note: '' },
      { key: 'mandarina', name: 'Mandarina / clementina', subgroup: 'Cítrico', householdQty: 2, householdUnit: 'unidades', weightQty: 120, weightUnit: 'g', note: '' },
      { key: 'kiwi', name: 'Kiwi', subgroup: 'Cítrico', householdQty: 2, householdUnit: 'unidades chicas', weightQty: 100, weightUnit: 'g', note: 'Muy alto en vitamina C' },
      { key: 'berries', name: 'Frutillas, arándanos o frambuesas', subgroup: 'Berries', householdQty: 1, householdUnit: 'taza', weightQty: 150, weightUnit: 'g', note: 'Bajo índice glucémico' },
      { key: 'uvas', name: 'Uvas', subgroup: 'Fresca', householdQty: 10, householdUnit: 'unidades', weightQty: 90, weightUnit: 'g', note: '' },
      { key: 'sandia-melon', name: 'Sandía o melón (en cubos)', subgroup: 'Fresca', householdQty: 1, householdUnit: 'taza', weightQty: 200, weightUnit: 'g', note: 'Muy hidratante' },
      { key: 'pina', name: 'Piña natural', subgroup: 'Fresca', householdQty: 0.75, householdUnit: 'taza / 1 rodaja', weightQty: 120, weightUnit: 'g', note: '' },
      { key: 'mango', name: 'Mango o papaya (en cubos)', subgroup: 'Fresca', householdQty: 0.75, householdUnit: 'taza', weightQty: 120, weightUnit: 'g', note: '' },
      { key: 'cerezas', name: 'Cerezas', subgroup: 'Fresca', householdQty: 15, householdUnit: 'unidades', weightQty: 90, weightUnit: 'g', note: '' },
      { key: 'pasas-datiles', name: 'Pasas, dátiles o ciruelas secas', subgroup: 'Deshidratada', householdQty: 2, householdUnit: 'cucharadas (2–3 uds)', weightQty: 25, weightUnit: 'g', note: 'Energía concentrada para deporte' },
    ],
  },
  {
    key: 'verduras',
    name: 'Verduras',
    subtitle: 'Verduras generales y hortalizas de libre consumo',
    icon: 'salad',
    color: 'teal',
    source: 'INTA Chile · Verduras generales y libre consumo',
    perPortion: { kcal: 30, protein: 2, carbs: 5, fat: 0 },
    tip: 'Las verduras de libre consumo (~10 kcal/taza) se pueden comer generosamente sin penalizar tu puntaje.',
    items: [
      { key: 'lechuga-espinaca', name: 'Lechuga, espinaca cruda o rúcula', subgroup: 'Libre consumo', householdQty: 1, householdUnit: 'taza abundante', weightQty: 50, weightUnit: 'g', note: '~10 kcal · consumo libre' },
      { key: 'pepino', name: 'Pepino de ensalada', subgroup: 'Libre consumo', householdQty: 1, householdUnit: 'taza en rodajas', weightQty: 100, weightUnit: 'g', note: '~10 kcal · consumo libre' },
      { key: 'apio', name: 'Apio', subgroup: 'Libre consumo', householdQty: 1, householdUnit: 'taza picada', weightQty: 70, weightUnit: 'g', note: '~10 kcal · consumo libre' },
      { key: 'repollo-pimenton', name: 'Repollo, pimentón crudo o rabanito', subgroup: 'Libre consumo', householdQty: 1, householdUnit: 'taza', weightQty: 60, weightUnit: 'g', note: '~10 kcal · consumo libre' },
      { key: 'tomate', name: 'Tomate', subgroup: 'General', householdQty: 1, householdUnit: 'unidad regular', weightQty: 120, weightUnit: 'g', note: '' },
      { key: 'zanahoria', name: 'Zanahoria cruda o cocida', subgroup: 'General', householdQty: 0.5, householdUnit: 'taza / 1 chica', weightQty: 60, weightUnit: 'g', note: '' },
      { key: 'brocoli-coliflor', name: 'Brócoli o coliflor cocido', subgroup: 'General', householdQty: 1, householdUnit: 'taza', weightQty: 100, weightUnit: 'g', note: '' },
      { key: 'zapallo-italiano', name: 'Zapallo italiano cocido', subgroup: 'General', householdQty: 1, householdUnit: 'taza', weightQty: 150, weightUnit: 'g', note: '' },
      { key: 'zapallo-camote', name: 'Zapallo camote cocido', subgroup: 'General', householdQty: 0.5, householdUnit: 'taza', weightQty: 70, weightUnit: 'g', note: '' },
      { key: 'porotos-verdes', name: 'Porotos verdes cocidos', subgroup: 'General', householdQty: 0.75, householdUnit: 'taza', weightQty: 70, weightUnit: 'g', note: '' },
      { key: 'betarraga', name: 'Betarraga cocida', subgroup: 'General', householdQty: 0.5, householdUnit: 'taza', weightQty: 90, weightUnit: 'g', note: '' },
      { key: 'champinones', name: 'Champiñones o berenjena cocida', subgroup: 'General', householdQty: 0.75, householdUnit: 'taza', weightQty: 100, weightUnit: 'g', note: '' },
      { key: 'esparragos', name: 'Espárragos', subgroup: 'General', householdQty: 5, householdUnit: 'unidades', weightQty: 100, weightUnit: 'g', note: '' },
    ],
  },
  {
    key: 'hidratacion',
    name: 'Hidratación',
    subtitle: 'Agua, infusiones y bebidas deportivas',
    icon: 'glass-water',
    color: 'sky',
    source: 'MINSAL · Guías de Hidratación',
    perPortion: { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    tip: 'La recomendación general base es 6 a 8 vasos diarios (1.5–2 L), aumentando en días de entrenamiento o calor.',
    items: [
      { key: 'agua', name: 'Agua natural o con gas', subgroup: 'Libre', householdQty: 1, householdUnit: 'vaso estándar', weightQty: 250, weightUnit: 'ml', note: '4 vasos = 1 litro' },
      { key: 'te-cafe', name: 'Té, mate o café sin azúcar', subgroup: 'Infusión', householdQty: 1, householdUnit: 'taza', weightQty: 200, weightUnit: 'ml', note: 'Sin calorías' },
      { key: 'isotonica', name: 'Bebida isotónica deportiva', subgroup: 'Deportivo', householdQty: 1, householdUnit: 'botella chica', weightQty: 500, weightUnit: 'ml', note: '~30g carb (= 1 porc. carb) para entreno >60 min' },
    ],
  },
];

export const MULTIPLIER_OPTIONS = [0.5, 1, 1.5, 2, 3];

/**
 * Formats numbers into clean friendly fractions when exact (¼, ½, ¾, 1½, etc.)
 */
export function formatPrettyQuantity(val) {
  const num = Number(val) || 0;
  if (num <= 0) return '0';
  const rounded = Math.round(num * 8) / 8;
  const whole = Math.floor(rounded);
  const frac = Number((rounded - whole).toFixed(3));

  const fracMap = {
    0.125: '⅛',
    0.25: '¼',
    0.375: '⅜',
    0.5: '½',
    0.625: '⅝',
    0.75: '¾',
    0.875: '⅞',
  };

  if (frac === 0) return String(whole);
  if (fracMap[frac]) {
    return whole > 0 ? `${whole}${fracMap[frac]}` : fracMap[frac];
  }
  return Number(num.toFixed(1)).toString();
}

export function formatScaledHousehold(qty, unit, mult) {
  const scaled = Number(qty) * Number(mult);
  return `${formatPrettyQuantity(scaled)} ${unit}`;
}

export function formatScaledWeight(weightQty, weightUnit, mult) {
  if (!weightQty || weightQty <= 0) return '—';
  const scaled = Math.round(Number(weightQty) * Number(mult) * 10) / 10;
  const txt = Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1).replace(/\.0$/, '');
  return `${txt} ${weightUnit}`;
}
