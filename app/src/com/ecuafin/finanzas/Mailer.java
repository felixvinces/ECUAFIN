package com.ecuafin.finanzas;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Cola de correos en almacenamiento interno. Android la procesa cuando hay conexión, aunque la app esté cerrada. */
final class Mailer {
    private static final int JOB = 71;
    private static final String KEY = "ecuafin-smtp";
    private static final Object LOCK = new Object();
    private static boolean running;
    static volatile Runnable listener;

    private Mailer() {
    }

    /* ---------- configuración y contraseña cifrada ---------- */

    private static File config(Context c) {
        return new File(c.getFilesDir(), "smtp.json");
    }

    private static SecretKey key(boolean create) throws GeneralSecurityException, IOException {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        SecretKey k = (SecretKey) ks.getKey(KEY, null);
        if (k != null || !create) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    static boolean hasPass(Context c) {
        synchronized (LOCK) {
            try {
                return !read(config(c)).optString("secret").isEmpty();
            } catch (IOException | JSONException e) {
                return false;
            }
        }
    }

    static boolean save(Context c, String json) {
        synchronized (LOCK) {
            try {
                JSONObject o = new JSONObject(json), old = read(config(c));
                String pass = o.optString("pass");
                o.remove("pass");
                if (!pass.isEmpty()) {
                    Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
                    x.init(Cipher.ENCRYPT_MODE, key(true));
                    o.put("iv", b64(x.getIV())).put("secret", b64(x.doFinal(pass.getBytes(StandardCharsets.UTF_8))));
                } else if (o.optString("host").equalsIgnoreCase(old.optString("host")) && o.optString("user").equals(old.optString("user"))) {
                    // Solo se conserva para el mismo servidor y usuario: una copia ajena no puede desviar la contraseña.
                    o.put("iv", old.optString("iv")).put("secret", old.optString("secret"));
                }
                write(config(c), o);
                return true;
            } catch (IOException | JSONException | GeneralSecurityException | RuntimeException e) {
                return false;
            }
        }
    }

    /* ---------- cola ---------- */

    private static File box(Context c) {
        return new File(c.getFilesDir(), "outbox");
    }

    private static File item(Context c, String id) {
        if (!id.matches("[\\w-]{1,40}")) throw new IllegalArgumentException("id");
        return new File(box(c), id + ".json");
    }

    static boolean queue(Context c, String id, String json) {
        synchronized (LOCK) {
            try {
                if (!box(c).isDirectory() && !box(c).mkdirs()) return false;
                JSONObject o = new JSONObject(json);
                o.put("st", "queued").put("msg", "").put("at", System.currentTimeMillis());
                write(item(c, id), o);
                if (!running) schedule(c);
                return true;
            } catch (IOException | JSONException | RuntimeException e) {
                return false;
            }
        }
    }

    static void remove(Context c, String id) {
        synchronized (LOCK) {
            new AtomicFile(item(c, id)).delete();
        }
    }

    static void wipe(Context c) {
        synchronized (LOCK) {
            File[] l = box(c).listFiles();
            if (l != null) for (File f : l) f.delete();
            new AtomicFile(config(c)).delete();
        }
    }

    static String states(Context c) {
        JSONObject out = new JSONObject();
        synchronized (LOCK) {
            File[] l = box(c).listFiles((d, n) -> n.endsWith(".json"));
            if (l != null) for (File f : l) {
                try {
                    JSONObject o = read(f), s = new JSONObject();
                    if (!o.has("st")) continue;
                    s.put("rev", o.optString("rev")).put("st", o.optString("st")).put("msg", o.optString("msg")).put("at", o.optLong("at"));
                    out.put(f.getName().replace(".json", ""), s);
                } catch (IOException | JSONException e) {
                    // la app marcará esa factura como no enviada
                }
            }
        }
        return out.toString();
    }

    private static void schedule(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        js.schedule(new JobInfo.Builder(JOB, new ComponentName(c, SendJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setBackoffCriteria(30_000, JobInfo.BACKOFF_POLICY_EXPONENTIAL).setPersisted(true).build());
    }

    /** Al abrir la app: si quedó algo en cola sin tarea programada, la vuelve a programar. */
    static void resume(Context c) {
        synchronized (LOCK) {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            File[] l = box(c).listFiles((d, n) -> n.endsWith(".json"));
            if (running || js.getPendingJob(JOB) != null || l == null) return;
            for (File f : l) {
                try {
                    String st = read(f).optString("st");
                    if ("queued".equals(st) || "sending".equals(st)) {
                        schedule(c);
                        return;
                    }
                } catch (IOException | JSONException e) {
                    // archivo ilegible: se ignora
                }
            }
        }
    }

    interface Stop {
        boolean now();
    }

    /** Envía todo lo pendiente. Devuelve true si hay que volver a intentarlo más tarde. */
    static boolean run(Context c, Stop stop) {
        synchronized (LOCK) {
            if (running) return true;
            running = true;
        }
        boolean again = false;
        java.util.Set<String> tried = new java.util.HashSet<>();
        try {
            while (true) {
                File next = null;
                JSONObject o = null;
                synchronized (LOCK) {
                    if (stop.now()) {
                        running = false;
                        return true;
                    }
                    File[] l = box(c).listFiles((d, n) -> n.endsWith(".json"));
                    if (l != null) for (File f : l) {
                        try {
                            JSONObject j = read(f);
                            String st = j.optString("st");
                            if ("sending".equals(st)) finish(f, j, "unsure", "La app se cerró durante el envío. Pregunta al cliente antes de reenviar.");
                            else if ("queued".equals(st) && tried.add(f.getName() + j.optString("rev"))) {
                                next = f;
                                o = j;
                                break;
                            }
                        } catch (IOException | JSONException e) {
                            // archivo ilegible: se ignora
                        }
                    }
                    if (next == null) {
                        running = false;
                        return again;
                    }
                    try {
                        o.put("st", "sending");
                        write(next, o);
                    } catch (IOException | JSONException e) {
                        again = true;
                        continue;
                    }
                }
                String st = "sent", msg = "";
                try {
                    deliver(c, o);
                } catch (Smtp.Failure e) {
                    msg = e.getMessage();
                    st = e.kind == Smtp.Kind.RETRY ? "queued" : e.kind == Smtp.Kind.UNSURE ? "unsure" : "error";
                    if (e.kind == Smtp.Kind.RETRY) again = true;
                } catch (RuntimeException e) {
                    st = "error";
                    msg = "No se pudo preparar el correo.";
                }
                synchronized (LOCK) {
                    try {
                        // Si mientras tanto se editó o canceló la factura, no se pisa el estado nuevo.
                        if (next.exists() && read(next).optString("rev").equals(o.optString("rev"))) finish(next, o, st, msg);
                    } catch (IOException | JSONException e) {
                        again = true;
                    }
                }
                Runnable r = listener;
                if (r != null) r.run();
            }
        } finally {
            synchronized (LOCK) {
                running = false;
            }
        }
    }

    private static void finish(File f, JSONObject o, String st, String msg) throws IOException, JSONException {
        o.put("st", st).put("msg", msg).put("at", System.currentTimeMillis());
        if (!"queued".equals(st)) for (String k : new String[]{"pdf", "html", "text", "logo"}) o.remove(k);
        write(f, o);
    }

    static void test(Context c, String to) throws Smtp.Failure {
        JSONObject o = new JSONObject();
        try {
            o.put("rev", "prueba" + System.currentTimeMillis()).put("to", to).put("subject", "Prueba de correo de ECUAFIN").put("text", "El correo de ECUAFIN funciona. Ya puedes enviar tus facturas.")
                    .put("html", "<!DOCTYPE html><html lang=\"es\"><body style=\"margin:0;padding:24px;background:#e9eff4;font-family:Segoe UI,Roboto,Arial,sans-serif\"><div style=\"max-width:520px;margin:auto;background:#ffffff;border-radius:18px;padding:26px;color:#0e2036\"><img src=\"cid:logo\" height=\"52\" alt=\"ECUAFIN\"><h1 style=\"font-size:22px\">El correo funciona</h1><p>Ya puedes enviar tus facturas desde ECUAFIN.</p></div></body></html>");
        } catch (JSONException e) {
            throw new Smtp.Failure(Smtp.Kind.FAIL, "No se pudo preparar la prueba.");
        }
        deliver(c, o);
    }

    private static void deliver(Context c, JSONObject o) throws Smtp.Failure {
        JSONObject cfg;
        String pass;
        synchronized (LOCK) {
            try {
                cfg = read(config(c));
                SecretKey k = key(false);
                if (k == null || cfg.optString("secret").isEmpty()) throw new GeneralSecurityException("sin clave");
                Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
                x.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, Base64.getDecoder().decode(cfg.optString("iv"))));
                pass = new String(x.doFinal(Base64.getDecoder().decode(cfg.optString("secret"))), StandardCharsets.UTF_8);
            } catch (IOException | JSONException | GeneralSecurityException | RuntimeException e) {
                throw new Smtp.Failure(Smtp.Kind.FAIL, "Vuelve a escribir la contraseña en Correo de envío.");
            }
        }
        Smtp.Mail m = new Smtp.Mail();
        m.fromName = cfg.optString("from");
        m.from = cfg.optString("sender").isEmpty() ? cfg.optString("user") : cfg.optString("sender");
        m.bcc = o.has("pdf") ? cfg.optString("copy") : "";
        m.to = o.optString("to");
        m.reply = o.optString("reply");
        m.subject = o.optString("subject");
        m.html = o.optString("html");
        m.text = o.optString("text");
        m.id = o.optString("rev");
        if (o.has("pdf")) {
            m.pdf = Base64.getDecoder().decode(o.optString("pdf"));
            m.pdfName = o.optString("pdfName");
        }
        if (o.optString("logo").isEmpty()) {
            try (InputStream in = c.getAssets().open("logo.png")) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                int n;
                while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
                m.logo = b.toByteArray();
            } catch (IOException e) {
                m.logo = null;
            }
        } else {
            m.logo = Base64.getDecoder().decode(o.optString("logo"));
            m.logoType = "image/jpeg";
        }
        Smtp.send(cfg.optString("host"), cfg.optInt("port", 465), "tls".equals(cfg.optString("sec")), cfg.optString("user"), pass, m);
    }

    /* ---------- utilidades ---------- */

    private static String b64(byte[] b) {
        return Base64.getEncoder().encodeToString(b);
    }

    private static JSONObject read(File f) throws IOException, JSONException {
        if (!f.exists() && !new File(f.getPath() + ".bak").exists()) return new JSONObject();
        return new JSONObject(new String(new AtomicFile(f).readFully(), StandardCharsets.UTF_8));
    }

    private static void write(File f, JSONObject o) throws IOException {
        AtomicFile a = new AtomicFile(f);
        FileOutputStream s = a.startWrite();
        try {
            s.write(o.toString().getBytes(StandardCharsets.UTF_8));
            a.finishWrite(s);
        } catch (IOException e) {
            a.failWrite(s);
            throw e;
        }
    }
}
