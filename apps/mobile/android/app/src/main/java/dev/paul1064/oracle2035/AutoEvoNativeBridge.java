package dev.paul1064.oracle2035;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.webkit.JavascriptInterface;

public class AutoEvoNativeBridge {
    private final Context context;

    public AutoEvoNativeBridge(Context context) {
        this.context = context.getApplicationContext();
    }

    @JavascriptInterface
    public void startBackgroundEvo(String statusText) {
        Intent intent = new Intent(context, AutoEvolutionService.class);
        intent.putExtra(AutoEvolutionService.EXTRA_STATUS, statusText);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    @JavascriptInterface
    public void updateProgress(String statusText) {
        if (!AutoEvolutionService.isRunning) return;
        Intent intent = new Intent(context, AutoEvolutionService.class);
        intent.putExtra(AutoEvolutionService.EXTRA_STATUS, statusText);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    @JavascriptInterface
    public void stopBackgroundEvo() {
        Intent intent = new Intent(context, AutoEvolutionService.class);
        context.stopService(intent);
    }

    @JavascriptInterface
    public boolean isRunning() {
        return AutoEvolutionService.isRunning;
    }
}
