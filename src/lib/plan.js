/* Planificación por semanas (mesociclos).
   Lo usan el servidor (para que la app Android reciba la semana ya calculada) y la web.
   Sin dependencias: solo funciones puras.

   routine.plan = {
     start: "2026-11-30",          // lunes de la semana 1
     weeks: 12,
     tzOffset: -300,               // minutos respecto a UTC (Ecuador = -300)
     round: 2.5,                   // los kilos se redondean a este múltiplo
     blocks: [{ name: "Volumen", from: 1, to: 4 }],
     deloads: [4, 8],              // semanas de descarga: los accesorios hacen la mitad de series
     test: 12,                     // semana de prueba de máximo
     maxes: [{ key: "banca", name: "Press banca", kg: 120, exId: 10025 }],
     manualWeek: null,             // si se fija, manda sobre la fecha
   }
   Ejercicio con planificación:
     max: "banca",                 // clave del máximo para calcular los kilos por porcentaje
     weeks: [{ w: 1, lines: [{ sets: 5, reps: "5", pct: 75 }], effort, note, skip }],
     alt: { from: 5, exId: 10757 } // desde esa semana se cambia por otro ejercicio */

const DAY = 864e5;

/** Kilos redondeados al múltiplo del plan (2,5 kg por defecto). */
export function roundKg(v, step = 2.5) {
  const s = +step > 0 ? +step : 2.5;
  return Math.round((Math.round(v / s) * s) * 100) / 100;
}

function startMs(plan) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(plan?.start || "");
  if (!m) return null;
  // medianoche del día de inicio en la hora local del plan
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) - (+plan.tzOffset || 0) * 60e3;
}

/** Semana que toca según la fecha (1..weeks). Antes de empezar devuelve 1; después del final, la última. */
export function planWeek(plan, now = Date.now()) {
  if (!plan?.weeks) return null;
  const total = Math.max(1, +plan.weeks);
  if (plan.manualWeek) return Math.min(total, Math.max(1, +plan.manualWeek));
  const t0 = startMs(plan);
  if (t0 == null) return 1;
  const w = Math.floor((now - t0) / (7 * DAY)) + 1;
  return Math.min(total, Math.max(1, w));
}

/** Estado del plan: si ya empezó o terminó. */
export function planStatus(plan, now = Date.now()) {
  const t0 = startMs(plan);
  if (t0 == null || plan?.manualWeek) return "running";
  if (now < t0) return "before";
  if (now >= t0 + Math.max(1, +plan.weeks) * 7 * DAY) return "after";
  return "running";
}

/** Fechas (lunes y domingo) de una semana del plan, en milisegundos. */
export function weekRange(plan, w) {
  const t0 = startMs(plan);
  if (t0 == null) return null;
  const from = t0 + (w - 1) * 7 * DAY;
  return { from, to: from + 7 * DAY };
}

export function weekInfo(plan, w) {
  if (!plan) return null;
  const block = (plan.blocks || []).find((b) => w >= +b.from && w <= +b.to) || null;
  return {
    n: w, total: +plan.weeks || 1, block: block?.name || "",
    deload: (plan.deloads || []).map(Number).includes(w),
    test: +plan.test === w,
  };
}

export const maxOf = (plan, key) => (plan?.maxes || []).find((m) => m.key === key) || null;

/** Kilos de una línea: por porcentaje del máximo o fijos. */
export function lineKg(line, plan, maxKey) {
  if (line.kg != null && line.kg !== "" && !Number.isNaN(+line.kg)) return +line.kg;
  const mx = maxOf(plan, maxKey);
  if (line.pct != null && mx?.kg) return roundKg((+mx.kg * +line.pct) / 100, plan?.round);
  return null;
}

const kgTxt = (v) => (v == null ? "" : `${String(v).replace(".", ",")} kg`);

/** Texto de una línea: "4×3 · 100 kg". */
export function lineText(line, plan, maxKey) {
  const k = lineKg(line, plan, maxKey);
  return `${line.sets}×${line.reps}${k != null ? ` · ${kgTxt(k)}` : ""}`;
}

/** Ejercicio tal como toca en la semana w ("off" si esa semana no se hace). */
export function resolveExercise(e, plan, w) {
  // "base": lo original, para que un editor que guarde la rutina ya calculada no pise la planificación
  const out = { ...e, base: { exId: e.exId, sets: e.sets, reps: e.reps, ...(e.effort ? { effort: e.effort } : {}) } };
  if (e.alt?.exId && w >= +e.alt.from) out.exId = e.alt.exId;
  const info = weekInfo(plan, w);
  const entry = (e.weeks || []).find((x) => +x.w === w);
  if (e.weeks?.length) {
    // semana sin trabajo: el ejercicio se marca "off" (no se borra, para que guardar la rutina no lo pierda)
    if (entry?.skip || (entry && !entry.lines?.length)) return { ...out, off: true, weekNote: "Esta semana no se hace." };
    if (!entry) return out;
    const lines = entry.lines.map((l) => ({ ...l, sets: Math.max(1, +l.sets || 1), reps: String(l.reps ?? ""), kg: lineKg(l, plan, e.max) }));
    out.sets = lines.reduce((t, l) => t + l.sets, 0);
    out.reps = lines.length === 1 ? lines[0].reps : lines.map((l) => l.reps).join("/");
    out.targets = lines.flatMap((l) => Array.from({ length: l.sets }, () => ({ reps: l.reps, kg: l.kg, ...(l.label ? { label: l.label } : {}) })));
    out.rx = lines.map((l) => ({ text: lineText(l, plan, e.max), label: l.label || "" }));
    out.rxText = out.rx.map((r) => r.text).join(" + ");
    if (entry.effort?.type) out.effort = entry.effort;
    out.weekNote = entry.note || "";
    return out;
  }
  if (info?.deload) {
    out.sets = Math.max(1, Math.ceil((+e.sets || 1) / 2));
    out.weekNote = "Descarga: la mitad de series, dejando 3–4 repeticiones en reserva.";
  }
  return out;
}

/** Rutina de la semana w (o la que toca hoy). La rutina original queda intacta. */
export function resolveRoutine(routine, w = null, now = Date.now()) {
  if (!routine?.plan?.weeks) return routine;
  const plan = routine.plan;
  const n = w ?? planWeek(plan, now);
  return {
    ...routine,
    week: { ...weekInfo(plan, n), status: planStatus(plan, now) },
    days: routine.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => resolveExercise(e, plan, n)) })),
  };
}

/** Ejercicios que sí se hacen en el día (sin los marcados "off" esta semana). */
export const activeExercises = (day) => (day?.exercises || []).filter((e) => !e.off);

/** Texto corto para la app Android y notificaciones: "Semana 3 de 12 · Volumen". */
export function weekLabel(week) {
  if (!week) return "";
  return `Semana ${week.n} de ${week.total}${week.block ? ` · ${week.block}` : ""}${week.deload && !week.test ? " · descarga" : ""}${week.test && week.block !== "Prueba" ? " · prueba" : ""}`;
}
