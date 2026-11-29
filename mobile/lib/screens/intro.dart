// Intro al abrir la app: la mancuerna se dibuja en neón, aparece VYTRAFIT letra por letra y todo
// se abre hacia la app. Mientras tanto la app ya carga por debajo. Se salta con un toque.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

const _neon = Color(0xFF34F58F);
const _bg = Color(0xFF050607);

class IntroGate extends StatefulWidget {
  final Widget child;
  const IntroGate({super.key, required this.child});
  @override
  State<IntroGate> createState() => _IntroGateState();
}

class _IntroGateState extends State<IntroGate> with SingleTickerProviderStateMixin {
  static bool _shown = false; // una vez por arranque de la app
  late final AnimationController c = AnimationController(vsync: this, duration: const Duration(milliseconds: 2600));
  bool done = _shown;

  @override
  void initState() {
    super.initState();
    if (done) return;
    _shown = true;
    c.addStatusListener((s) {
      if (s == AnimationStatus.completed && mounted) setState(() => done = true);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      // Con «reducir movimiento» la intro se acorta a un fundido breve
      if (MediaQuery.of(context).disableAnimations) c.duration = const Duration(milliseconds: 700);
      c.forward();
      Future.delayed(const Duration(milliseconds: 380), () => HapticFeedback.lightImpact());
    });
  }

  @override
  void dispose() {
    c.dispose();
    super.dispose();
  }

  void skip() {
    if (c.value < .78) c.animateTo(1, duration: const Duration(milliseconds: 360), curve: Curves.easeOut);
  }

  @override
  Widget build(BuildContext context) {
    if (done) return widget.child;
    return Stack(children: [
      widget.child,
      Positioned.fill(
        child: GestureDetector(
          onTap: skip,
          behavior: HitTestBehavior.opaque,
          child: Material(type: MaterialType.transparency, child: AnimatedBuilder(animation: c, builder: (context, _) => _IntroFrame(t: c.value))),
        ),
      ),
    ]);
  }
}

double _seg(double t, double a, double b) => ((t - a) / (b - a)).clamp(0.0, 1.0);

class _IntroFrame extends StatelessWidget {
  final double t;
  const _IntroFrame({required this.t});

  @override
  Widget build(BuildContext context) {
    final draw = Curves.easeInOutCubic.transform(_seg(t, .04, .36)); // la mancuerna se dibuja
    final glow = Curves.easeOut.transform(_seg(t, .3, .5)) * (1 - .35 * _seg(t, .5, .8));
    final out = Curves.easeInCubic.transform(_seg(t, .8, 1)); // salida: se abre hacia la app
    const word = 'VYTRAFIT';
    return Opacity(
      opacity: 1 - out,
      child: Container(
        color: _bg,
        alignment: Alignment.center,
        child: Transform.scale(
          scale: 1 + out * .18,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            SizedBox(
              width: 132, height: 132,
              child: CustomPaint(painter: _DumbbellPainter(draw: draw, glow: glow)),
            ),
            const SizedBox(height: 22),
            Row(mainAxisSize: MainAxisSize.min, children: [
              for (var i = 0; i < word.length; i++)
                Builder(builder: (_) {
                  final k = Curves.easeOutCubic.transform(_seg(t, .3 + i * .035, .52 + i * .035));
                  return Opacity(
                    opacity: k,
                    child: Transform.translate(
                      offset: Offset(0, (1 - k) * 18),
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: 1.5 + (1 - k) * 6),
                        child: Text(word[i],
                            style: TextStyle(fontFamily: 'Sora', fontWeight: FontWeight.w800, fontSize: 34, letterSpacing: 2, color: i < 4 ? Colors.white : _neon, height: 1)),
                      ),
                    ),
                  );
                }),
            ]),
            const SizedBox(height: 14),
            Opacity(
              opacity: Curves.easeOut.transform(_seg(t, .55, .72)),
              child: const Text('ENTRENA · MIDE · PROGRESA',
                  style: TextStyle(fontFamily: 'Sora', fontWeight: FontWeight.w600, fontSize: 11.5, letterSpacing: 3.2, color: Color(0xFF8A9397))),
            ),
          ]),
        ),
      ),
    );
  }
}

/// La mancuerna del logo (mismo trazo que el ícono): barra, discos y topes, con brillo neón.
class _DumbbellPainter extends CustomPainter {
  final double draw, glow;
  _DumbbellPainter({required this.draw, required this.glow});

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width / 24;
    // Trazos del ícono (en una cuadrícula de 24): discos, topes y la barra al centro
    final segs = <(Offset, Offset)>[
      (const Offset(6.5, 12), const Offset(17.5, 12)),
      (const Offset(6.5, 6.5), const Offset(6.5, 17.5)),
      (const Offset(17.5, 6.5), const Offset(17.5, 17.5)),
      (const Offset(3.5, 9), const Offset(3.5, 15)),
      (const Offset(20.5, 9), const Offset(20.5, 15)),
    ];
    final ring = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..color = _neon.withValues(alpha: .18 * glow);
    canvas.drawCircle(size.center(Offset.zero), size.width * (.44 + .04 * glow), ring);
    for (final (i, (a, b)) in segs.indexed) {
      final k = _seg(draw, i * .12, .52 + i * .12);
      if (k <= 0) continue;
      // cada trazo crece desde su centro
      final mid = Offset.lerp(a, b, .5)!;
      final p1 = Offset.lerp(mid, a, k)! * s, p2 = Offset.lerp(mid, b, k)! * s;
      if (glow > 0) {
        canvas.drawLine(p1, p2, Paint()
          ..strokeWidth = 2.6 * s
          ..strokeCap = StrokeCap.round
          ..color = _neon.withValues(alpha: .55 * glow)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, 3.2 * s));
      }
      canvas.drawLine(p1, p2, Paint()
        ..strokeWidth = 2.6 * s
        ..strokeCap = StrokeCap.round
        ..color = Color.lerp(Colors.white, _neon, math.min(1, glow * 1.4))!);
    }
  }

  @override
  bool shouldRepaint(_DumbbellPainter o) => o.draw != draw || o.glow != glow;
}
