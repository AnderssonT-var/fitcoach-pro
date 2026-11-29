import { useMemo, useState } from "react";
import Icon from "../../ui/Icon";
import { Confirm, Empty, Field, Modal, toast, run } from "../../ui/kit";
import { useApp } from "../../context";
import { exerciseById, exerciseImage, newUid, saveRoutine, saveTemplate, useDB, userById } from "../../store/db";
import { ExerciseDetail, ExerciseFilters, ExerciseTile, MoreExercises, useExerciseFilters } from "../../ui/exercises";
import { clock } from "../../lib/format";
import { GOALS } from "./Clients";
import { DROP_DEFAULT, DROP_PCTS, dropLabel, isDrop } from "../../workout/dropset";
import { RoutineBalance } from "../../workout/MuscleLoad";
import { RIR_VALUES, RPE_VALUES, TEMPO_RE, effortLabel, supersets, tempoHelp } from "../../workout/techniques";
import { PlanSettings, WeeksEditor, weekSummary } from "./PlanEditor";
import { planWeek } from "../../lib/plan";

const RESTS = [30, 45, 60, 75, 90, 120, 150, 180, 240];
const blank = () => ({ name: "", goal: "Hipertrofia", frequency: 3, notes: "", days: [{ id: newUid(), name: "Día 1", exercises: [] }] });
const cloneWithIds = (r) => ({ ...structuredClone(r), days: r.days.map((d) => ({ ...structuredClone(d), id: newUid(), exercises: d.exercises.map((e) => ({ ...e, uid: newUid() })) })) });

export default function RoutineEditor({ clientId, slot = "current", self = false, onSaved }) {
  const db = useDB();
  const { me } = useApp();
  const client = db.clients.find((c) => c.userId === clientId);
  const user = userById(db, clientId);
  const first = user.name.split(" ")[0];
  const isPlan = slot === "plan";
  const saved = (isPlan ? client.planRoutine : client.routineBase ?? client.routine) ?? null;
  const [draft, setDraft] = useState(() => (saved ? structuredClone(saved) : null));
  const [dayIdx, setDayIdx] = useState(0);
  const [picker, setPicker] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [asTemplate, setAsTemplate] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const [askDelDay, setAskDelDay] = useState(false);
  const [view, setView] = useState(null);
  const [weeksFor, setWeeksFor] = useState(null); // índice del ejercicio que se planifica por semanas

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  if (!draft) {
    return (
      <section className="panel">
        <Empty icon="dumbbell" title={self ? "Arma tu rutina" : isPlan ? `Prepara el plan completo de ${first}` : `${first} todavía no tiene rutina`}
          text={self ? "Elige los días, los ejercicios, series, repeticiones y descansos. Luego la entrenas desde Inicio o Mi rutina." : isPlan ? "Es la rutina específica para sus objetivos. Se activa sola cuando termine la prueba (o cuando tú decidas). Mientras tanto no la ve." : "Empieza desde cero o parte de una de tus plantillas y ajústala a su nivel."}
          action={<div className="row wrap" style={{ justifyContent: "center" }}>
            {isPlan && client.routine && <button className="btn btn-quiet" onClick={() => setDraft({ ...cloneWithIds(client.routine), name: `Plan completo de ${first}` })}><Icon name="copy" size={18} />Partir de la rutina de prueba</button>}
            {!self && <button className="btn btn-quiet" onClick={() => setTemplates(true)}><Icon name="layers" size={18} />Usar plantilla</button>}
            <button className="btn btn-primary" onClick={() => setDraft({ ...blank(), goal: client.goal, name: self ? "Mi rutina" : isPlan ? `Plan completo de ${first}` : client.trial?.status === "active" ? `Prueba de ${first}` : `Plan de ${first}` })}><Icon name="plus" size={18} />Empezar desde cero</button>
          </div>} />
        {templates && <TemplatePicker onClose={() => setTemplates(false)} onPick={(t) => { setDraft(cloneWithIds(t)); setDayIdx(0); setTemplates(false); }} />}
      </section>
    );
  }

  const day = draft.days[Math.min(dayIdx, draft.days.length - 1)];
  const up = (fn) => setDraft((d) => { const n = structuredClone(d); fn(n); return n; });
  const upDay = (fn) => up((n) => fn(n.days[Math.min(dayIdx, n.days.length - 1)]));
  const total = draft.days.reduce((t, d) => t + d.exercises.length, 0);

  function save() {
    if (!draft.name.trim()) return toast("Ponle un nombre a la rutina", "alert");
    if (!total) return toast("Agrega al menos un ejercicio", "alert");
    run(saveRoutine(clientId, draft, slot), self ? "Rutina guardada" : isPlan ? `Plan completo guardado. Se activará al terminar la prueba` : `Rutina guardada. ${first} ya la ve en su app`);
    onSaved?.();
  }

  return (
    <div className="stack-lg">
      <section className="panel panel-pad stack">
        <div className="form-grid">
          <Field label="Nombre de la rutina" id="re-name"><input id="re-name" className="input" value={draft.name} onChange={(e) => up((n) => { n.name = e.target.value; })} /></Field>
          <Field label="Objetivo" id="re-goal"><select id="re-goal" className="select" value={draft.goal} onChange={(e) => up((n) => { n.goal = e.target.value; })}>{GOALS.map((g) => <option key={g}>{g}</option>)}</select></Field>
          <div className="full field">
            <span className="label">Entrenamientos por semana</span>
            <div className="chips" role="group" aria-label="Entrenamientos por semana">
              {[1, 2, 3, 4, 5, 6].map((k) => <button key={k} className="chip" aria-pressed={draft.frequency === k} onClick={() => up((n) => { n.frequency = k; })} style={{ minWidth: 44, justifyContent: "center" }}>{k}</button>)}
            </div>
          </div>
          <div className="full"><Field label="Indicaciones generales" id="re-notes"><textarea id="re-notes" className="textarea" rows={2} value={draft.notes} placeholder={`Ej.: calienta 10 min antes de empezar`} onChange={(e) => up((n) => { n.notes = e.target.value; })} /></Field></div>
        </div>
        {!self && <div className="row wrap gap-sm">
          <button className="btn btn-quiet btn-sm" onClick={() => setTemplates(true)}><Icon name="layers" size={16} />Reemplazar con plantilla</button>
          <button className="btn btn-quiet btn-sm" onClick={() => setAsTemplate(true)} disabled={!total}><Icon name="copy" size={16} />Guardar como plantilla</button>
        </div>}
      </section>

      <PlanSettings draft={draft} up={up} self={self} />

      <section className="panel">
        <div className="panel-head" style={{ flexWrap: "wrap" }}>
          <div className="chips" role="tablist" aria-label="Días de la rutina">
            {draft.days.map((d, i) => (
              <button key={d.id} role="tab" className="chip" aria-selected={i === dayIdx} aria-pressed={i === dayIdx} onClick={() => setDayIdx(i)}>
                {d.name || `Día ${i + 1}`}<span className="chip-n">{d.exercises.length}</span>
              </button>
            ))}
            <button className="chip" onClick={() => { up((n) => { n.days.push({ id: newUid(), name: `Día ${n.days.length + 1}`, exercises: [] }); }); setDayIdx(draft.days.length); }}>
              <Icon name="plus" size={15} />Día
            </button>
          </div>
        </div>
        <div className="panel-body stack">
          <div className="row wrap" style={{ alignItems: "flex-end" }}>
            <div className="grow" style={{ maxWidth: 320 }}>
              <Field label="Nombre del día" id="re-day"><input id="re-day" className="input" value={day.name} onChange={(e) => upDay((d) => { d.name = e.target.value; })} placeholder="Ej.: Torso" /></Field>
            </div>
            {draft.days.length > 1 && <button className="btn btn-ghost btn-sm" onClick={() => setAskDelDay(true)}><Icon name="trash" size={16} />Quitar día</button>}
          </div>

          {day.exercises.length === 0 && <div className="note-box"><Icon name="dumbbell" size={18} />Este día no tiene ejercicios. Agrega el primero desde tu biblioteca.</div>}

          <ol className="stack" style={{ listStyle: "none", padding: 0, margin: 0, gap: 10 }}>
            {(() => { const ss = supersets(day.exercises); return day.exercises.map((e, i) => {
              const info = exerciseById(db, e.exId);
              const set = (k, v) => upDay((d) => { d.exercises[i][k] = v; });
              const g = ss[i];
              const tempoBad = e.tempo && !TEMPO_RE.test(e.tempo);
              return (
                <li key={e.uid} className={`panel re-ex ${g ? "in-ss" : ""} ${g && g.pos < g.size ? "ss-joined" : ""}`} style={{ padding: 12, background: "var(--surface-2)" }}>
                  <div className="row" style={{ alignItems: "flex-start" }}>
                    <span className="display num" style={{ fontSize: 22, width: 22, color: "var(--muted)" }}>{i + 1}</span>
                    <div className="grow stack" style={{ gap: 10 }}>
                      <div className="row spread wrap gap-sm">
                        <div className="row gap-sm" style={{ minWidth: 0 }}>
                          {exerciseImage(info) && <button className="ex-thumb-btn" onClick={() => setView(info)} aria-label={`Ver ${info.name}`}><img className="ex-thumb" src={exerciseImage(info)} alt="" /></button>}
                          <div style={{ minWidth: 0 }}>
                            {g && <span className="ss-badge">Superserie {g.letter}{g.pos}</span>}
                            <div className="strong">{info.name}</div><div className="tiny muted">{info.muscle} · {info.equipment}</div></div>
                        </div>
                        <div className="row gap-xs">
                          <button className="btn btn-ghost btn-icon btn-sm" disabled={i === 0} onClick={() => upDay((d) => { [d.exercises[i - 1], d.exercises[i]] = [d.exercises[i], d.exercises[i - 1]]; })} aria-label={`Subir ${info.name}`}><Icon name="arrowUp" size={17} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" disabled={i === day.exercises.length - 1} onClick={() => upDay((d) => { [d.exercises[i + 1], d.exercises[i]] = [d.exercises[i], d.exercises[i + 1]]; })} aria-label={`Bajar ${info.name}`}><Icon name="arrowDown" size={17} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => upDay((d) => { d.exercises.splice(i, 1); })} aria-label={`Quitar ${info.name}`}><Icon name="trash" size={17} /></button>
                        </div>
                      </div>
                      <div className="row wrap gap-sm">
                        <label className="field" style={{ width: 84 }}><span className="tiny muted strong">Series</span>
                          <input className="input num" type="number" inputMode="numeric" min="1" max="10" value={e.sets} onChange={(ev) => set("sets", Math.max(1, Math.min(10, +ev.target.value || 1)))} /></label>
                        <label className="field" style={{ width: 96 }}><span className="tiny muted strong">Reps</span>
                          <input className="input num" value={e.reps} onChange={(ev) => set("reps", ev.target.value.slice(0, 7))} placeholder="8-10" /></label>
                        <label className="field" style={{ width: 110 }}><span className="tiny muted strong">{g && g.pos < g.size ? "Descanso (ronda)" : "Descanso"}</span>
                          <select className="select num" value={e.rest} onChange={(ev) => set("rest", +ev.target.value)}>{RESTS.map((r) => <option key={r} value={r}>{clock(r)}</option>)}</select></label>
                        <label className="field" style={{ width: 130 }}><span className="tiny muted strong">Técnica</span>
                          <select className="select" value={e.technique || "normal"} aria-label={`Técnica de ${info.name}`}
                            onChange={(ev) => upDay((d) => { const x = d.exercises[i]; x.technique = ev.target.value; if (x.technique === "dropset" && !x.drops) x.drops = { ...DROP_DEFAULT }; })}>
                            <option value="normal">Normal</option><option value="dropset">Drop set</option>
                          </select></label>
                        <label className="field" style={{ width: 128 }}><span className="tiny muted strong">Intensidad</span>
                          <select className="select" aria-label={`Intensidad de ${info.name}`} value={e.effort ? `${e.effort.type}:${e.effort.value}` : ""}
                            onChange={(ev) => upDay((d) => { const v = ev.target.value; if (!v) delete d.exercises[i].effort; else { const [type, value] = v.split(":"); d.exercises[i].effort = { type, value: +value }; } })}>
                            <option value="">—</option>
                            <optgroup label="Repeticiones en reserva">{RIR_VALUES.map((v) => <option key={`r${v}`} value={`rir:${v}`}>{effortLabel({ type: "rir", value: v })}</option>)}</optgroup>
                            <optgroup label="Esfuerzo percibido">{RPE_VALUES.map((v) => <option key={`p${v}`} value={`rpe:${v}`}>{effortLabel({ type: "rpe", value: v })}</option>)}</optgroup>
                          </select></label>
                        <label className="field" style={{ width: 104 }}><span className="tiny muted strong">Tempo</span>
                          <input className={`input num ${tempoBad ? "invalid" : ""}`} aria-label={`Tempo de ${info.name}`} value={e.tempo || ""} placeholder="3-1-1-0" title={tempoHelp(e.tempo) || "Bajada-pausa-subida-pausa en segundos"}
                            onChange={(ev) => set("tempo", ev.target.value.toUpperCase().replace(/[^0-9X-]/g, "").slice(0, 11))} /></label>
                        <label className="field grow" style={{ minWidth: 180 }}><span className="tiny muted strong">{self ? "Nota" : `Nota para ${first}`}</span>
                          <input className="input" value={e.notes} onChange={(ev) => set("notes", ev.target.value)} placeholder="Opcional" /></label>
                      </div>
                      {draft.plan && (
                        <div className="row wrap gap-sm" style={{ alignItems: "center" }}>
                          {e.weeks?.length
                            ? <span className="tech-badge"><Icon name="calendar" size={13} />Por semanas · semana {planWeek(draft.plan)}: {weekSummary(e, { ...draft.plan, maxes: (draft.plan.maxes || []).map((m) => ({ ...m, kg: +m.kg || 0 })) }, planWeek(draft.plan))}</span>
                            : <span className="tiny muted">Igual todas las semanas (en descarga, la mitad de series).</span>}
                          <button className="btn btn-quiet btn-sm" onClick={() => setWeeksFor(i)}><Icon name="calendar" size={15} />{e.weeks?.length ? "Editar semanas" : "Planificar por semanas"}</button>
                          {e.weeks?.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => upDay((d) => { d.exercises[i].weeks = []; delete d.exercises[i].max; })}>Quitar</button>}
                        </div>
                      )}
                      {tempoBad && <span className="tiny" style={{ color: "var(--red-ink)" }}>Tempo: 3 o 4 números separados por guiones, por ejemplo 3-1-1-0 (X = explosivo).</span>}
                      {isDrop(e) && (
                        <div className="drop-config">
                          <span className="drop-badge"><Icon name="trend" size={14} />Drop set</span>
                          <label className="field"><span className="tiny muted strong">Bajadas</span>
                            <select className="select num" value={e.drops.count} onChange={(ev) => upDay((d) => { d.exercises[i].drops.count = +ev.target.value; })}>
                              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
                          <label className="field"><span className="tiny muted strong">Bajar el peso</span>
                            <select className="select num" value={e.drops.pct} onChange={(ev) => upDay((d) => { d.exercises[i].drops.pct = +ev.target.value; })}>
                              {DROP_PCTS.map((p) => <option key={p} value={p}>−{p}%</option>)}</select></label>
                          <label className="field"><span className="tiny muted strong">Aplicar en</span>
                            <select className="select" value={e.drops.on} onChange={(ev) => upDay((d) => { d.exercises[i].drops.on = ev.target.value; })}>
                              <option value="last">La última serie</option><option value="all">Todas las series</option></select></label>
                          <span className="tiny muted grow" style={{ minWidth: 160 }}>{dropLabel(e.drops)}. Sin descanso entre bajadas.</span>
                        </div>
                      )}
                    </div>
                  </div>
                  {i < day.exercises.length - 1 && (
                    <button type="button" className={`ss-link ${e.linkNext ? "on" : ""}`} aria-pressed={!!e.linkNext}
                      onClick={() => upDay((d) => { d.exercises[i].linkNext = !d.exercises[i].linkNext; })}
                      title="Superserie: se hacen seguidos, sin descanso entre ellos">
                      <Icon name="link" size={14} />{e.linkNext ? "En superserie con el siguiente · separar" : "Unir en superserie con el siguiente"}
                    </button>
                  )}
                </li>
              );
            }); })()}
          </ol>
          <button className="btn btn-quiet" onClick={() => setPicker(true)} style={{ borderStyle: "dashed" }}><Icon name="plus" size={18} />Agregar ejercicio a {day.name || "este día"}</button>
        </div>
      </section>

      <RoutineBalance routine={draft} body={user.body} />

      <div className="panel panel-pad row wrap spread" style={{ position: "sticky", bottom: 12, zIndex: 5, boxShadow: "var(--shadow)", paddingBlock: 12 }}>
        <span className="small muted">{dirty ? "Tienes cambios sin guardar" : saved ? (isPlan ? `Se activa al terminar la prueba (${new Date(client.trial.end).toLocaleDateString("es-EC", { day: "numeric", month: "short" })})` : self ? "Guardada" : `${first} ve esta versión`) : "Aún no se ha guardado"} · {draft.days.length} {draft.days.length === 1 ? "día" : "días"}, {total} ejercicios</span>
        <div className="row gap-sm">
          {dirty && saved && <button className="btn btn-ghost" onClick={() => setAskDiscard(true)}>Descartar</button>}
          <button className="btn btn-primary" onClick={save} disabled={!dirty && !!saved}>{isPlan ? "Guardar plan completo" : "Guardar rutina"}</button>
        </div>
      </div>

      {weeksFor != null && day.exercises[weeksFor] && draft.plan && (
        <WeeksEditor exercise={day.exercises[weeksFor]} name={exerciseById(db, day.exercises[weeksFor].exId).name} plan={draft.plan} onClose={() => setWeeksFor(null)}
          onSave={({ max, weeks }) => upDay((d) => { const x = d.exercises[weeksFor]; x.weeks = weeks; if (max) x.max = max; else delete x.max; })} />
      )}
      {picker && <ExercisePicker dayName={day.name} onClose={() => setPicker(false)}
        onPick={(ex) => { upDay((d) => { d.exercises.push({ uid: newUid(), exId: ex.id, sets: ex.sets || 3, reps: String(ex.reps || "10"), rest: RESTS.includes(+ex.rest) ? +ex.rest : 90, notes: "" }); }); toast(`${ex.name} agregado`); }} />}
      {templates && <TemplatePicker onClose={() => setTemplates(false)} onPick={(t) => { setDraft({ ...cloneWithIds(t), name: draft.name || t.name }); setDayIdx(0); setTemplates(false); toast("Plantilla aplicada. Revisa y guarda"); }} />}
      {asTemplate && <TemplateNameModal initial={draft.name} onClose={() => setAsTemplate(false)} onSave={(name) => { run(saveTemplate(me.id, draft, name), "Plantilla guardada en tu biblioteca", "layers"); setAsTemplate(false); }} />}
      {view && <ExerciseDetail ex={view} onClose={() => setView(null)} />}
      {askDiscard && <Confirm title="Descartar cambios" confirmLabel="Descartar" onClose={() => setAskDiscard(false)} onConfirm={() => { setDraft(structuredClone(saved)); setDayIdx(0); }} text="Vuelves a la última versión guardada de la rutina." />}
      {askDelDay && <Confirm title={`Quitar ${day.name}`} confirmLabel="Quitar día" onClose={() => setAskDelDay(false)} onConfirm={() => { up((n) => { n.days.splice(dayIdx, 1); }); setDayIdx(0); }} text={`Se quitan sus ${day.exercises.length} ejercicios. El cambio se aplica cuando guardes la rutina.`} />}
    </div>
  );
}

export function ExercisePicker({ onClose, onPick, dayName }) {
  const db = useDB();
  const { me } = useApp();
  const list = db.exercises.filter((e) => e.coachId == null || e.coachId === me.id);
  const filters = useExerciseFilters(list, me.id);
  const [open, setOpen] = useState(null);
  const [added, setAdded] = useState({});
  const add = (e) => { onPick(e); setAdded((a) => ({ ...a, [e.id]: (a[e.id] || 0) + 1 })); };
  return (
    <Modal title={`Agregar a ${dayName || "este día"}`} onClose={onClose} wide footer={<button className="btn btn-primary" onClick={onClose}>Listo</button>}>
      <ExerciseFilters state={filters} idPrefix="pick" showMine />
      <span className="small muted">{filters.shown.length} ejercicios</span>
      <div className="ex-grid">
        {filters.page.map((e) => (
          <ExerciseTile key={e.id} ex={e} onOpen={setOpen}
            action={<button className={`btn btn-sm ${added[e.id] ? "btn-success" : "btn-primary"}`} onClick={() => add(e)} aria-label={`Agregar ${e.name}`}>
              <Icon name={added[e.id] ? "check" : "plus"} size={14} />{added[e.id] ? "Agregado" : "Agregar"}
            </button>} />
        ))}
      </div>
      <MoreExercises state={filters} />
      {open && <ExerciseDetail ex={open} onClose={() => setOpen(null)} footer={<button className="btn btn-primary" onClick={() => { add(open); setOpen(null); }}><Icon name="plus" size={16} />Agregar a {dayName || "este día"}</button>} />}
    </Modal>
  );
}

function TemplatePicker({ onClose, onPick }) {
  const db = useDB();
  const { me } = useApp();
  const list = db.templates.filter((t) => t.coachId === me.id);
  return (
    <Modal title="Elegir plantilla" onClose={onClose}>
      {list.length === 0 ? <p className="muted">Aún no tienes plantillas. Guarda una rutina como plantilla para reutilizarla.</p> : (
        <div className="panel list">
          {list.map((t) => (
            <button key={t.id} className="list-row" onClick={() => onPick(t)}>
              <Icon name="layers" />
              <div className="grow"><div className="strong">{t.name}</div><div className="small muted">{t.goal} · {t.days.length} {t.days.length === 1 ? "día" : "días"} · {t.frequency}×/semana · {t.days.reduce((n, d) => n + d.exercises.length, 0)} ejercicios</div></div>
              <Icon name="right" size={18} />
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

function TemplateNameModal({ initial, onClose, onSave }) {
  const [name, setName] = useState(initial);
  return (
    <Modal title="Guardar como plantilla" onClose={onClose} footer={<>
      <button className="btn btn-quiet" onClick={onClose}>Cancelar</button>
      <button className="btn btn-primary" disabled={!name.trim()} onClick={() => onSave(name.trim())}>Guardar plantilla</button>
    </>}>
      <Field label="Nombre de la plantilla" id="tpl-name"><input id="tpl-name" className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <p className="small muted">La plantilla queda en tu biblioteca para usarla con otros clientes.</p>
    </Modal>
  );
}
