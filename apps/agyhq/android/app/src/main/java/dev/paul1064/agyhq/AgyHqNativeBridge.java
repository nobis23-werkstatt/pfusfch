package dev.paul1064.agyhq;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.speech.RecognizerIntent;
import android.webkit.JavascriptInterface;
import java.util.Locale;

public class AgyHqNativeBridge {
    public static final int REQ_VOICE_DICTATION = 4748;
    private final Activity activity;
    private final Context context;

    public AgyHqNativeBridge(Activity activity) {
        this.activity = activity;
        this.context = activity.getApplicationContext();
    }

    @JavascriptInterface
    public void startTelemetry(String statusText) {
        Intent intent = new Intent(context, AgyHqTelemetryService.class);
        intent.putExtra(AgyHqTelemetryService.EXTRA_STATUS, statusText);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    @JavascriptInterface
    public void updateTelemetry(String statusText) {
        if (!AgyHqTelemetryService.isRunning) return;
        Intent intent = new Intent(context, AgyHqTelemetryService.class);
        intent.putExtra(AgyHqTelemetryService.EXTRA_STATUS, statusText);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    @JavascriptInterface
    public void stopTelemetry() {
        Intent intent = new Intent(context, AgyHqTelemetryService.class);
        context.stopService(intent);
    }

    @JavascriptInterface
    public boolean isRunning() {
        return AgyHqTelemetryService.isRunning;
    }

    @JavascriptInterface
    public boolean startVoiceInput() {
        try {
            Intent speechIntent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            speechIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            speechIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.GERMANY.toLanguageTag());
            speechIntent.putExtra(RecognizerIntent.EXTRA_PROMPT, "agyHQ Sprachbefehl (Google Pixel 10a)");
            if (speechIntent.resolveActivity(context.getPackageManager()) == null) {
                return false;
            }
            activity.runOnUiThread(() -> {
                try {
                    activity.startActivityForResult(speechIntent, REQ_VOICE_DICTATION);
                } catch (Exception ignored) {
                }
            });
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
