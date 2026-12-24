import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Lightbulb,
  RefreshCw,
  Sparkles,
  TrendingDown,
} from 'lucide-react';

const GENERAL_NUTRITION_TIPS = [
  {
    category: 'Proteínas',
    text: 'Las proteínas son la base nutricional: protegen tu masa muscular, aumentan la saciedad y un pequeño exceso ocasional no es negativo.',
  },
  {
    category: 'Proteínas',
    text: 'Distribuir tus proteínas en 3 o 4 comidas al día favorece una mejor síntesis muscular y mantiene estable tu apetito.',
  },
  {
    category: 'Proteínas',
    text: 'Un desayuno con al menos 1 porción de proteína (huevos, yogur griego o queso fresco) reduce los antojos de la tarde.',
  },
  {
    category: 'Proteínas',
    text: 'Combinar legumbres con cereales (como lentejas con arroz) forma una proteína vegetal completa y rica en fibra.',
  },
  {
    category: 'Verduras',
    text: 'Comer verduras extra nunca juega en contra: aportan volumen, vitaminas y fibra casi sin sumar calorías.',
  },
  {
    category: 'Verduras',
    text: 'Intenta que la mitad de tu plato en almuerzo y cena tenga verduras de distintos colores: cada color aporta antioxidantes diferentes.',
  },
  {
    category: 'Verduras',
    text: 'Empezar la comida por la ensalada o verduras ayuda a moderar la curva de glucosa del resto del plato.',
  },
  {
    category: 'Grasas saludables',
    text: 'Las grasas saludables (palta, aceite de oliva, frutos secos) son esenciales para tus hormonas, pero tienen alta densidad calórica: mídelas con cariño.',
  },
  {
    category: 'Grasas saludables',
    text: 'Una cucharada de aceite de oliva o un puñado pequeño de nueces ya cuenta como porción de grasa saludable; medirlas evita excesos invisibles.',
  },
  {
    category: 'Grasas saludables',
    text: 'El pescado azul (salmón, jurel, atún, sardina) aporta Omega-3 antiinflamatorio y proteína de altísima calidad en el mismo plato.',
  },
  {
    category: 'Carbohidratos',
    text: 'Los carbohidratos no son enemigos: son el combustible principal de tu cerebro y tus entrenamientos cuando se ajustan a tu meta diaria.',
  },
  {
    category: 'Carbohidratos',
    text: 'Preferir carbohidratos integrales (avena, quinoa, pan integral, legumbres) te da energía más estable y prolongada que los refinados.',
  },
  {
    category: 'Carbohidratos',
    text: 'Acompañar un carbohidrato con proteína o fibra evita picos rápidos de azúcar y te mantiene satisfecho por más horas.',
  },
  {
    category: 'Frutas',
    text: 'La fruta entera siempre es mejor que el jugo: conserva su fibra natural y libera su energía de forma gradual.',
  },
  {
    category: 'Frutas',
    text: 'Una fruta con yogur o un par de nueces es una de las colaciones más equilibradas y prácticas para media tarde.',
  },
  {
    category: 'Lácteos',
    text: 'Los lácteos fermentados como yogur natural o kéfir aportan calcio, proteína y probióticos que cuidan tu microbiota intestinal.',
  },
  {
    category: 'Hidratación',
    text: 'Muchas veces la sensación de hambre entre comidas es en realidad sed leve: prueba tomar un vaso de agua primero.',
  },
  {
    category: 'Hidratación',
    text: 'Mantenerte bien hidratado mejora tu concentración, digestión y rendimiento físico; el agua extra siempre suma a favor.',
  },
  {
    category: 'Horarios',
    text: 'Respetar tus ventanas de comida evita llegar a la noche con hambre acumulada, cuando es más fácil pasarse en carbohidratos o grasas.',
  },
  {
    category: 'Horarios',
    text: 'No necesitas comer todo de una vez: tu cuerpo aprovecha mejor los nutrientes cuando los repartes con ritmo a lo largo del día.',
  },
  {
    category: 'Saciedad',
    text: 'Masticar con calma y tomarte al menos 15–20 minutos para comer permite que lleguen a tiempo las señales naturales de saciedad.',
  },
  {
    category: 'Fibra',
    text: 'La fibra de verduras, frutas, avena y legumbres alimenta tus bacterias intestinales beneficiosas y mejora tu salud metabólica.',
  },
  {
    category: 'Constancia',
    text: 'La nutrición es un promedio mensual, no un examen de un solo día: un 85% constante vale mucho más que un 100% de dos días.',
  },
  {
    category: 'Constancia',
    text: 'Si en una comida te pasaste un poco, no te saltes la siguiente: simplemente retoma tu pauta normal y sigue sumando.',
  },
  {
    category: 'Planificación',
    text: 'Tener proteínas y verduras listas en el refrigerador hace que cumplir tu pauta en días ocupados sea el doble de fácil.',
  },
  {
    category: 'Descanso',
    text: 'Dormir menos de 7 horas aumenta la hormona del apetito (grelina) y los antojos dulces al día siguiente: el descanso también nutre.',
  },
  {
    category: 'Equilibrio',
    text: 'Un exceso pequeño en verduras o proteína no arruina tu día; pon tu principal atención en no pasarte con grasas y ultraprocesados.',
  },
  {
    category: 'Energía',
    text: 'Si entrenas fuerza o cardio intenso, prioriza proteína + carbohidrato en tu comida posterior para acelerar la recuperación.',
  },
  {
    category: 'Micronutrientes',
    text: 'Variar tus fuentes de fruta y verdura durante la semana cubre de forma natural vitaminas y minerales sin depender de suplementos.',
  },
  {
    category: 'Mindfulness',
    text: 'Registrar tus porciones justo después de comer toma menos de 5 segundos y evita olvidos al final de la noche.',
  },
];

function pickRandomIndex(length, exclude = -1) {
  if (length <= 1) return 0;
  let idx = Math.floor(Math.random() * length);
  if (idx === exclude) {
    idx = (idx + 1) % length;
  }
  return idx;
}

export default function DailyTipsCard({ insights = [] }) {
  const [tipIndex, setTipIndex] = useState(() => pickRandomIndex(GENERAL_NUTRITION_TIPS.length));
  const [insightIndex, setInsightIndex] = useState(0);

  // Randomize insight whenever the insights pool arrives or updates count
  useEffect(() => {
    if (insights && insights.length > 0) {
      setInsightIndex(pickRandomIndex(insights.length));
    } else {
      setInsightIndex(0);
    }
  }, [insights?.length]);

  const tip = GENERAL_NUTRITION_TIPS[tipIndex] || GENERAL_NUTRITION_TIPS[0];
  const currentInsight = insights && insights.length > 0 ? insights[insightIndex % insights.length] : null;

  function handleShuffle() {
    setTipIndex((prev) => pickRandomIndex(GENERAL_NUTRITION_TIPS.length, prev));
    if (insights && insights.length > 1) {
      setInsightIndex((prev) => pickRandomIndex(insights.length, prev));
    }
  }

  return (
    <section className="card" aria-label="Consejos y valoración nutricional">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <h3 className="card-title" style={{ margin: 0 }}>
          <Sparkles size={17} style={{ color: 'var(--accent-strong)' }} />
          Notas de Procat para ti
        </h3>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleShuffle}
          title="Ver otro consejo y valoración"
        >
          <RefreshCw size={13} />
          Otro
        </button>
      </div>

      <div className="section-stack" style={{ gap: 10 }}>
        {/* Personalized monthly compliance evaluation */}
        {currentInsight && (
          <div
            style={{
              padding: '12px 13px',
              borderRadius: 16,
              background:
                currentInsight.type === 'excess'
                  ? 'var(--danger-soft)'
                  : currentInsight.type === 'deficit'
                  ? 'var(--warning-soft)'
                  : 'var(--success-soft)',
              border:
                currentInsight.type === 'excess'
                  ? '1px solid rgba(239, 68, 68, 0.3)'
                  : currentInsight.type === 'deficit'
                  ? '1px solid rgba(245, 158, 11, 0.35)'
                  : '1px solid color-mix(in srgb, var(--success) 36%, transparent)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.76rem',
                fontWeight: 900,
                marginBottom: 5,
                color:
                  currentInsight.type === 'excess'
                    ? 'var(--danger)'
                    : currentInsight.type === 'deficit'
                    ? '#d97706'
                    : 'var(--success)',
              }}
            >
              {currentInsight.type === 'excess' ? (
                <AlertTriangle size={14} />
              ) : currentInsight.type === 'deficit' ? (
                <TrendingDown size={14} />
              ) : (
                <Award size={14} />
              )}
              <span>Tu valoración del mes · {currentInsight.tag}</span>
            </div>
            <p style={{ margin: 0, fontSize: '0.84rem', fontWeight: 700, lineHeight: 1.4 }}>
              {currentInsight.text}
            </p>
          </div>
        )}

        {/* Randomized general nutrition tip */}
        <div
          style={{
            padding: '12px 13px',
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
              marginBottom: 5,
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.76rem',
                fontWeight: 900,
                color: 'var(--accent-strong)',
              }}
            >
              <Lightbulb size={14} />
              Consejo nutricional · {tip.category}
            </span>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: '0.84rem',
              fontWeight: 700,
              color: 'var(--text)',
              lineHeight: 1.42,
            }}
          >
            {tip.text}
          </p>
        </div>
      </div>
    </section>
  );
}
