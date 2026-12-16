# Nutri-Procat

App web *mobile-first* (PWA instalable en celular y adaptable a PC) para registrar diariamente porciones nutricionales, planificar comidas por horario, consultar equivalencias oficiales y evaluar tu rendimiento mensual junto a **Procat**, tu gato nutricionista estilo cómic.

## Características principales

- **Pauta por comidas interactiva y ordenable:** comidas configurables (por defecto *Desayuno, Almuerzo y Cena*) con rango horario, cuadros clicables con barra de progreso que suman automáticamente a los nutrientes totales diarios, ejemplos editables y reordenamiento arrastrando desde puntos (`⋮⋮`).
- **Motor nutricional ponderado + ritmo por horario:** cada nutriente tiene nivel de importancia (`Esencial`, `Alta`, `Media`, `Complementaria`, `Control de tope`), regla de déficit y regla de exceso (`Libre` como verduras/agua, `Tolerante` como proteínas, `Suave`, `Moderada`, `Estricta` como grasas). Durante el día evalúa tu ritmo según los horarios de tus comidas sin penalizarte temprano en la mañana, preservando intactos los *snapshots* de días pasados al editar tu pauta.
- **Mascota Procat reactiva (3 estados estilo cómic):** cambia de ánimo según tu puntaje mensual (`< 75%` *Enojado*, `75%–95%` *Alegre*, `> 95%` *Muy contento*), muestra diagnósticos de exceso/déficit prioritario y notas aleatorias con consejos y valoraciones de tu mes.
- **Calendario histórico en tiempo real:** clasifica cada día en **Perfecto (`> 95%`, con estrella ★)**, **Cumplido (`75–95%`)** e **Incompleto (`< 75%`)**, con vista previa del día, salto directo a edición y resumen mensual por nutriente.
- **Pestaña de Equivalencias (INTA Chile / MINSAL + deportivo):** 7 grupos nutricionales con buscador instantáneo, multiplicador en vivo (`×0.5`, `×1`, `×1.5`, `×2`, `×3`), resumen de kcal y macros por grupo, favoritos ★ y equivalencias personalizadas.
- **Multi-usuario con carpetas privadas:** login simple con *Guardar usuario*, flujo *Olvidé mi contraseña* hacia el administrador, panel Admin para crear usuarios y restablecer claves, y base de datos SQLite aislada por usuario en `data/users/<usuario>/nutri.db`.
- **Personalización:** modo **Día / Noche / Sistema**, 6 temas de color predefinidos con contornos degradados y exportación personal a CSV/JSON.

## Stack

- **Backend:** Node.js 22+ (`node:sqlite` nativo, Express 5, Helmet, sesiones por cookie HttpOnly, hashing `scrypt`).
- **Frontend:** React 19 + Vite + `lucide-react` (PWA instalable).
- **Despliegue:** `systemd` + proxy inverso Nginx bajo subruta `/nutri-procat`.

## Instalación y uso local

```bash
npm run install:all
cp .env.example .env
# Edita .env para definir tu puerto y contraseña inicial de administrador
npm run build
npm start
```

Disponible en `http://127.0.0.1:8003/nutri-procat/`.

## Despliegue en mini PC (`systemd` + Nginx)

1. Copia [deploy/nutri-procat.service](deploy/nutri-procat.service) en `/etc/systemd/system/nutri-procat.service`, ajusta usuario/rutas si es necesario y habilítalo:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now nutri-procat
   ```
2. Incluye [deploy/nginx-nutri-procat.conf](deploy/nginx-nutri-procat.conf) en tu bloque `server` de Nginx y recarga:
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```
