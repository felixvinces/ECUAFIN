package com.ecuafin.finanzas;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.AtomicFile;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;

/** Avisos diarios del móvil. Se reprograman al reiniciar, actualizar la app o cambiar la hora. */
public class Notifier extends BroadcastReceiver {
    private static final String CHANNEL = "vencimientos", GROUP = "ecuafin";
    private static final int MAX = 6;
    private static final Object LOCK = new Object();

    @Override
    public void onReceive(Context context, Intent intent) {
        Context c = context.getApplicationContext();
        PendingResult r = goAsync();
        new Thread(() -> {
            try {
                check(c);
            } finally {
                r.finish();
            }
        }).start();
    }

    private static File file(Context c) {
        return new File(c.getFilesDir(), "avisos.json");
    }

    private static JSONObject read(Context c) throws IOException, JSONException {
        if (!file(c).exists()) return new JSONObject();
        return new JSONObject(new String(new AtomicFile(file(c)).readFully(), StandardCharsets.UTF_8));
    }

    private static void write(Context c, JSONObject o) throws IOException {
        AtomicFile a = new AtomicFile(file(c));
        FileOutputStream s = a.startWrite();
        try {
            s.write(o.toString().getBytes(StandardCharsets.UTF_8));
            a.finishWrite(s);
        } catch (IOException e) {
            a.failWrite(s);
            throw e;
        }
    }

    static NotificationManager manager(Context c) {
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Vencimientos y cobros", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Cuentas y facturas por vencer o vencidas");
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        m.createNotificationChannel(ch);
        return m;
    }

    /** Recibe de la app la lista de pendientes y las preferencias. */
    static void update(Context c, String json) {
        synchronized (LOCK) {
            try {
                JSONObject o = new JSONObject(json), old = read(c);
                // Si cambia la hora a una más tarde, hoy puede volver a avisar.
                if (o.optString("hour").equals(old.optString("hour"))) o.put("last", old.optString("last"));
                else if (!Reminders.time(o.optString("hour")).isAfter(LocalTime.now())) o.put("last", LocalDate.now().toString());
                if (!old.has("hour") && !o.has("last") && !Reminders.time(o.optString("hour")).isAfter(LocalTime.now())) o.put("last", LocalDate.now().toString());
                write(c, o);
                schedule(c, o);
                // Quita de la barra los avisos de lo que ya se cobró o pagó.
                JSONArray l = o.optJSONArray("list");
                java.util.Set<String> live = new java.util.HashSet<>();
                if (l != null && o.optBoolean("on")) for (int i = 0; i < l.length(); i++) live.add(l.getJSONObject(i).optString("id"));
                boolean any = false;
                for (android.service.notification.StatusBarNotification n : manager(c).getActiveNotifications()) {
                    if (n.getTag() == null || "resumen".equals(n.getTag()) || "prueba".equals(n.getTag())) continue;
                    if (live.contains(n.getTag())) any = true;
                    else manager(c).cancel(n.getTag(), 1);
                }
                if (!any) manager(c).cancel("resumen", 1);
            } catch (IOException | JSONException | RuntimeException e) {
                // sin avisos: los datos financieros no se ven afectados
            }
        }
    }

    static void wipe(Context c) {
        synchronized (LOCK) {
            new AtomicFile(file(c)).delete();
            manager(c).cancelAll();
            alarms(c).cancel(alarm(c));
        }
    }

    private static AlarmManager alarms(Context c) {
        return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    }

    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Notifier.class).setAction("com.ecuafin.AVISAR"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void schedule(Context c, JSONObject o) {
        if (!o.optBoolean("on")) alarms(c).cancel(alarm(c));
        else alarms(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, Reminders.next(ZonedDateTime.now(), Reminders.time(o.optString("hour"))), alarm(c));
    }

    /** Avisa una vez al día, a partir de la hora elegida, y programa el día siguiente. */
    static void check(Context c) {
        synchronized (LOCK) {
            try {
                JSONObject o = read(c);
                if (!o.optBoolean("on")) return;
                LocalDate today = LocalDate.now();
                if (!today.toString().equals(o.optString("last")) && !LocalTime.now().isBefore(Reminders.time(o.optString("hour")))) {
                    if (manager(c).areNotificationsEnabled()) post(c, o, today);
                    o.put("last", today.toString());
                    write(c, o);
                }
                schedule(c, o);
            } catch (IOException | JSONException | RuntimeException e) {
                // se intentará en la próxima apertura
            }
        }
    }

    private static void post(Context c, JSONObject o, LocalDate today) throws JSONException {
        JSONArray l = o.optJSONArray("list");
        if (l == null) return;
        NotificationManager m = manager(c);
        int shown = 0, total = 0;
        for (int i = 0; i < l.length(); i++) {
            JSONObject x = l.getJSONObject(i);
            String w = Reminders.when(today, LocalDate.parse(x.optString("due")), o.optInt("days", 3), o.optBoolean("late", true));
            if (w == null) continue;
            total++;
            if (shown == MAX) continue;
            shown++;
            m.notify(x.optString("id"), 1, build(c, x.optString("title"), w + (x.optString("amt").isEmpty() ? "" : ". " + x.optString("amt")), false));
        }
        if (total > 1) m.notify("resumen", 1, build(c, "Tienes " + total + " vencimientos", "Abre ECUAFIN para verlos todos", true));
    }

    private static Notification build(Context c, String title, String text, boolean summary) {
        PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Con el móvil bloqueado no se muestran nombres ni importes si el usuario oculta contenido sensible.
        Notification open2 = new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_notif).setColor(0xFF133153).setContentTitle("ECUAFIN").setContentText("Tienes un vencimiento").build();
        return new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_notif).setColor(0xFF133153).setContentTitle(title).setContentText(text).setStyle(summary ? new Notification.InboxStyle().setSummaryText(text) : new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(open2).setContentIntent(open).setAutoCancel(true).setGroup(GROUP).setGroupSummary(summary).setGroupAlertBehavior(Notification.GROUP_ALERT_CHILDREN).build();
    }

    static void test(Context c) {
        manager(c).notify("prueba", 1, build(c, "Las notificaciones funcionan", "Así te avisaremos de lo que esté por vencer.", false));
    }
}
