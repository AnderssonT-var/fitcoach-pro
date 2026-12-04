// «Tu música»: lo que suena en el celular (Spotify, YouTube Music, Apple Music u otra app) y sus
// controles. Lo da Android (lib nativa: MusicBridge.kt) con el permiso de «acceso a notificaciones».
import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

class MusicApp {
  final String label, pkg;
  const MusicApp(this.label, this.pkg);
}

const musicApps = [
  MusicApp('Spotify', 'com.spotify.music'),
  MusicApp('YouTube Music', 'com.google.android.apps.youtube.music'),
  MusicApp('Apple Music', 'com.apple.android.music'),
  MusicApp('Otra', ''),
];

class Music extends ChangeNotifier {
  Music._();
  static final I = Music._();
  static const _m = MethodChannel('vytrafit/music');
  static const _e = EventChannel('vytrafit/music/events');
  static const _kHide = 'vytrafit.music.hidden';

  /// Solo en Android (la web y otros sistemas no dejan ver la música de otras apps).
  static bool get supported => !kIsWeb && Platform.isAndroid;

  bool access = false, active = false, playing = false, canPrev = true, canNext = true;
  bool hidden = false; // el usuario tocó «Ahora no»
  String app = '', pkg = '', title = '', artist = '';
  Uint8List? art;
  int duration = 0;
  int _pos = 0, _at = 0; // posición (ms) y cuándo se midió (reloj del teléfono)
  double _speed = 1;
  StreamSubscription? _sub;
  int _listeners = 0;

  /// Posición actual en ms (avanza sola mientras suena).
  int get position {
    if (!playing) return _pos;
    final p = _pos + ((DateTime.now().millisecondsSinceEpoch - _at) * _speed).round();
    return duration > 0 ? p.clamp(0, duration) : p;
  }

  Future<void> _loadHidden() async {
    try {
      hidden = (await SharedPreferences.getInstance()).getBool(_kHide) ?? false;
    } catch (_) {}
  }

  /// Las pantallas que muestran la música llaman a esto al aparecer y [release] al irse.
  Future<void> retain() async {
    if (!supported) return;
    _listeners++;
    if (_sub != null) return;
    await _loadHidden();
    _sub = _e.receiveBroadcastStream().listen((v) {
      if (v is Map) _apply(v);
    }, onError: (_) {});
  }

  void release() {
    if (--_listeners > 0) return;
    _listeners = 0;
    _sub?.cancel();
    _sub = null;
  }

  void _apply(Map v) {
    access = v['access'] == true;
    active = v['active'] == true;
    pkg = (v['pkg'] ?? '') as String;
    app = (v['app'] ?? '') as String;
    title = (v['title'] ?? '') as String;
    artist = (v['artist'] ?? '') as String;
    final a = v['art'];
    art = a is Uint8List ? a : null;
    playing = v['playing'] == true;
    duration = (v['duration'] as num?)?.toInt() ?? 0;
    _speed = (v['speed'] as num?)?.toDouble() ?? 1;
    // La posición viene medida con el reloj de arranque del teléfono: se pasa a la hora actual
    final pos = (v['position'] as num?)?.toInt() ?? 0, upd = (v['updated'] as num?)?.toInt() ?? 0, now = (v['now'] as num?)?.toInt() ?? 0;
    _pos = playing && upd > 0 && now > 0 ? pos + ((now - upd) * _speed).round() : pos;
    _at = DateTime.now().millisecondsSinceEpoch;
    canPrev = v['canPrev'] != false;
    canNext = v['canNext'] != false;
    notifyListeners();
  }

  Future<void> refresh() async {
    if (!supported) return;
    try {
      final v = await _m.invokeMethod('state');
      if (v is Map) _apply(v);
    } catch (_) {}
  }

  Future<void> command(String action) async {
    HapticFeedback.selectionClick();
    if (action == 'toggle') action = playing ? 'pause' : 'play';
    // respuesta inmediata en pantalla; el estado real llega enseguida
    if (action == 'play' || action == 'pause') {
      _pos = position;
      _at = DateTime.now().millisecondsSinceEpoch;
      playing = action == 'play';
      notifyListeners();
    }
    try {
      await _m.invokeMethod('command', {'action': action});
    } catch (_) {}
  }

  Future<void> openAccess() async {
    try {
      await _m.invokeMethod('openAccess');
    } catch (_) {}
  }

  Future<void> openApp(String pkg) async {
    try {
      await _m.invokeMethod('openApp', {'pkg': pkg});
    } catch (_) {}
  }

  Future<void> setHidden(bool v) async {
    hidden = v;
    notifyListeners();
    try {
      await (await SharedPreferences.getInstance()).setBool(_kHide, v);
    } catch (_) {}
  }
}
