import { useState } from "react";
import Icon from "../../ui/Icon";
import { Modal, run } from "../../ui/kit";
import { useApp } from "../../context";
import { bestSet, exerciseById, saveRoutine, useDB, workoutsOf } from "../../store/db";
import { kg } from "../../lib/format";
import { lineText, planWeek, roundKg, weekInfo, weekRange } from "../../lib/plan";

/** Series hechas agrupadas: "5×5 · 90 kg + 1×4 · 90 kg". */
export function doneText(sets) {
  const out = [];
  for (const x of sets.filter((s) => s.done && s.kind !== "w")) {
    const w = +x.weight || 0, r = +x.reps || 0, last = out.at(-1);
    if (last && last.w === w && last.r === r) last.n++; else out.push({ w, r, n: 1 });
  }
  return out.map((g) => `${g.n}×${g.r}${g.w ? ` · ${kg(g.w)} kg` : ""}`).join(" + ");
}

/** Máximo estimado de una serie (fórmula de Epley). */
const e1rm = (w, r) => (r <= 1 ? w : w * (1 + r / 30));

/**
 * Plan completo de una rutina planificada por semanas: los máximos, los bloques
 * y, para cada básico, lo planificado de cada semana al lado de lo que se hizo.
 */
export default function PlanView({ clientId, onClose }) {
  const db = useDB();
  const { me } = useApp();
  const c = db.clients.find((x) => x.userId === clientId);
  const base = c?.routineBase;
  const [maxes, setMaxes] = useState(() => structuredClone(base?.plan?.maxes || []));
  if (!base?.plan) return null;
  const plan = base.plan;
  const now = planWeek(plan);
  const canEdit = c.selfCoached || me.role === "coach";
  const changed = JSON.stringify(maxes) !== JSON.stringify(plan.maxes || []);
  const workouts = workoutsOf(db, clientId);
  const weeks = Array.from({ length: +plan.weeks }, (_, i) => i + 1);
  const planned = base.days.flatMap((d) => d.exercises.filter((e) => e.weeks?.length).map((e) => ({ d, e })));

  function done(day, exId, w) {
    const r = weekRange(plan, w);
    if (!r) return "";
    const hits = workouts.filter((x) => x.dayId === day.id && Date.parse(x.finishedAt) >= r.from && Date.parse(x.finishedAt) < r.to);
    return hits.map((x) => doneText(x.exercises.find((y) => y.exId === exId)?.sets || [])).filter(Boolean).join(" / ");
  }
  function saveMaxes() {
    run(saveRoutine(clientId, { ...base, plan: { ...plan, maxes: maxes.map((m) => ({ ...m, kg: +m.kg || 0 })) } }), "Máximos actualizados. Los kilos del plan se recalcularon");
  }

  return (
    <Modal title="Plan por semanas" onClose={onClose} wide footer={<button className="btn btn-primary" onClick={onClose}>Listo</button>}>
      <div className="stack">
        <p className="small muted" style={{ margin: 0 }}>
          {plan.weeks} semanas desde el {new Date(`${plan.start}T12:00:00`).toLocaleDateString("es", { day: "numeric", month: "long" })}
          {(plan.blocks || []).length > 0 && <> · {plan.blocks.map((b) => `${b.name} (sem. ${b.from === b.to ? b.from : `${b.from}–${b.to}`})`).join(" · ")}</>}
          {(plan.deloads || []).length > 0 && <> · descarga en las semanas {plan.deloads.join(", ")}</>}
        </p>
        {plan.note && <div className="note-box small"><Icon name="note" size={16} /><span>{plan.note}</span></div>}

        {maxes.length > 0 && (
          <section className="panel panel-pad stack" style={{ gap: 10 }}>
            <div className="section-title">Máximos</div>
            <p className="tiny muted" style={{ margin: 0 }}>Los kilos de cada semana salen de estos números. Si cambias uno, todo el plan se recalcula.</p>
            {maxes.map((m, i) => {
              const best = m.exId ? bestSet(db, clientId, m.exId) : null;
              const est = best?.weight > 0 ? roundKg(e1rm(+best.weight, +best.reps || 1), plan.round) : null;
              return (
                <div key={m.key} className="row wrap gap-sm" style={{ alignItems: "center" }}>
                  <span className="grow strong">{m.name}</span>
                  {canEdit
                    ? <input className="input num" style={{ width: 96 }} inputMode="decimal" aria-label={`Máximo de ${m.name}`} value={m.kg}
                        onChange={(e) => /^\d{0,4}([.,]\d{0,2})?$/.test(e.target.value) && setMaxes((x) => x.map((y, k) => (k === i ? { ...y, kg: e.target.value.replace(",", ".") } : y)))} />
                    : <span className="display num" style={{ fontSize: 20 }}>{kg(m.kg)} kg</span>}
                  {canEdit && <span className="small muted">kg</span>}
                  {est && <span className="tiny muted" style={{ flexBasis: "100%" }}>Tu mejor serie registrada: {kg(best.weight)} kg × {best.reps} (máximo estimado {kg(est)} kg)
                    {canEdit && +m.kg !== est && <> · <button className="link-btn tiny" onClick={() => setMaxes((x) => x.map((y, k) => (k === i ? { ...y, kg: est } : y)))}>Usar {kg(est)} kg</button></>}</span>}
                </div>
              );
            })}
            {canEdit && changed && <button className="btn btn-primary btn-sm" style={{ alignSelf: "flex-start" }} onClick={saveMaxes}><Icon name="check" size={16} />Guardar máximos</button>}
          </section>
        )}

        {planned.map(({ d, e }) => {
          const info = exerciseById(db, e.exId);
          return (
            <section key={e.uid} className="panel stack" style={{ gap: 0, overflow: "hidden" }}>
              <div className="panel-pad" style={{ paddingBottom: 8 }}>
                <div className="section-title">{info?.name}</div>
                <div className="tiny muted">{d.name}{e.notes ? ` · ${e.notes}` : ""}</div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="plan-table">
                  <thead><tr><th>Sem.</th><th>Plan</th><th>Hecho</th></tr></thead>
                  <tbody>
                    {weeks.map((w) => {
                      const wi = weekInfo(plan, w);
                      const entry = e.weeks.find((x) => +x.w === w);
                      const did = done(d, e.exId, w);
                      return (
                        <tr key={w} className={w === now ? "plan-now" : ""}>
                          <td className="num" style={{ whiteSpace: "nowrap" }}>
                            <strong>{w}</strong>{wi.deload && <span className="tiny muted"> · descarga</span>}{wi.test && <span className="tiny muted"> · prueba</span>}
                          </td>
                          <td className="num small">
                            {!entry || entry.skip ? <span className="muted">No se hace</span> : entry.lines.map((l, k) => (
                              <div key={k}>{l.label && <span className="muted">{l.label}: </span>}{lineText(l, { ...plan, maxes }, e.max)}</div>))}
                            {entry?.effort && <div className="tiny muted">{entry.effort.type.toUpperCase()} {String(entry.effort.value).replace(".", ",")}</div>}
                            {entry?.note && <div className="tiny muted">{entry.note}</div>}
                          </td>
                          <td className="num small">{did ? <span className="row gap-xs" style={{ alignItems: "flex-start" }}><Icon name="check" size={14} />{did}</span> : <span className="muted">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
        <p className="tiny muted" style={{ margin: 0 }}>Los accesorios siguen igual cada semana; en las semanas de descarga hacen la mitad de las series.</p>
      </div>
    </Modal>
  );
}
