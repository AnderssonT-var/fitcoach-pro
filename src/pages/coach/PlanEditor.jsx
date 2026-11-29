import { useState } from "react";
import Icon from "../../ui/Icon";
import { Field, Modal, toast } from "../../ui/kit";
import { lineKg, planWeek, weekInfo } from "../../lib/plan";
import { RPE_VALUES, effortLabel } from "../../workout/techniques";

const nextMonday = () => {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
};
export const newPlan = () => ({
  start: nextMonday(), weeks: 12, tzOffset: -new Date().getTimezoneOffset(), round: 2.5,
  blocks: [{ name: "Volumen", from: 1, to: 4 }, { name: "Fuerza", from: 5, to: 8 }, { name: "Intensidad", from: 9, to: 12 }],
  deloads: [4, 8], test: 12, maxes: [], manualWeek: null,
});
const slug = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "").slice(0, 20) || "max";

/** Ajustes de la planificación por semanas: fechas, bloques, descargas y máximos. */
export function PlanSettings({ draft, up, self }) {
  const plan = draft.plan;
  if (!plan) {
    return (
      <section className="panel panel-pad row wrap spread gap-sm">
        <div style={{ maxWidth: 560 }}>
          <div className="section-title">Planificación por semanas</div>
          <p className="small muted" style={{ margin: "4px 0 0" }}>Para mesociclos de fuerza o hipertrofia: kilos, series y repeticiones distintos cada semana, bloques, descargas y cálculo por porcentaje del máximo. {self ? "La app te muestra" : "Tu asesorado ve"} cada semana lo que toca y el entrenamiento ya viene con los kilos.</p>
        </div>
        <button className="btn btn-quiet" onClick={() => up((n) => { n.plan = newPlan(); })}><Icon name="calendar" size={18} />Planificar por semanas</button>
      </section>
    );
  }
  const set = (fn) => up((n) => fn(n.plan));
  const weeks = Array.from({ length: +plan.weeks || 1 }, (_, i) => i + 1);
  const now = planWeek(plan);
  return (
    <section className="panel panel-pad stack">
      <div className="row spread wrap gap-sm">
        <div><div className="section-title">Planificación por semanas</div><div className="tiny muted">Ahora toca la semana {now} de {plan.weeks}</div></div>
        <button className="btn btn-ghost btn-sm" onClick={() => up((n) => { n.plan = null; for (const d of n.days) for (const e of d.exercises) { e.weeks = []; delete e.max; delete e.alt; } })}><Icon name="trash" size={16} />Quitar planificación</button>
      </div>
      <div className="form-grid">
        <Field label="Empieza (lunes de la semana 1)" id="pl-start"><input id="pl-start" type="date" className="input" value={plan.start} onChange={(e) => set((p) => { p.start = e.target.value; })} /></Field>
        <Field label="Semanas" id="pl-weeks"><input id="pl-weeks" type="number" min="1" max="52" className="input num" value={plan.weeks} onChange={(e) => set((p) => { p.weeks = Math.max(1, Math.min(52, +e.target.value || 1)); })} /></Field>
        <Field label="Redondear kilos a" id="pl-round"><select id="pl-round" className="select" value={plan.round} onChange={(e) => set((p) => { p.round = +e.target.value; })}>{[0.5, 1, 1.25, 2.5, 5].map((v) => <option key={v} value={v}>{String(v).replace(".", ",")} kg</option>)}</select></Field>
        <Field label="Semana actual" id="pl-manual"><select id="pl-manual" className="select" value={plan.manualWeek || ""} onChange={(e) => set((p) => { p.manualWeek = e.target.value ? +e.target.value : null; })}>
          <option value="">Automática por fecha</option>{weeks.map((w) => <option key={w} value={w}>Fijar en la semana {w}</option>)}</select></Field>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <span className="label">Bloques</span>
        {(plan.blocks || []).map((b, i) => (
          <div key={i} className="row wrap gap-sm" style={{ alignItems: "center" }}>
            <input className="input grow" style={{ minWidth: 140 }} aria-label="Nombre del bloque" value={b.name} onChange={(e) => set((p) => { p.blocks[i].name = e.target.value.slice(0, 40); })} placeholder="Volumen" />
            <span className="small muted">semanas</span>
            <input className="input num" style={{ width: 64 }} type="number" min="1" aria-label="Desde la semana" value={b.from} onChange={(e) => set((p) => { p.blocks[i].from = +e.target.value || 1; })} />
            <span className="small muted">a</span>
            <input className="input num" style={{ width: 64 }} type="number" min="1" aria-label="Hasta la semana" value={b.to} onChange={(e) => set((p) => { p.blocks[i].to = +e.target.value || 1; })} />
            <button className="btn btn-ghost btn-icon btn-sm" aria-label="Quitar bloque" onClick={() => set((p) => { p.blocks.splice(i, 1); })}><Icon name="x" size={16} /></button>
          </div>
        ))}
        <button className="btn btn-quiet btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => set((p) => { const last = p.blocks.at(-1); p.blocks.push({ name: "", from: (last?.to || 0) + 1, to: Math.min(+p.weeks, (last?.to || 0) + 4) }); })}><Icon name="plus" size={15} />Bloque</button>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <span className="label">Semanas de descarga y de prueba</span>
        <div className="chips" role="group" aria-label="Semanas de descarga">
          {weeks.map((w) => <button key={w} className="chip num" aria-pressed={(plan.deloads || []).includes(w)} style={{ minWidth: 40, justifyContent: "center" }}
            onClick={() => set((p) => { p.deloads = p.deloads.includes(w) ? p.deloads.filter((x) => x !== w) : [...p.deloads, w].sort((a, b) => a - b); })}>{w}</button>)}
        </div>
        <span className="tiny muted">En las semanas marcadas, los ejercicios sin planificación propia hacen la mitad de las series.</span>
        <label className="field" style={{ maxWidth: 260 }}><span className="tiny muted strong">Semana de prueba de máximo</span>
          <select className="select" value={plan.test || ""} onChange={(e) => set((p) => { p.test = e.target.value ? +e.target.value : null; })}>
            <option value="">Ninguna</option>{weeks.map((w) => <option key={w} value={w}>Semana {w}</option>)}</select></label>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <span className="label">Máximos (1RM)</span>
        <span className="tiny muted">Los kilos por porcentaje salen de aquí. Al actualizar un máximo, todo el plan se recalcula.</span>
        {(plan.maxes || []).map((m, i) => (
          <div key={i} className="row wrap gap-sm" style={{ alignItems: "center" }}>
            <input className="input grow" style={{ minWidth: 140 }} aria-label="Ejercicio del máximo" value={m.name} placeholder="Press banca"
              onChange={(e) => set((p) => { p.maxes[i].name = e.target.value.slice(0, 60); })} />
            <input className="input num" style={{ width: 90 }} inputMode="decimal" aria-label={`Kilos de ${m.name}`} value={m.kg}
              onChange={(e) => /^\d{0,4}([.,]\d{0,2})?$/.test(e.target.value) && set((p) => { p.maxes[i].kg = e.target.value.replace(",", "."); })} />
            <span className="small muted">kg</span>
            <button className="btn btn-ghost btn-icon btn-sm" aria-label="Quitar máximo" onClick={() => set((p) => { p.maxes.splice(i, 1); })}><Icon name="x" size={16} /></button>
          </div>
        ))}
        <button className="btn btn-quiet btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => set((p) => { p.maxes.push({ key: `m${Date.now().toString(36)}`, name: "", kg: "" }); })}><Icon name="plus" size={15} />Máximo</button>
      </div>
    </section>
  );
}

/** Resumen de una semana en el editor: "1×1 · 105 kg + 4×3 · 100 kg". */
export function weekSummary(e, plan, w) {
  const entry = (e.weeks || []).find((x) => +x.w === w);
  if (!entry) return "Sin datos";
  if (entry.skip) return "No se hace";
  return entry.lines.map((l) => { const k = lineKg(l, plan, e.max); return `${l.sets}×${l.reps}${k != null ? ` · ${String(k).replace(".", ",")} kg` : ""}`; }).join(" + ");
}

/** Cuadrícula semana a semana de un ejercicio. */
export function WeeksEditor({ exercise, name, plan, onSave, onClose }) {
  const total = +plan.weeks || 1;
  const [max, setMax] = useState(exercise.max || "");
  const [rows, setRows] = useState(() => Array.from({ length: total }, (_, i) => {
    const w = i + 1, found = (exercise.weeks || []).find((x) => +x.w === w);
    return found ? structuredClone({ ...found, lines: found.lines?.length ? found.lines : [{ sets: exercise.sets, reps: exercise.reps }] })
      : { w, lines: [{ sets: +exercise.sets || 3, reps: String(exercise.reps || "5") }] };
  }));
  const [mode, setMode] = useState(() => ((exercise.weeks || []).some((x) => x.lines?.some((l) => l.kg != null)) ? "kg" : "pct"));
  const p = { ...plan, maxes: (plan.maxes || []).map((m) => ({ ...m, kg: +m.kg || 0 })) };
  const upd = (wi, fn) => setRows((r) => r.map((x, k) => (k === wi ? (() => { const n = structuredClone(x); fn(n); return n; })() : x)));

  function save() {
    const usesPct = rows.some((r) => r.lines.some((l) => l.pct != null && l.pct !== ""));
    if (usesPct && !max) return toast("Elige de qué máximo salen los porcentajes", "alert");
    onSave({ max: max || undefined, weeks: rows.map((r) => ({
      w: r.w, lines: r.skip ? [] : r.lines.map((l) => ({ sets: Math.max(1, +l.sets || 1), reps: String(l.reps || ""), ...(mode === "pct" && l.pct !== "" && l.pct != null ? { pct: +l.pct } : {}), ...(mode === "kg" && l.kg !== "" && l.kg != null ? { kg: +l.kg } : {}), ...(l.label ? { label: l.label } : {}) })),
      ...(r.effort?.type ? { effort: r.effort } : {}), ...(r.note ? { note: r.note } : {}), ...(r.skip ? { skip: true } : {}),
    })) });
    onClose();
  }

  return (
    <Modal title={`${name} · semana a semana`} onClose={onClose} wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}>Guardar semanas</button></>}>
      <div className="stack">
        <div className="row wrap gap-sm" style={{ alignItems: "flex-end" }}>
          <label className="field" style={{ minWidth: 200 }}><span className="tiny muted strong">Calcular los kilos con</span>
            <select className="select" value={mode} onChange={(e) => setMode(e.target.value)}><option value="pct">Porcentaje del máximo</option><option value="kg">Kilos fijos</option></select></label>
          {mode === "pct" && <label className="field" style={{ minWidth: 200 }}><span className="tiny muted strong">Máximo</span>
            <select className="select" value={max} onChange={(e) => setMax(e.target.value)}><option value="">Elegir…</option>
              {(plan.maxes || []).map((m) => <option key={m.key} value={m.key}>{m.name || "Sin nombre"} · {m.kg} kg</option>)}</select></label>}
          {mode === "pct" && !(plan.maxes || []).length && <span className="tiny muted">Primero agrega un máximo en «Planificación por semanas».</span>}
        </div>
        {rows.map((r, wi) => {
          const info = weekInfo(plan, r.w);
          return (
            <div key={r.w} className="panel" style={{ padding: 10, background: "var(--surface-2)" }}>
              <div className="row spread wrap gap-sm" style={{ marginBottom: 6 }}>
                <strong>Semana {r.w}<span className="tiny muted">{info.block ? ` · ${info.block}` : ""}{info.deload ? " · descarga" : ""}{info.test ? " · prueba" : ""}</span></strong>
                <div className="row gap-xs wrap">
                  {wi > 0 && <button className="btn btn-ghost btn-sm" onClick={() => upd(wi, (n) => { const prev = rows[wi - 1]; n.lines = structuredClone(prev.lines); n.effort = prev.effort; n.skip = prev.skip; })}><Icon name="copy" size={14} />Copiar anterior</button>}
                  <label className="row gap-xs small"><input type="checkbox" checked={!!r.skip} onChange={(e) => upd(wi, (n) => { n.skip = e.target.checked; })} />No se hace</label>
                </div>
              </div>
              {!r.skip && <>
                <div className="week-grid tiny muted strong"><span>Series</span><span>Reps</span><span>{mode === "pct" ? "% máx." : "Kg"}</span><span>Kilos</span><span>Etiqueta</span><span /></div>
                {r.lines.map((l, li) => {
                  const k = lineKg(mode === "pct" ? { ...l, kg: undefined } : { ...l, pct: undefined }, p, max);
                  return (
                    <div key={li} className="week-grid" style={{ marginTop: 4 }}>
                      <input className="input num" type="number" min="1" aria-label="Series" value={l.sets} onChange={(e) => upd(wi, (n) => { n.lines[li].sets = e.target.value; })} />
                      <input className="input num" aria-label="Repeticiones" value={l.reps} onChange={(e) => upd(wi, (n) => { n.lines[li].reps = e.target.value.slice(0, 7); })} />
                      {mode === "pct"
                        ? <input className="input num" inputMode="decimal" aria-label="Porcentaje del máximo" value={l.pct ?? ""} onChange={(e) => /^\d{0,3}([.,]\d{0,1})?$/.test(e.target.value) && upd(wi, (n) => { n.lines[li].pct = e.target.value.replace(",", "."); })} />
                        : <input className="input num" inputMode="decimal" aria-label="Kilos" value={l.kg ?? ""} onChange={(e) => /^\d{0,4}([.,]\d{0,2})?$/.test(e.target.value) && upd(wi, (n) => { n.lines[li].kg = e.target.value.replace(",", "."); })} />}
                      <span className="small num">{k != null ? `${String(k).replace(".", ",")} kg` : "—"}</span>
                      <input className="input" aria-label="Etiqueta" value={l.label || ""} placeholder="Opcional" onChange={(e) => upd(wi, (n) => { n.lines[li].label = e.target.value.slice(0, 40); })} />
                      <button className="btn btn-ghost btn-icon btn-sm" aria-label="Quitar línea" disabled={r.lines.length === 1} onClick={() => upd(wi, (n) => { n.lines.splice(li, 1); })}><Icon name="x" size={15} /></button>
                    </div>
                  );
                })}
                <div className="row wrap gap-sm" style={{ marginTop: 6, alignItems: "center" }}>
                  <button className="btn btn-quiet btn-sm" onClick={() => upd(wi, (n) => { n.lines.push({ ...structuredClone(n.lines.at(-1)), label: "" }); })}><Icon name="plus" size={14} />Línea</button>
                  <select className="select" style={{ width: 120 }} aria-label="RPE de la semana" value={r.effort ? String(r.effort.value) : ""} onChange={(e) => upd(wi, (n) => { if (!e.target.value) delete n.effort; else n.effort = { type: "rpe", value: +e.target.value }; })}>
                    <option value="">RPE —</option>{RPE_VALUES.map((v) => <option key={v} value={v}>{effortLabel({ type: "rpe", value: v })}</option>)}</select>
                  <input className="input grow" style={{ minWidth: 160 }} aria-label="Nota de la semana" value={r.note || ""} placeholder="Nota de esta semana (opcional)" onChange={(e) => upd(wi, (n) => { n.note = e.target.value.slice(0, 200); })} />
                </div>
              </>}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
