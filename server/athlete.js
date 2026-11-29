/* Modo atleta del administrador: su perfil de asesorado enlazado (se entrena a sí mismo).
   Aquí también va la rutina personal que pidió Andersson, que se carga una sola vez al arrancar. */
import crypto from "node:crypto";
import { knex, J, S } from "./db.js";
import { config } from "./config.js";
import { hashPassword } from "./auth.js";
import { FOREVER, nowISO } from "./util.js";
import { slugify } from "./routes/common.js";
import { routineSchema } from "./routes/schemas.js";
import { bump } from "./versions.js";

/** Devuelve (y crea la primera vez) el perfil de atleta enlazado a un administrador. */
export async function ensureAthlete(admin) {
  if (admin.linked_id) {
    const t = await knex("users").where({ id: admin.linked_id, linked_id: admin.id }).first();
    if (t) return t;
  }
  const [local, domain] = String(admin.email).split("@");
  const email = `${local.split("+")[0]}+atleta@${domain}`.toLowerCase();
  const taken = await knex("users").where({ email }).first();
  if (taken && taken.linked_id !== admin.id) throw Object.assign(new Error("Ya existe una cuenta con el correo de atleta."), { status: 400 });
  const now = nowISO();
  let target = taken;
  await knex.transaction(async (trx) => {
    if (!target) {
      await trx("users").insert({ role: "client", email, password_hash: await hashPassword(crypto.randomBytes(24).toString("base64url")), name: admin.name,
        profile: S({ body: "m" }), created_at: now, consent_version: config.legalVersion, consent_at: now, linked_id: admin.id });
      target = await trx("users").where({ email }).first();
    }
    if (!(await trx("clients").where({ user_id: target.id }).first())) {
      await trx("clients").insert({ user_id: target.id, coach_id: admin.id, active: true,
        data: S({ goal: "Hipertrofia", phone: "", heightCm: null, fee: 0, billingDay: 1, routine: null, planRoutine: null, trial: null, weights: [], measurements: [], notes: [], joinedAt: now }) });
    }
    await trx("users").where({ id: admin.id }).update({ linked_id: target.id });
  });
  return target;
}

/** Administrador al que pertenece esta cuenta (él mismo, su atleta o su perfil de entrenador). */
export async function adminOf(me) {
  if (me.role === "admin") return me;
  if (!me.linked_id) return null;
  const a = await knex("users").where({ id: me.linked_id, role: "admin" }).first();
  if (!a) return null;
  if (me.role === "client" && a.linked_id === me.id) return a; // su atleta
  if (me.role === "coach") return a;                            // su perfil de entrenador
  return null;
}

/** Perfiles a los que puede cambiar: "admin", "athlete" (Mi entrenamiento) y "coach" (Mi perfil de entrenador). */
export async function linkedProfiles(me) {
  const admin = await adminOf(me);
  if (!admin) return [];
  const current = me.role === "admin" ? "admin" : me.role === "coach" ? "coach" : "athlete";
  return ["admin", "athlete", "coach"].filter((p) => p !== current);
}

/** Devuelve (y crea la primera vez) el perfil de entrenador del administrador, con licencia indefinida. */
export async function ensureCoach(admin) {
  const found = await knex("users").where({ linked_id: admin.id, role: "coach" }).first();
  if (found) { await ensureCoachLicense(found.id); return found; }
  const [local, domain] = String(admin.email).split("@");
  const email = `${local.split("+")[0]}+entrenador@${domain}`.toLowerCase();
  if (await knex("users").where({ email }).first()) throw Object.assign(new Error("Ya existe una cuenta con el correo de entrenador."), { status: 400 });
  const now = nowISO();
  let base = slugify(admin.name) || "entrenador", slug = base;
  for (let i = 2; await knex("users").where({ brand_slug: slug }).first(); i++) slug = `${base}-${i}`;
  await knex("users").insert({
    role: "coach", email, password_hash: await hashPassword(crypto.randomBytes(24).toString("base64url")), name: admin.name,
    profile: S({}), brand: S({ businessName: "", color: "", logo: null, tagline: "" }), brand_slug: slug,
    created_at: now, consent_version: config.legalVersion, consent_at: now, linked_id: admin.id,
  });
  const coach = await knex("users").where({ email }).first();
  await ensureCoachLicense(coach.id);
  await bump("g");
  return coach;
}
async function ensureCoachLicense(coachId) {
  const ok = await knex("licenses").where({ coach_id: coachId, revoked: false }).where("expires_at", ">", nowISO()).first();
  if (ok) return;
  const now = nowISO();
  await knex("licenses").insert({ id: `lic-adm-${coachId}-${Date.now().toString(36)}`, code: `ADM-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
    months: 0, coach_id: coachId, created_at: now, activated_at: now, expires_at: FOREVER, revoked: false, note: "Perfil de entrenador del administrador", charges: S([]) });
}

/* ---------------- Rutina personal de Andersson: volumen de 12 semanas (powerbuilding) ----------------
   Metodología: periodización por bloques (Volumen → Fuerza → Intensidad → Prueba), press banca
   2 veces por semana con trabajo entre 60 y 95 % (estilo Sheiko), control con RPE y doble
   progresión en los accesorios. Máximos de partida: press banca 120 kg y peso muerto 220 kg.
   Hombros solo en los días 3 y 5 (nunca seguidos). La semana 1 empieza el lunes 30 nov 2026. */
let n = 0;
const ex = (exId, sets, rest, notes = "", reps = "10-15", extra = {}) => ({ uid: `ra4-${++n}`, exId, sets, reps, rest, notes, ...extra });
const rir = (value) => ({ effort: { type: "rir", value } });
const rpe = (value) => ({ type: "rpe", value });
/** Semana con una o varias líneas: L(series, reps, %, etiqueta) */
const L = (sets, reps, pct, label) => ({ sets, reps: String(reps), pct, ...(label ? { label } : {}) });
const W = (w, lines, effort, note) => ({ w, lines, ...(effort ? { effort: rpe(effort) } : {}), ...(note ? { note } : {}) });
const SKIP = (w) => ({ w, lines: [], skip: true });

// Press banca del día 2 (pesado, de competición: pausa de 1 s en las singles)
const BANCA_D2 = [
  W(1, [L(5, 6, 70)], 7), W(2, [L(5, 6, 72.5)], 7.5), W(3, [L(5, 5, 75)], 8),
  W(4, [L(3, 5, 60)], 6, "Descarga: técnica perfecta, sin cansarte."),
  W(5, [L(5, 4, 77.5)], 7.5), W(6, [L(5, 3, 82.5)], 8), W(7, [L(4, 3, 85)], 8),
  W(8, [L(3, 3, 65)], 6, "Descarga."),
  W(9, [L(1, 1, 87.5, "Single"), L(4, 3, 82.5)], 8, "Single con pausa de competición."),
  W(10, [L(1, 1, 92.5, "Single"), L(3, 2, 85)], 8, "Single con pausa de competición."),
  W(11, [L(1, 1, 95, "Single"), L(2, 2, 87.5)], 8, "Si el single de la semana 10 salió a RPE 9 o más, quédate en 110 kg."),
  W(12, [L(3, 2, 70)], 6, "Ligero: la prueba de máximo es el día 5."),
];
// Press banca del día 5 (pausa de 2 s en el pecho); semana 12 = prueba de máximo
const BANCA_D5 = [
  W(1, [L(4, 6, 65)], 7), W(2, [L(4, 6, 67.5)], 7), W(3, [L(4, 6, 70)], 7.5),
  W(4, [L(3, 5, 57.5)], 6, "Descarga."),
  W(5, [L(4, 5, 70)], 7.5), W(6, [L(4, 5, 72.5)], 7.5), W(7, [L(4, 4, 75)], 8),
  W(8, [L(3, 3, 62.5)], 6, "Descarga."),
  W(9, [L(3, 5, 72.5)], 7.5), W(10, [L(3, 4, 75)], 8), W(11, [L(3, 3, 70)], 7, "Semana suave antes de la prueba."),
  W(12, [L(1, 1, 92.5, "Intento 1"), L(1, 1, 100, "Intento 2"), L(1, 1, 104, "Intento 3 (125–130 kg)")], null,
    "Prueba de máximo con pausa de competición. Calienta: barra, 40 %, 60 %, 75 %, 85 %. Descansa 4–5 min entre intentos. Si el intento 2 sale fácil, ve por 127,5–130 kg."),
];
// Press banca agarre cerrado (día 5), en % del máximo de banca
const CERRADO = [
  W(1, [L(3, 8, 60)]), W(2, [L(3, 8, 62.5)]), W(3, [L(3, 8, 65)]), SKIP(4),
  W(5, [L(3, 6, 70)]), W(6, [L(3, 6, 72.5)]), W(7, [L(3, 6, 75)]), SKIP(8),
  W(9, [L(3, 5, 75)]), W(10, [L(3, 5, 77.5)]), SKIP(11), SKIP(12),
];
// Peso muerto (día 1); semana 12 = prueba de máximo
const PM = [
  W(1, [L(4, 5, 70)], 7), W(2, [L(4, 5, 72.5)], 7), W(3, [L(4, 4, 77.5)], 8),
  W(4, [L(3, 3, 60)], 6, "Descarga."),
  W(5, [L(4, 3, 80)], 7.5), W(6, [L(4, 3, 82.5)], 8), W(7, [L(3, 2, 87.5)], 8),
  W(8, [L(3, 3, 65)], 6, "Descarga."),
  W(9, [L(1, 1, 90, "Single"), L(3, 2, 82.5)], 8), W(10, [L(1, 1, 92.5, "Single"), L(2, 2, 85)], 8),
  W(11, [L(1, 1, 95, "Single")], 8, "Solo si el single de la semana 10 salió a RPE 8 o menos; si no, haz 1×1 con 202,5 kg."),
  W(12, [L(1, 1, 93, "Intento 1"), L(1, 1, 100, "Intento 2"), L(1, 1, 104, "Intento 3 (227,5–235 kg)")], null,
    "Prueba de máximo. Calienta: barra, 40 %, 60 %, 75 %, 85 %. Descansa 4–5 min entre intentos. Si el intento 2 sale fácil, ve por 232,5–235 kg."),
];
// Peso muerto rumano (día 4), en % del máximo de peso muerto
const RUMANO = [
  W(1, [L(3, 8, 50)], 7), W(2, [L(3, 8, 50)], 7), W(3, [L(3, 8, 52.5)], 7), W(4, [L(2, 8, 45)], 6),
  W(5, [L(3, 6, 55)], 7), W(6, [L(3, 6, 55)], 7), W(7, [L(3, 6, 56.5)], 7), W(8, [L(2, 6, 45)], 6),
  W(9, [L(3, 5, 55)], 7), W(10, [L(3, 5, 55)], 7), W(11, [L(2, 5, 50)], 6), SKIP(12),
];

export function andersonRoutine() {
  n = 0;
  return {
    name: "Volumen · fuerza en banca y peso muerto", goal: "Hipertrofia", frequency: 5,
    notes: "Básicos: sigue los kilos de cada semana. Calienta subiendo poco a poco (barra, 40 %, 60 %, 75 %). Si el peso del día se siente a RPE 9 o más, baja un 5 % el resto de series. Accesorios: termina cada serie a 1–2 repeticiones del fallo; cuando completes el máximo de repeticiones en todas, sube el peso.",
    plan: {
      start: "2026-11-30", weeks: 12, tzOffset: -300, round: 2.5,
      blocks: [{ name: "Volumen", from: 1, to: 4 }, { name: "Fuerza", from: 5, to: 8 }, { name: "Intensidad", from: 9, to: 11 }, { name: "Prueba", from: 12, to: 12 }],
      deloads: [4, 8, 12], test: 12,
      maxes: [{ key: "banca", name: "Press banca", kg: 120, exId: 10025 }, { key: "pm", name: "Peso muerto", kg: 220, exId: 10032 }],
      manualWeek: null,
      note: "Objetivo realista al terminar: 125–130 kg en press banca y 225–235 kg en peso muerto. Come 200–300 kcal sobre tu mantenimiento con 1,8–2,2 g de proteína por kilo, y mide tu cintura cada semana.",
    },
    days: [
      { id: "d-at-1", name: "Día 1 · Pierna A (peso muerto)", exercises: [
        ex(10032, 4, 240, "Básico. Descansa 3–5 min.", "5", { max: "pm", weeks: PM }), // Peso muerto con barra
        ex(194, 4, 120, "", "8-12", rir(2)),                 // Sentadilla péndulo
        ex(195, 3, 120, "", "10-12", rir(2)),                // Belt squat
        ex(15, 3, 120, "", "10-15", rir(2)),                 // Prensa
        ex(69, 3, 90, "", "12-15", rir(1)),                  // Extensión de cuádriceps
        ex(73, 3, 90, "", "10-12", rir(1)),                  // Curl femoral sentado
        ex(81, 2, 60, "Para activar glúteo medio", "15", rir(1)), // Abductores
        ex(82, 3, 60, "", "12-15", rir(1)),                  // Aductores
        ex(18, 4, 60, "", "10-15", rir(1)),                  // Gemelos de pie
        ex(10857, 3, 60, "Aprieta el abdomen como en el peso muerto", "10"), // Rueda abdominal
      ] },
      { id: "d-at-2", name: "Día 2 · Pecho A (fuerza) y tríceps", exercises: [
        ex(10025, 5, 210, "Básico de competición. Descansa 3–4 min.", "5", { max: "banca", weeks: BANCA_D2 }), // Press de banca con barra
        ex(11, 4, 120, "Desde la semana 5: press inclinado en Smith", "8-12", { ...rir(2), alt: { from: 5, exId: 10757 } }), // Press inclinado con mancuernas
        ex(32, 3, 60, "", "12-15", rir(1)),                  // Pec deck
        ex(61, 3, 90, "Con barra, sentado", "10-12", rir(1)), // Extensión de tríceps sobre la cabeza
        ex(6, 3, 60, "", "12-15", rir(1)),                   // Extensión de tríceps en polea
        ex(169, 2, 60, "Polea cruzada, cada brazo", "12-15", rir(1)), // Extensión de tríceps a una mano
      ] },
      { id: "d-at-3", name: "Día 3 · Espalda y hombros", exercises: [
        ex(134, 4, 120, "", "8-12", rir(2)),                 // Remo en Hammer
        ex(12, 4, 90, "Desde la semana 5: jalón con agarre neutro", "10-12", { ...rir(2), alt: { from: 5, exId: 10818 } }), // Jalón al pecho
        ex(10652, 3, 120, "Con lastre si puedes; para ganar dorsal", "6-10", rir(2)), // Dominada
        ex(21, 3, 90, "Unilateral", "10-12", rir(2)),        // Remo con mancuerna a una mano
        ex(146, 3, 120, "Press militar en Smith", "8-10", rir(2)), // Press de hombros en Smith
        ex(212, 3, 60, "Aperturas en máquina de hombros", "12-15", rir(1)), // Elevaciones laterales en máquina
        ex(148, 3, 60, "Unilateral, cada brazo", "12-15", rir(1)), // Elevación lateral en polea
        ex(150, 3, 60, "Pec deck para deltoide posterior", "12-15", rir(1)), // Pájaros en máquina
        ex(20, 3, 60, "Codos altos, tira hacia la cara", "15", rir(1)), // Face pull
      ] },
      { id: "d-at-4", name: "Día 4 · Pierna B (femoral y glúteo)", exercises: [
        ex(14, 3, 150, "Moderado, sin llegar al fallo", "8", { max: "pm", weeks: RUMANO }), // Peso muerto rumano
        ex(8, 4, 120, "", "8-12", rir(2)),                   // Hip thrust
        ex(73, 3, 90, "", "10-12", rir(1)),                  // Curl femoral sentado
        ex(17, 3, 90, "", "10-12", rir(1)),                  // Curl femoral acostado
        ex(15, 3, 120, "", "10-15", rir(2)),                 // Prensa
        ex(194, 3, 120, "", "10-12", rir(2)),                // Sentadilla péndulo
        ex(81, 2, 60, "", "15", rir(1)),                     // Abductores
        ex(82, 3, 60, "", "12-15", rir(1)),                  // Aductores
        ex(83, 4, 60, "", "12-15", rir(1)),                  // Gemelos sentado
        ex(12135, 3, 60, "30–45 segundos; con disco si se hace fácil", "30-45 s"), // Plancha
      ] },
      { id: "d-at-5", name: "Día 5 · Pecho B (técnica), espalda y bíceps", exercises: [
        ex(10025, 4, 210, "Pausa de 2 s en el pecho. Descansa 3 min.", "6", { max: "banca", weeks: BANCA_D5 }), // Press de banca con barra
        ex(10030, 3, 150, "Fortalece el bloqueo", "8", { max: "banca", weeks: CERRADO }), // Press de banca agarre cerrado
        ex(204, 4, 90, "", "10-12", rir(2)),                 // Jalón al pecho en Hammer
        ex(138, 4, 90, "", "8-12", rir(2)),                  // Remo en T con pecho apoyado
        ex(36, 3, 90, "", "10-12", rir(2)),                  // Remo sentado en polea
        ex(30, 3, 60, "", "12-15", rir(1)),                  // Cruce de poleas
        ex(49, 3, 60, "", "8-12", rir(1)),                   // Curl con barra
        ex(50, 3, 60, "", "10-12", rir(1)),                  // Curl martillo
        ex(13, 4, 60, "Hombro lateral (con mancuernas)", "12-15", rir(1)), // Elevaciones laterales
      ] },
    ],
  };
}

const KEY = "athlete-routine:andersson:v4";
const ADMIN_EMAIL = "anderssontoapanta@gmail.com";

/** Carga la rutina una sola vez (si ya tenía otra, se guarda como respaldo). Se puede repetir sin duplicar nada. */
export async function loadAnderssonRoutine() {
  const prev = await knex("settings").where({ key: KEY }).first();
  const st = J(prev?.value, null);
  if (prev && !(st?.state === "running" && Date.now() - Date.parse(st.at) > 180e3)) return;
  const claim = S({ at: nowISO(), state: "running" });
  if (prev) { if (!(await knex("settings").where({ key: KEY, value: prev.value }).update({ value: claim }))) return; }
  else { try { await knex("settings").insert({ key: KEY, value: claim }); } catch { return; } }
  const done = (state) => knex("settings").where({ key: KEY }).update({ value: S({ at: nowISO(), state }) });
  const admin = await knex("users").where({ email: ADMIN_EMAIL, role: "admin" }).first();
  if (!admin) { console.warn("[atleta] No existe el administrador"); return done("sin admin"); }
  const athlete = await ensureAthlete(admin);
  const routine = routineSchema.parse(andersonRoutine());
  const c = await knex("clients").where({ user_id: athlete.id }).first();
  const data = J(c.data, {});
  if (data.routine) data.prevRoutine = data.routine; // la anterior queda de respaldo
  data.routine = routine;
  data.goal = "Hipertrofia";
  await knex("clients").where({ user_id: athlete.id }).update({ data: S(data) });
  await bump(`u:${athlete.id}`, `u:${admin.id}`, "g");
  await done(`listo · atleta ${athlete.id}`);
  console.log(`[atleta] Plan de volumen de 12 semanas cargado para ${ADMIN_EMAIL}`);
}
