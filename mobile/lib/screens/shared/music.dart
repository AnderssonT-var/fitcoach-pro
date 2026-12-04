// «Tu música»: tarjeta en el entrenamiento y mini reproductor abajo en la app.
import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/music.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';

/// Mantiene la conexión con la música mientras el widget está en pantalla y redibuja cada segundo al sonar.
mixin _MusicLive<T extends StatefulWidget> on State<T> {
  Timer? _tick;
  @override
  void initState() {
    super.initState();
    Music.I.retain();
    Music.I.addListener(_on);
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (Music.I.playing && mounted) setState(() {});
    });
  }

  void _on() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _tick?.cancel();
    Music.I.removeListener(_on);
    Music.I.release();
    super.dispose();
  }
}

class _Cover extends StatelessWidget {
  final double size;
  const _Cover({this.size = 60});
  @override
  Widget build(BuildContext context) {
    final t = context.tok, art = Music.I.art;
    return ClipRRect(
      borderRadius: BorderRadius.circular(size * .23),
      child: SizedBox(
        width: size, height: size,
        child: art != null
            ? Image.memory(art, fit: BoxFit.cover, gaplessPlayback: true)
            : DecoratedBox(
                decoration: BoxDecoration(gradient: LinearGradient(colors: [t.accent.withValues(alpha: .35), t.surface3], begin: Alignment.topLeft, end: Alignment.bottomRight)),
                child: Icon(Icons.music_note_rounded, color: t.accent, size: size * .45),
              ),
      ),
    );
  }
}

String _mmss(int ms) => clock((ms / 1000).floor());

/// Tarjeta del entrenamiento: reproductor, «pon tu música» o el pedido de permiso.
class MusicCard extends StatefulWidget {
  const MusicCard({super.key});
  @override
  State<MusicCard> createState() => _MusicCardState();
}

class _MusicCardState extends State<MusicCard> with _MusicLive {
  @override
  Widget build(BuildContext context) {
    final m = Music.I, t = context.tok;
    if (!Music.supported || (m.hidden && !m.access)) return const SizedBox.shrink();
    if (!m.access) return _permission(context);
    if (!m.active) return _empty(context);
    final pos = m.position;
    return Panel(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: () => m.openApp(m.pkg),
          child: Row(children: [
            const _Cover(),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Container(width: 6, height: 6, decoration: BoxDecoration(shape: BoxShape.circle, color: m.playing ? t.accent : t.muted)),
                  const SizedBox(width: 6),
                  Flexible(child: Text('TU MÚSICA · ${m.app.toUpperCase()}', maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: context.tt.labelSmall?.copyWith(letterSpacing: 1.3, fontWeight: FontWeight.w800, color: t.muted))),
                ]),
                const Gap(3),
                Text(m.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.tt.titleMedium),
                if (m.artist.isNotEmpty) Text(m.artist, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.tt.bodySmall),
              ]),
            ),
          ]),
        ),
        if (m.duration > 0) ...[
          const Gap(12),
          Bar(pos / m.duration, height: 4),
          const Gap(4),
          Row(children: [
            Text(_mmss(pos), style: context.tt.labelSmall),
            const Spacer(),
            Text(_mmss(m.duration), style: context.tt.labelSmall),
          ]),
        ],
        const Gap(4),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          IconButton(onPressed: m.canPrev ? () => m.command('prev') : null, iconSize: 30, icon: const Icon(Icons.skip_previous_rounded), tooltip: 'Anterior'),
          const SizedBox(width: 18),
          IconButton.filled(
            onPressed: () => m.command('toggle'),
            iconSize: 32,
            style: IconButton.styleFrom(minimumSize: const Size(58, 58)),
            icon: Icon(m.playing ? Icons.pause_rounded : Icons.play_arrow_rounded),
            tooltip: m.playing ? 'Pausar' : 'Reproducir',
          ),
          const SizedBox(width: 18),
          IconButton(onPressed: m.canNext ? () => m.command('next') : null, iconSize: 30, icon: const Icon(Icons.skip_next_rounded), tooltip: 'Siguiente'),
        ]),
      ]),
    );
  }

  Widget _apps(BuildContext context) => Wrap(alignment: WrapAlignment.center, spacing: 8, runSpacing: 8, children: [
        for (final a in musicApps) ActionChip(label: Text(a.label), onPressed: () => Music.I.openApp(a.pkg)),
      ]);

  Widget _empty(BuildContext context) {
    final t = context.tok;
    return Panel(
      child: Column(children: [
        Icon(Icons.library_music_rounded, color: t.accent, size: 32),
        const Gap(8),
        Text('Pon tu música', style: context.tt.titleMedium),
        const Gap(4),
        Text('Abre tu app, dale play y vuelve: aquí podrás pausar o pasar canciones sin salir del entrenamiento.', textAlign: TextAlign.center, style: context.tt.bodySmall),
        const Gap(12),
        _apps(context),
      ]),
    );
  }

  Widget _permission(BuildContext context) {
    final t = context.tok;
    return Panel(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Icon(Icons.library_music_rounded, color: t.accent, size: 32),
        const Gap(8),
        Text('Controla tu música desde aquí', textAlign: TextAlign.center, style: context.tt.titleMedium),
        const Gap(4),
        Text('Para ver qué suena (Spotify, YouTube Music, Apple Music…) y pausar o cambiar de canción, Android pide «acceso a notificaciones» una sola vez. Busca VYTRAFIT en la lista y actívalo.',
            textAlign: TextAlign.center, style: context.tt.bodySmall),
        const Gap(10),
        NoteBox.text('VYTRAFIT solo lee la canción que está sonando. No guarda ni envía tus notificaciones.', icon: Icons.lock_outline_rounded, tone: 'neutral'),
        const Gap(12),
        FilledButton(onPressed: Music.I.openAccess, child: const Text('Activar')),
        TextButton(onPressed: () => Music.I.setHidden(true), child: const Text('Ahora no')),
      ]),
    );
  }
}

/// Botón del encabezado del entrenamiento para volver a mostrar «Tu música» si se ocultó.
class MusicToggle extends StatefulWidget {
  const MusicToggle({super.key});
  @override
  State<MusicToggle> createState() => _MusicToggleState();
}

class _MusicToggleState extends State<MusicToggle> with _MusicLive {
  @override
  Widget build(BuildContext context) {
    final m = Music.I;
    if (!Music.supported || !m.hidden || m.access) return const SizedBox.shrink();
    return IconButton(onPressed: () => m.setHidden(false), icon: const Icon(Icons.music_note_rounded), tooltip: 'Tu música');
  }
}

/// Mini reproductor abajo en la app: solo aparece mientras suena algo (o está en pausa con canción).
class MiniPlayer extends StatefulWidget {
  const MiniPlayer({super.key});
  @override
  State<MiniPlayer> createState() => _MiniPlayerState();
}

class _MiniPlayerState extends State<MiniPlayer> with _MusicLive {
  @override
  Widget build(BuildContext context) {
    final m = Music.I, t = context.tok;
    final show = Music.supported && m.access && m.active;
    return AnimatedSize(
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOut,
      child: !show
          ? const SizedBox(width: double.infinity)
          : Container(
              margin: const EdgeInsets.fromLTRB(10, 0, 10, 8),
              decoration: BoxDecoration(color: t.surface, borderRadius: BorderRadius.circular(18), border: Border.all(color: t.line)),
              clipBehavior: Clip.antiAlias,
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                InkWell(
                  onTap: () => m.openApp(m.pkg),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(8, 7, 4, 7),
                    child: Row(children: [
                      const _Cover(size: 40),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(m.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.tt.titleSmall),
                          Text(m.artist.isNotEmpty ? '${m.artist} · ${m.app}' : m.app, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.tt.bodySmall),
                        ]),
                      ),
                      IconButton(onPressed: () => m.command('toggle'), icon: Icon(m.playing ? Icons.pause_rounded : Icons.play_arrow_rounded), tooltip: m.playing ? 'Pausar' : 'Reproducir'),
                      IconButton(onPressed: m.canNext ? () => m.command('next') : null, icon: const Icon(Icons.skip_next_rounded), tooltip: 'Siguiente'),
                    ]),
                  ),
                ),
                if (m.duration > 0)
                  LinearProgressIndicator(value: (m.position / m.duration).clamp(0, 1), minHeight: 2, color: t.accent, backgroundColor: Colors.transparent),
              ]),
            ),
    );
  }
}
