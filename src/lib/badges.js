/* Insignias del asesorado: los 12 rangos (por XP) y los logros que se desbloquean entrenando.
   Todo sale de lo que ya registra (entrenamientos, récords, check-ins, hábitos); no se guarda nada aparte. */
import { RANKS, dayStreak, habitStreak, rankOf, xpOf } from "./coaching";

const tierOf = (name) => name.split(" ")[0].toLowerCase();

/** Volumen de una sesión en kg (series hechas, sin calentamiento). */
function volume(w) {
  let v = 0;
  for (const e of w.exercises || []) for (const s of e.sets || []) {
    if (!s.done || s.kind === "w") continue;
    v += (+s.weight || 0) * (+s.reps || 0);
    for (const d of s.drops || []) if (d.done) v += (+d.weight || 0) * (+d.reps || 0);
  }
  return v;
}

/** Logros: [id, nombre, cómo se gana, ícono, valor actual → meta]. */
const LOGROS = [
  ["first", "Primer paso", "Completa tu primer entrenamiento", "play", (m) => [m.workouts, 1]],
  ["w10", "Constante", "10 entrenamientos", "dumbbell", (m) => [m.workouts, 10]],
  ["w50", "Imparable", "50 entrenamientos", "dumbbell", (m) => [m.workouts, 50]],
  ["w100", "Centurión", "100 entrenamientos", "trophy", (m) => [m.workouts, 100]],
  ["pr1", "Nuevo récord", "Supera tu mejor marca en un ejercicio", "chart", (m) => [m.prs, 1]],
  ["pr25", "Rompe récords", "25 récords personales", "trophy", (m) => [m.prs, 25]],
  ["week4", "Un mes cumpliendo", "4 semanas seguidas cumpliendo tu meta", "calendar", (m) => [m.weeks, 4]],
  ["week12", "Disciplina", "12 semanas seguidas cumpliendo tu meta", "calendar", (m) => [m.weeks, 12]],
  ["days7", "Racha de fuego", "7 días seguidos entrenando o con hábitos", "flame", (m) => [m.days, 7]],
  ["habits7", "Hábitos de hierro", "7 días seguidos con todos tus hábitos", "check", (m) => [m.habitDays, 7]],
  ["ci1", "Primer check-in", "Envía tu primer check-in semanal", "note", (m) => [m.checkins, 1]],
  ["ci10", "Siempre al día", "10 check-ins enviados", "note", (m) => [m.checkins, 10]],
  ["t100", "Club de las 100 t", "Levanta 100 toneladas en total", "scale", (m) => [Math.floor(m.tons), 100]],
];

/**
 * @param c          asesorado (con checkins, habitLog…)
 * @param workouts   todos los entrenamientos (se filtran los suyos)
 * @param weeks      semanas seguidas cumpliendo su meta (weekStreak)
 */
export function badgesOf(c, workouts, weeks = 0) {
  const mine = workouts.filter((w) => w.clientId === c?.userId);
  const xp = xpOf(c, workouts);
  const rank = rankOf(xp);
  const m = {
    workouts: mine.length,
    prs: mine.reduce((t, w) => t + (w.prs?.length || 0), 0),
    weeks, days: dayStreak(c, workouts), habitDays: habitStreak(c),
    checkins: c?.checkins?.length || 0,
    tons: mine.reduce((t, w) => t + volume(w), 0) / 1000,
  };
  const logros = LOGROS.map(([id, name, desc, icon, f]) => {
    const [cur, goal] = f(m);
    return { id, name, desc, icon, cur: Math.min(cur, goal), goal, done: cur >= goal };
  });
  const ranks = RANKS.map((r, i) => ({ ...r, tier: tierOf(r.name), done: xp >= r.xp, current: i === rank.index }));
  return { xp, rank, ranks, logros, earned: logros.filter((l) => l.done).length };
}
