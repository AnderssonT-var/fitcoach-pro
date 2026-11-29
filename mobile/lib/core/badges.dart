// Insignias del asesorado (igual que src/lib/badges.js de la web): los 12 rangos por XP
// y los logros que se desbloquean entrenando. Todo sale de lo que ya registra.
import 'coaching.dart';
import 'json.dart';

class Logro {
  final String id, name, desc, icon;
  final int cur, goal;
  const Logro(this.id, this.name, this.desc, this.icon, this.cur, this.goal);
  bool get done => cur >= goal;
}

class RankStep {
  final String name, tier;
  final int xp;
  final bool done, current;
  const RankStep(this.name, this.tier, this.xp, this.done, this.current);
}

class Badges {
  final int xp, earned;
  final Rank rank;
  final List<RankStep> ranks;
  final List<Logro> logros;
  const Badges(this.xp, this.rank, this.ranks, this.logros, this.earned);
}

double _volume(J w) {
  var v = 0.0;
  for (final e in w.lm('exercises')) {
    for (final s in e.lm('sets')) {
      if (!s.b('done') || s.s('kind') == 'w') continue;
      v += s.n('weight') * s.n('reps');
      for (final d in s.lm('drops')) {
        if (d.b('done')) v += d.n('weight') * d.n('reps');
      }
    }
  }
  return v;
}

/// [weeks]: semanas seguidas cumpliendo su meta (store.weekStreak).
Badges badgesOf(J c, List<J> workouts, int weeks) {
  final mine = workouts.where((w) => w.i('clientId') == c.i('userId')).toList();
  final xp = xpOf(c, workouts);
  final rank = rankOf(xp);
  final m = {
    'workouts': mine.length,
    'prs': mine.fold<int>(0, (t, w) => t + w.l('prs').length),
    'weeks': weeks,
    'days': dayStreak(c, workouts),
    'habitDays': habitStreak(c),
    'checkins': c.lm('checkins').length,
    'tons': (mine.fold<double>(0, (t, w) => t + _volume(w)) / 1000).floor(),
  };
  const defs = [
    ('first', 'Primer paso', 'Completa tu primer entrenamiento', 'play', 'workouts', 1),
    ('w10', 'Constante', '10 entrenamientos', 'dumbbell', 'workouts', 10),
    ('w50', 'Imparable', '50 entrenamientos', 'dumbbell', 'workouts', 50),
    ('w100', 'Centurión', '100 entrenamientos', 'trophy', 'workouts', 100),
    ('pr1', 'Nuevo récord', 'Supera tu mejor marca en un ejercicio', 'chart', 'prs', 1),
    ('pr25', 'Rompe récords', '25 récords personales', 'trophy', 'prs', 25),
    ('week4', 'Un mes cumpliendo', '4 semanas seguidas cumpliendo tu meta', 'calendar', 'weeks', 4),
    ('week12', 'Disciplina', '12 semanas seguidas cumpliendo tu meta', 'calendar', 'weeks', 12),
    ('days7', 'Racha de fuego', '7 días seguidos entrenando o con hábitos', 'flame', 'days', 7),
    ('habits7', 'Hábitos de hierro', '7 días seguidos con todos tus hábitos', 'check', 'habitDays', 7),
    ('ci1', 'Primer check-in', 'Envía tu primer check-in semanal', 'note', 'checkins', 1),
    ('ci10', 'Siempre al día', '10 check-ins enviados', 'note', 'checkins', 10),
    ('t100', 'Club de las 100 t', 'Levanta 100 toneladas en total', 'scale', 'tons', 100),
  ];
  final logros = [for (final (id, n, d, ic, k, g) in defs) Logro(id, n, d, ic, (m[k]!).clamp(0, g), g)];
  var cur = 0;
  for (var i = 0; i < ranks.length; i++) {
    if (xp >= ranks[i].$2) cur = i;
  }
  final steps = [for (final (i, r) in ranks.indexed) RankStep(r.$1, r.$1.split(' ').first.toLowerCase(), r.$2, xp >= r.$2, i == cur)];
  return Badges(xp, rank, steps, logros, logros.where((l) => l.done).length);
}
