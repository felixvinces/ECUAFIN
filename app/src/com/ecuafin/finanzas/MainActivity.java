package com.ecuafin.finanzas;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Rect;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.AtomicFile;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

/** Ventana única: muestra la interfaz local, exige el bloqueo del móvil y guarda en almacenamiento interno. */
public class MainActivity extends Activity {
    private static final int REQ_KEY = 1, REQ_SAVE = 2, REQ_OPEN = 3, REQ_IMG = 4;
    private static final long PICKER_MS = 300_000, DAY_MS = 86_400_000L;
    private static final int MAX_IMPORT = 20 * 1024 * 1024;

    private WebView web;
    private volatile boolean unlocked;
    private boolean asking, picking;
    private long leftAt, lockAfter = 60_000;
    private final Runnable mailDone = () -> js("window.onOutbox&&onOutbox()");
    private String pendingExport;
    private CancellationSignal cancel;
    private final Object fileLock = new Object();

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Oculta los saldos en la vista de aplicaciones recientes.
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false);
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);

        lockAfter = lockMillis();
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#133153"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setBlockNetworkLoads(true); // la interfaz nunca usa internet; solo lo hace el envío de correo
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSaveFormData(false);
        s.setSupportZoom(false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // la app nunca navega fuera de su propia pantalla
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                unlocked = false;
                web = null;
                v.destroy();
                recreate();
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        Mailer.listener = mailDone;
        new Thread(() -> {
            Mailer.resume(getApplicationContext());
            Notifier.check(getApplicationContext());
        }).start();
    }

    @Override
    protected void onStop() {
        super.onStop();
        leftAt = SystemClock.elapsedRealtime();
    }

    @Override
    protected void onStart() {
        super.onStart();
        long limit = picking ? PICKER_MS : lockAfter;
        if (unlocked && leftAt > 0 && SystemClock.elapsedRealtime() - leftAt >= limit) lockNow();
        else if (unlocked) mailDone.run();
    }

    @Override
    protected void onDestroy() {
        if (Mailer.listener == mailDone) Mailer.listener = null;
        if (cancel != null) cancel.cancel();
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript("window.onBack?onBack():false", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    private void js(String code) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript(code, null);
        });
    }

    private void lockNow() {
        unlocked = false;
        js("onLock()");
    }

    /* ---------- desbloqueo ---------- */

    private KeyguardManager keyguard() {
        return (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
    }

    private void authResult(boolean ok, String msg) {
        asking = false;
        cancel = null;
        unlocked = ok;
        js("onAuth(" + ok + "," + JSONObject.quote(msg) + ")");
    }

    @SuppressWarnings("deprecation")
    private void authenticate() {
        if (asking || unlocked || isFinishing()) return;
        if (!keyguard().isDeviceSecure()) {
            authResult(true, ""); // el móvil no tiene bloqueo: la pantalla ya lo advierte
            return;
        }
        asking = true;
        if (Build.VERSION.SDK_INT < 28) {
            askCredential();
            return;
        }
        BiometricPrompt.Builder b = new BiometricPrompt.Builder(this).setTitle("Entrar a ECUAFIN").setSubtitle("Usa tu huella o la clave del móvil");
        if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
        else if (Build.VERSION.SDK_INT == 29) b.setDeviceCredentialAllowed(true);
        else b.setNegativeButton("Usar clave", getMainExecutor(), (d, w) -> askCredential());
        cancel = new CancellationSignal();
        try {
            b.build().authenticate(cancel, getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                    authResult(true, "");
                }

                @Override
                public void onAuthenticationError(int code, CharSequence text) {
                    boolean closed = code == BiometricPrompt.BIOMETRIC_ERROR_CANCELED || code == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED;
                    if (closed) authResult(false, "");
                    else if (Build.VERSION.SDK_INT < 30) askCredential(); // sin huella registrada o sensor bloqueado
                    else authResult(false, String.valueOf(text));
                }
            });
        } catch (RuntimeException e) {
            askCredential();
        }
    }

    @SuppressWarnings("deprecation")
    private void askCredential() {
        Intent i = keyguard().createConfirmDeviceCredentialIntent("Entrar a ECUAFIN", "Usa la clave de tu móvil");
        if (i == null) {
            authResult(false, "No se pudo abrir el bloqueo del móvil");
            return;
        }
        asking = true;
        try {
            startActivityForResult(i, REQ_KEY);
        } catch (RuntimeException e) {
            authResult(false, "No se pudo abrir el bloqueo del móvil");
        }
    }

    /* ---------- archivos ---------- */

    private File uiFile() {
        return new File(getFilesDir(), "ui.json");
    }

    private long lockMillis() {
        try {
            return new JSONObject(read(uiFile())).optLong("lock", 1) * 60_000;
        } catch (IOException | JSONException e) {
            return 60_000;
        }
    }

    /** Reduce la imagen elegida y la convierte a JPEG con fondo blanco para el logo. */
    private String logo(Uri uri) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                BitmapFactory.decodeStream(in, null, o);
            }
            if (o.outWidth < 1 || o.outHeight < 1) return "";
            o.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(o.outWidth, o.outHeight) / 480));
            o.inJustDecodeBounds = false;
            Bitmap b;
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                b = BitmapFactory.decodeStream(in, null, o);
            }
            if (b == null) return "";
            float k = Math.min(1f, 480f / Math.max(b.getWidth(), b.getHeight()));
            Bitmap w = Bitmap.createBitmap(Math.max(1, Math.round(b.getWidth() * k)), Math.max(1, Math.round(b.getHeight() * k)), Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(w);
            c.drawColor(Color.WHITE);
            c.drawBitmap(b, null, new Rect(0, 0, w.getWidth(), w.getHeight()), new android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            w.compress(Bitmap.CompressFormat.JPEG, 90, out);
            return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (IOException | RuntimeException | OutOfMemoryError e) {
            return "";
        }
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] names, int[] results) {
        super.onRequestPermissionsResult(req, names, results);
        js("onNotif()");
    }

    private Intent pdfIntent(String action, Uri uri, String text) {
        Intent i = new Intent(action).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("", uri));
        if (Intent.ACTION_VIEW.equals(action)) return i.setDataAndType(uri, "application/pdf");
        i.setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri);
        if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
        return i;
    }

    private void openPdf(Uri uri, String mode, String text) {
        try {
            if ("view".equals(mode)) {
                try {
                    startActivity(pdfIntent(Intent.ACTION_VIEW, uri, ""));
                    return;
                } catch (ActivityNotFoundException e) {
                    js("toastMsg('No tienes un lector de PDF. Elige dónde abrirlo o guardarlo.')");
                }
            } else if ("wa".equals(mode)) {
                for (String p : new String[]{"com.whatsapp", "com.whatsapp.w4b"}) {
                    try {
                        startActivity(pdfIntent(Intent.ACTION_SEND, uri, text).setPackage(p));
                        return;
                    } catch (ActivityNotFoundException e) {
                        // prueba con WhatsApp Business
                    }
                }
                js("toastMsg('WhatsApp no está instalado. Elige otra app.')");
            }
            startActivity(Intent.createChooser(pdfIntent(Intent.ACTION_SEND, uri, text), "Compartir factura"));
        } catch (RuntimeException e) {
            js("toastMsg('No se pudo abrir el PDF')");
        }
    }

    private File data() {
        return new File(getFilesDir(), "ecuafin.json");
    }

    private File previous() {
        return new File(getFilesDir(), "ecuafin-anterior.json");
    }

    private String read(File f) throws IOException {
        synchronized (fileLock) {
            try {
                return new String(new AtomicFile(f).readFully(), StandardCharsets.UTF_8);
            } catch (FileNotFoundException e) {
                return "";
            }
        }
    }

    /** Escritura atómica: si el móvil se apaga a mitad, queda la versión anterior completa. */
    private void write(File f, byte[] bytes) throws IOException {
        AtomicFile a = new AtomicFile(f);
        FileOutputStream o = a.startWrite();
        try {
            o.write(bytes);
            a.finishWrite(o);
        } catch (IOException e) {
            a.failWrite(o);
            throw e;
        }
    }

    @Override
    protected void onActivityResult(int req, int result, Intent intent) {
        super.onActivityResult(req, result, intent);
        if (req == REQ_KEY) {
            authResult(result == RESULT_OK, "");
            return;
        }
        picking = false;
        final Uri uri = result == RESULT_OK && intent != null ? intent.getData() : null;
        final String out = pendingExport;
        pendingExport = null;
        if (uri == null) return;
        new Thread(() -> {
            if (req == REQ_IMG) {
                js("onImage(" + JSONObject.quote(logo(uri)) + ")");
                return;
            }
            if (req == REQ_SAVE) {
                boolean ok = false;
                if (out != null) {
                    try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) {
                        if (o != null) {
                            o.write(out.getBytes(StandardCharsets.UTF_8));
                            ok = true;
                        }
                    } catch (IOException | RuntimeException e) {
                        ok = false;
                    }
                }
                js("onExport(" + ok + ")");
            } else if (req == REQ_OPEN) {
                String text = "";
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    ByteArrayOutputStream b = new ByteArrayOutputStream();
                    byte[] buf = new byte[16384];
                    int n;
                    while (in != null && (n = in.read(buf)) > 0) {
                        b.write(buf, 0, n);
                        if (b.size() > MAX_IMPORT) throw new IOException("demasiado grande");
                    }
                    text = new String(b.toByteArray(), StandardCharsets.UTF_8);
                } catch (IOException | RuntimeException e) {
                    text = "";
                }
                js("onImport(" + JSONObject.quote(text) + ")");
            }
        }).start();
    }

    private void pick(Intent i, int req) {
        runOnUiThread(() -> {
            try {
                picking = true;
                startActivityForResult(i, req);
            } catch (RuntimeException e) {
                picking = false;
                pendingExport = null;
                js("onExport(false)");
            }
        });
    }

    /** Funciones que puede llamar la interfaz. Los datos solo salen con la app desbloqueada. */
    private final class Bridge {
        @JavascriptInterface
        public String lockInfo() {
            if (!keyguard().isDeviceSecure()) return "none";
            if (Build.VERSION.SDK_INT >= 30) {
                BiometricManager m = getSystemService(BiometricManager.class);
                return m != null && m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS ? "bio" : "pin";
            }
            return Build.VERSION.SDK_INT >= 28 && getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT) ? "bio" : "pin";
        }

        @JavascriptInterface
        public void auth() {
            runOnUiThread(MainActivity.this::authenticate);
        }

        @JavascriptInterface
        public void authPin() {
            runOnUiThread(() -> {
                if (asking || unlocked || isFinishing()) return;
                if (keyguard().isDeviceSecure()) askCredential();
                else authenticate();
            });
        }

        /** Textos de la entrada y tiempo de bloqueo: no contienen datos financieros. */
        @JavascriptInterface
        public String getUi() {
            try {
                return read(uiFile());
            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface
        public void setUi(String json) {
            if (!unlocked) return;
            synchronized (fileLock) {
                try {
                    write(uiFile(), json.getBytes(StandardCharsets.UTF_8));
                } catch (IOException e) {
                    return;
                }
            }
            long ms = lockMillis();
            runOnUiThread(() -> lockAfter = ms);
        }

        @JavascriptInterface
        public boolean hasPass() {
            return unlocked && Mailer.hasPass(MainActivity.this);
        }

        @JavascriptInterface
        public boolean mailSave(String json) {
            return unlocked && Mailer.save(MainActivity.this, json);
        }

        @JavascriptInterface
        public void mailTest(String to) {
            if (!unlocked) return;
            new Thread(() -> {
                String msg = "Listo. Revisa la bandeja de " + to;
                boolean ok = true;
                try {
                    Mailer.test(getApplicationContext(), to);
                } catch (Smtp.Failure e) {
                    ok = false;
                    msg = e.getMessage();
                }
                js("onMailTest(" + ok + "," + JSONObject.quote(msg) + ")");
            }).start();
        }

        @JavascriptInterface
        public boolean queue(String id, String json) {
            return unlocked && Mailer.queue(getApplicationContext(), id, json);
        }

        @JavascriptInterface
        public void unqueue(String id) {
            if (unlocked) Mailer.remove(getApplicationContext(), id);
        }

        @JavascriptInterface
        public String outbox() {
            return unlocked ? Mailer.states(getApplicationContext()) : "{}";
        }

        @JavascriptInterface
        public void sendPdf(String name, String b64, String mode, String text) {
            if (!unlocked || !name.matches("[\\w-]{1,80}\\.pdf")) return;
            File dir = ShareProvider.dir(MainActivity.this), f = new File(dir, name);
            try {
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("sin carpeta");
                File[] old = dir.listFiles();
                if (old != null) for (File x : old) if (System.currentTimeMillis() - x.lastModified() > DAY_MS) x.delete();
                try (FileOutputStream o = new FileOutputStream(f)) {
                    o.write(Base64.getDecoder().decode(b64));
                }
            } catch (IOException | RuntimeException e) {
                js("toastMsg('No se pudo crear el PDF')");
                return;
            }
            runOnUiThread(() -> openPdf(ShareProvider.uri(name), mode, text));
        }

        @JavascriptInterface
        public void remind(String json) {
            if (unlocked) Notifier.update(getApplicationContext(), json);
        }

        @JavascriptInterface
        public boolean notifOn() {
            return Notifier.manager(getApplicationContext()).areNotificationsEnabled();
        }

        /** Pide el permiso; si el usuario ya lo negó, abre los ajustes de notificaciones. */
        @JavascriptInterface
        public void notifAsk(boolean settings) {
            runOnUiThread(() -> {
                String p = "android.permission.POST_NOTIFICATIONS";
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED && !settings) {
                    requestPermissions(new String[]{p}, 9);
                    return;
                }
                try {
                    startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                } catch (RuntimeException e) {
                    js("toastMsg('Activa las notificaciones de ECUAFIN en los ajustes del móvil')");
                }
            });
        }

        @JavascriptInterface
        public void notifTest() {
            if (unlocked) Notifier.test(getApplicationContext());
        }

        @JavascriptInterface
        public void pickImage() {
            if (unlocked) pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), REQ_IMG);
        }

        @JavascriptInterface
        public void lock() {
            runOnUiThread(MainActivity.this::lockNow);
        }

        @JavascriptInterface
        public String load() {
            if (!unlocked) return "!";
            try {
                return read(data());
            } catch (IOException e) {
                return "!";
            }
        }

        @JavascriptInterface
        public String loadBackup() {
            if (!unlocked) return "";
            try {
                return read(previous());
            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean save(String text) {
            if (!unlocked || text == null) return false;
            synchronized (fileLock) {
                try {
                    if (text.isEmpty()) {
                        new AtomicFile(data()).delete();
                        new AtomicFile(previous()).delete();
                        new AtomicFile(uiFile()).delete();
                        Mailer.wipe(MainActivity.this);
                        Notifier.wipe(getApplicationContext());
                        return !data().exists() && !previous().exists();
                    }
                    // Una vez al día conserva la versión anterior, solo si es legible.
                    if (data().exists() && System.currentTimeMillis() - previous().lastModified() > DAY_MS) {
                        String old = read(data());
                        if (old.startsWith("{") && old.endsWith("}")) write(previous(), old.getBytes(StandardCharsets.UTF_8));
                    }
                    write(data(), text.getBytes(StandardCharsets.UTF_8));
                    return true;
                } catch (IOException e) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public void exportFile(String name, String mime, String text) {
            if (!unlocked) return;
            pendingExport = text;
            pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), REQ_SAVE);
        }

        @JavascriptInterface
        public void importFile() {
            if (!unlocked) return;
            pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), REQ_OPEN);
        }

        @JavascriptInterface
        public void openSecurity() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS));
                } catch (RuntimeException e) {
                    js("onAuth(false,'Abre los ajustes de seguridad del móvil')");
                }
            });
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void setBars(String top, boolean darkTopIcons, String bottom, boolean darkBottomIcons) {
            runOnUiThread(() -> {
                getWindow().setStatusBarColor(Color.parseColor(top));
                getWindow().setNavigationBarColor(Color.parseColor(bottom));
                int f = 0;
                if (darkTopIcons) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (darkBottomIcons) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                getWindow().getDecorView().setSystemUiVisibility(f);
            });
        }
    }
}
