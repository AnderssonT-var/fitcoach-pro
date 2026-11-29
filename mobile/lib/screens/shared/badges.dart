// Insignias: rango actual en grande, la escalera de los 12 rangos y los logros (ganados y por ganar).
import 'package:flutter/material.dart';

import '../../core/badges.dart';
import '../../core/json.dart';
import '../../core/store.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';

/// Color de cada rango (igual que la web).
Color tierColor(BuildContext context, String tier) => switch (tier) {
      'bronce' => const Color(0xFFD9984A),
      'plata' => const Color(0xFFB8C4CC),
      'oro' => const Color(0xFFF5C451),
      'platino' => const Color(0xFF7FE7D9),
      'diamante' => const Color(0xFF8FB8FF),
      _ => context.tok.accent,
    };

const _icons = {
  'play': Icons.play_arrow_rounded, 'dumbbell': Icons.fitness_center_rounded, 'trophy': Icons.emoji_events_rounded,
  'chart': Icons.insights_rounded, 'calendar': Icons.calendar_month_rounded, 'flame': Icons.local_fire_department_rounded,
  'check': Icons.check_rounded, 'note': Icons.assignment_turned_in_rounded, 'scale': Icons.scale_rounded,
};

/// Medalla con forma de escudo.
class Medal extends StatelessWidget {
  final Color color;
  final double size;
  final IconData icon;
  final bool glow;
  const Medal({super.key, required this.color, this.size = 40, this.icon = Icons.shield_outlined, this.glow = false});
  @override
  Widget build(BuildContext context) {
    final t = context.tok;
    return Container(
      width: size, height: size * 1.1,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.vertical(top: Radius.circular(size * .3), bottom: Radius.circular(size * .5)),
        gradient: RadialGradient(center: const Alignment(-.4, -.7), radius: 1.1, colors: [Color.lerp(t.surface, color, .55)!, Color.lerp(t.surface, color, .14)!]),
        border: Border.all(color: color.withValues(alpha: .7), width: 1.5),
        boxShadow: glow ? [BoxShadow(color: color.withValues(alpha: .38), blurRadius: 30, offset: const Offset(0, 8)), BoxShadow(color: color.withValues(alpha: .12), spreadRadius: 6)] : null,
      ),
      alignment: Alignment.center,
      child: Icon(icon, color: color, size: size * .48),
    );
  }
}

class BadgesCard extends StatefulWidget {
  final int clientId;
  final bool mine;
  const BadgesCard(this.clientId, {super.key, this.mine = true});
  @override
  State<BadgesCard> createState() => _BadgesCardState();
}

class _BadgesCardState extends State<BadgesCard> {
  final ladder = ScrollController();
  bool scrolled = false;

  @override
  void dispose() {
    ladder.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tok;
    final c = store.clientById(widget.clientId);
    if (c == null) return const SizedBox.shrink();
    final b = badgesOf(c, store.workoutsAll, store.weekStreak(widget.clientId, c.m('routine')?.i('frequency') ?? 0));
    final r = b.rank;
    final rc = tierColor(context, r.tier);
    final now = b.ranks.indexWhere((x) => x.current);
    if (!scrolled) {
      scrolled = true;
      // La escalera muestra el rango actual sin tener que deslizar
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (ladder.hasClients) ladder.jumpTo((now * 70.0 - 120).clamp(0, ladder.position.maxScrollExtent));
      });
    }
    return Panel(
      padding: EdgeInsets.zero,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Container(
          padding: const EdgeInsets.fromLTRB(18, 18, 18, 14),
          decoration: BoxDecoration(gradient: RadialGradient(center: Alignment.topLeft, radius: 1.4, colors: [t.accent.withValues(alpha: .12), Colors.transparent])),
          child: Row(children: [
            Medal(color: rc, size: 66, glow: true),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('INSIGNIAS', style: context.tt.labelSmall?.copyWith(letterSpacing: 1.6, fontWeight: FontWeight.w800, color: t.muted)),
                Text(r.name, style: context.tt.headlineMedium?.copyWith(color: rc)),
                const Gap(8),
                Bar(r.pct),
                const Gap(6),
                Text(r.next == null ? '${r.xp} XP · rango máximo' : '${r.xp - r.from} / ${r.to - r.from} XP para ${r.next}', style: context.tt.bodySmall),
              ]),
            ),
            Container(
              padding: const EdgeInsets.only(left: 14),
              margin: const EdgeInsets.only(left: 12),
              decoration: BoxDecoration(border: Border(left: BorderSide(color: t.line))),
              child: Column(children: [
                Text('${b.earned}', style: context.tt.displaySmall?.copyWith(color: t.accent, height: 1)),
                const Gap(4),
                Text('de ${b.logros.length}\nlogros', textAlign: TextAlign.center, style: context.tt.labelSmall),
              ]),
            ),
          ]),
        ),
        SizedBox(
          height: 78,
          child: ListView.separated(
            controller: ladder,
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: b.ranks.length,
            separatorBuilder: (_, __) => const SizedBox(width: 6),
            itemBuilder: (context, i) {
              final x = b.ranks[i];
              final col = x.done ? tierColor(context, x.tier) : t.muted;
              return Opacity(
                opacity: x.done ? 1 : .4,
                child: SizedBox(
                  width: 64,
                  child: Column(children: [
                    Container(
                      padding: const EdgeInsets.all(2),
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: x.current ? t.accent : Colors.transparent, width: 2)),
                      child: Medal(color: col, size: 34, icon: x.done ? Icons.shield_outlined : Icons.lock_outline_rounded),
                    ),
                    const Gap(5),
                    Text(x.name, style: context.tt.labelSmall?.copyWith(fontSize: 10.5, fontWeight: FontWeight.w700), maxLines: 1),
                  ]),
                ),
              );
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 6, 14, 4),
          child: LayoutBuilder(builder: (context, box) {
            final w = (box.maxWidth - 8) / 2;
            return Wrap(spacing: 8, runSpacing: 8, children: [for (final l in b.logros) SizedBox(width: w, child: _LogroTile(l))]);
          }),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 8, 18, 16),
          child: Text(widget.mine ? 'Ganas XP con cada entrenamiento (100), récord (50), check-in (50) y hábito cumplido (10).' : 'Gana XP con cada entrenamiento, récord, check-in y hábito cumplido.',
              style: context.tt.bodySmall),
        ),
      ]),
    );
  }
}

class _LogroTile extends StatelessWidget {
  final Logro l;
  const _LogroTile(this.l);
  @override
  Widget build(BuildContext context) {
    final t = context.tok;
    return Container(
      constraints: const BoxConstraints(minHeight: 132),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: l.done ? Color.lerp(t.surface2, t.accent, .1) : t.surface2,
        border: Border.all(color: l.done ? t.accent.withValues(alpha: .4) : t.line),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 40, height: 40,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: l.done ? t.accent : t.surface3,
            boxShadow: l.done ? [BoxShadow(color: t.accent.withValues(alpha: .45), blurRadius: 16)] : null,
          ),
          child: Icon(l.done ? (_icons[l.icon] ?? Icons.star_rounded) : Icons.lock_outline_rounded, size: 20, color: l.done ? t.onAccent : t.muted),
        ),
        const Gap(8),
        Text(l.name, style: context.tt.titleSmall?.copyWith(color: l.done ? t.ink : t.muted)),
        const Gap(2),
        Text(l.desc, style: context.tt.bodySmall, maxLines: 3),
        if (!l.done && l.goal > 1) ...[
          const Gap(8),
          Row(children: [
            Expanded(child: Bar(l.cur / l.goal, height: 5)),
            const SizedBox(width: 6),
            Text('${l.cur}/${l.goal}', style: context.tt.labelSmall?.copyWith(fontWeight: FontWeight.w700)),
          ]),
        ],
      ]),
    );
  }
}
