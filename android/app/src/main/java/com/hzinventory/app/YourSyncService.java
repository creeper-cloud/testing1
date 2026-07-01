package com.hzinventory.app;

import android.app.Service;
import android.content.Intent;
import android.os.IBinder;

public class YourSyncService extends Service {
    @Override
    public IBinder onBind(Intent intent) {
        // We don't provide binding, so return null
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // The background sync logic via WorkManager or background thread goes here
        
        // If we get killed, after returning from here, restart
        return START_STICKY;
    }
}
