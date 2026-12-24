package com.ecuafin.finanzas;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Tarea del sistema que se activa cuando el móvil recupera la conexión. */
public class SendJob extends JobService {
    private volatile boolean stopped;

    @Override
    public boolean onStartJob(JobParameters p) {
        stopped = false;
        new Thread(() -> {
            boolean again = Mailer.run(getApplicationContext(), () -> stopped);
            if (!stopped) jobFinished(p, again);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        stopped = true;
        return true;
    }
}
