package com.atdev.vytrafit

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.service.notification.NotificationListenerService
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream

/**
 * Habilita «acceso a notificaciones» para VYTRAFIT. No lee ni guarda notificaciones:
 * Android solo deja ver qué música suena en otras apps a quien tiene este permiso.
 */
class MusicListener : NotificationListenerService()

/**
 * «Tu música»: lo que suena en cualquier app (Spotify, YouTube Music, Apple Music…) y sus controles.
 * Canal vytrafit/music (métodos) y vytrafit/music/events (cambios de canción y de reproducción).
 */
class MusicBridge(private val ctx: Context, messenger: BinaryMessenger) {
    private val main = Handler(Looper.getMainLooper())
    private val msm = ctx.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
    private val listener = ComponentName(ctx, MusicListener::class.java)
    private var sink: EventChannel.EventSink? = null
    private var controller: MediaController? = null
    private var lastArtKey: String? = null
    private var lastArt: ByteArray? = null

    private val callback = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) { pick(); emit() }
        override fun onMetadataChanged(metadata: MediaMetadata?) { emit() }
        override fun onSessionDestroyed() { pick(); emit() }
    }
    private val sessionsListener = MediaSessionManager.OnActiveSessionsChangedListener { pick(); emit() }

    init {
        MethodChannel(messenger, "vytrafit/music").setMethodCallHandler { call, result ->
            when (call.method) {
                "hasAccess" -> result.success(hasAccess())
                "openAccess" -> { openAccess(); result.success(true) }
                "state" -> { pick(); result.success(state()) }
                "command" -> result.success(command(call.argument<String>("action") ?: ""))
                "openApp" -> result.success(openApp(call.argument<String>("pkg")))
                else -> result.notImplemented()
            }
        }
        EventChannel(messenger, "vytrafit/music/events").setStreamHandler(object : EventChannel.StreamHandler {
            override fun onListen(args: Any?, events: EventChannel.EventSink) { sink = events; start(); emit() }
            override fun onCancel(args: Any?) { sink = null; stop() }
        })
    }

    fun hasAccess(): Boolean {
        val flat = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners") ?: return false
        return flat.split(":").any { ComponentName.unflattenFromString(it)?.packageName == ctx.packageName }
    }

    private fun openAccess() {
        val i = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try { ctx.startActivity(i) } catch (_: Exception) { }
    }

    /** Al volver a la app (por ejemplo, después de dar el permiso) se vuelve a escuchar. */
    fun refresh() { if (sink != null) { start(); emit() } }

    private fun start() {
        if (!hasAccess()) return
        try {
            msm.removeOnActiveSessionsChangedListener(sessionsListener)
            msm.addOnActiveSessionsChangedListener(sessionsListener, listener, main)
        } catch (_: Exception) { }
        pick()
    }

    private fun stop() {
        try { msm.removeOnActiveSessionsChangedListener(sessionsListener) } catch (_: Exception) { }
        controller?.unregisterCallback(callback)
        controller = null
    }

    /** La sesión que se controla: la que está sonando o, si ninguna, la más reciente. */
    private fun pick() {
        if (!hasAccess()) return
        val list = try { msm.getActiveSessions(listener) } catch (_: Exception) { emptyList() }
        val best = list.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING } ?: list.firstOrNull()
        if (best?.sessionToken != controller?.sessionToken) {
            controller?.unregisterCallback(callback)
            controller = best
            best?.registerCallback(callback, main)
        }
    }

    private fun label(pkg: String): String = try {
        val pm = ctx.packageManager
        pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (_: Exception) { pkg }

    private fun art(md: MediaMetadata?): ByteArray? {
        val bmp = md?.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: md?.getBitmap(MediaMetadata.METADATA_KEY_ART)
            ?: md?.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON) ?: return null
        val key = "${md?.getString(MediaMetadata.METADATA_KEY_TITLE)}|${bmp.width}x${bmp.height}|${bmp.generationId}"
        if (key == lastArtKey) return lastArt
        val side = 240
        val scaled = if (bmp.width > side || bmp.height > side) Bitmap.createScaledBitmap(bmp, side, side * bmp.height / maxOf(1, bmp.width), true) else bmp
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 85, out)
        lastArtKey = key; lastArt = out.toByteArray()
        return lastArt
    }

    private fun state(): Map<String, Any?> {
        val access = hasAccess()
        val c = controller
        if (!access || c == null) return mapOf("access" to access, "active" to false)
        val md = c.metadata
        val pb = c.playbackState
        val title = md?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: md?.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
        val artist = md?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: md?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
            ?: md?.getString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE)
        val actions = pb?.actions ?: 0L
        return mapOf(
            "access" to true,
            "active" to (title != null),
            "pkg" to c.packageName,
            "app" to label(c.packageName),
            "title" to title,
            "artist" to artist,
            "art" to art(md),
            "playing" to (pb?.state == PlaybackState.STATE_PLAYING || pb?.state == PlaybackState.STATE_BUFFERING),
            "position" to (pb?.position ?: 0L),
            "speed" to (pb?.playbackSpeed ?: 1f).toDouble(),
            "updated" to (pb?.lastPositionUpdateTime ?: 0L),
            "now" to android.os.SystemClock.elapsedRealtime(),
            "duration" to (md?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L),
            "canPrev" to (actions and PlaybackState.ACTION_SKIP_TO_PREVIOUS != 0L),
            "canNext" to (actions and PlaybackState.ACTION_SKIP_TO_NEXT != 0L),
        )
    }

    private fun emit() { main.post { sink?.success(state()) } }

    private fun command(action: String): Boolean {
        val t = controller?.transportControls ?: return false
        when (action) {
            "play" -> t.play()
            "pause" -> t.pause()
            "next" -> t.skipToNext()
            "prev" -> t.skipToPrevious()
            else -> return false
        }
        return true
    }

    /** Abre la app de música (o su página en Play Store si no está instalada). Sin paquete: la app de música del teléfono. */
    private fun openApp(pkg: String?): Boolean {
        val pm = ctx.packageManager
        val i = if (pkg.isNullOrEmpty()) Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MUSIC)
                else pm.getLaunchIntentForPackage(pkg)
        return try {
            if (i == null) throw ActivityNotFoundException()
            ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
        } catch (_: Exception) {
            if (pkg.isNullOrEmpty()) return false
            try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$pkg")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true }
            catch (_: Exception) {
                try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$pkg")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true }
                catch (_: Exception) { false }
            }
        }
    }
}
