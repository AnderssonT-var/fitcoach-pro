/* Insignias: rango actual en grande, la escalera de los 12 rangos y los logros (ganados y por ganar). */
import { useEffect, useRef } from "react";
import Icon from "../../ui/Icon";
import { clientById, useDB, weekStreak } from "../../store/db";
import { badgesOf } from "../../lib/badges";

export default function BadgesPanel({ clientId, mine = true }) {
  const db = useDB();
  const c = clientById(db, clientId);
  const ladder = useRef(null);
  // En pantallas angostas, la escalera muestra el rango actual sin tener que deslizar
  useEffect(() => {
    const el = ladder.current, now = el?.querySelector(".now");
    if (el && now) el.scrollLeft = Math.max(0, now.offsetLeft - el.clientWidth / 2 + now.clientWidth / 2);
  });
  if (!c) return null;
  const b = badgesOf(c, db.workouts, weekStreak(db, clientId, c.routine?.frequency || 0));
  const r = b.rank;
  return (
    <section className="panel badges" aria-labelledby={`bd-${clientId}`}>
      <div className="badges-hero">
        <span className={`medal big ${r.tier}`} aria-hidden="true"><Icon name="shield" size={40} /></span>
        <div className="grow" style={{ minWidth: 0 }}>
          <span className="kicker" id={`bd-${clientId}`}>Insignias</span>
          <h2 className={`badges-rank ${r.tier}`}>{r.name}</h2>
          <div className="progress" role="progressbar" aria-valuenow={Math.round(r.pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={r.next ? `Progreso hacia ${r.next}` : "Rango máximo"}>
            <i style={{ width: `${Math.round(r.pct * 100)}%` }} />
          </div>
          <div className="tiny muted num" style={{ marginTop: 6 }}>{r.next ? `${r.xp - r.from} / ${r.to - r.from} XP para ${r.next}` : `${r.xp} XP · rango máximo`}</div>
        </div>
        <div className="badges-count"><strong className="num">{b.earned}</strong><span>de {b.logros.length} logros</span></div>
      </div>

      <div className="badges-ladder" role="list" aria-label="Rangos" ref={ladder}>
        {b.ranks.map((x) => (
          <div key={x.name} role="listitem" className={`ladder-step ${x.done ? "on" : ""} ${x.current ? "now" : ""}`} title={x.done ? `${x.name}: conseguido` : `${x.name}: desde ${x.xp} XP`}>
            <span className={`medal sm ${x.tier}`}><Icon name={x.done ? "shield" : "lock"} size={x.done ? 18 : 14} /></span>
            <span className="ladder-name">{x.name}</span>
          </div>
        ))}
      </div>

      <div className="badges-grid" role="list" aria-label="Logros">
        {b.logros.map((l) => (
          <div key={l.id} role="listitem" className={`logro ${l.done ? "on" : ""}`}>
            <span className="logro-medal"><Icon name={l.done ? l.icon : "lock"} size={20} /></span>
            <div style={{ minWidth: 0 }}>
              <strong>{l.name}</strong>
              <span className="tiny muted">{l.desc}</span>
              {!l.done && l.goal > 1 && (
                <div className="logro-bar" aria-label={`${l.cur} de ${l.goal}`}><i style={{ width: `${Math.round((l.cur / l.goal) * 100)}%` }} /><em className="num">{l.cur}/{l.goal}</em></div>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="tiny muted badges-help">{mine ? "Ganas XP con cada entrenamiento (100), récord (50), check-in (50) y hábito cumplido (10)." : "Gana XP con cada entrenamiento, récord, check-in y hábito cumplido."}</p>
    </section>
  );
}
