package com.example.mobile

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Android 8 and up: one channel per kind of message, so the customer can silence one and keep the other
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getSystemService(NotificationManager::class.java).createNotificationChannels(
                listOf(
                    NotificationChannel("orders", "Order updates", NotificationManager.IMPORTANCE_HIGH),
                    NotificationChannel("offers", "Offers and news", NotificationManager.IMPORTANCE_DEFAULT),
                    // the one message a customer asked for: "tell me when it's back"
                    NotificationChannel("requests", "Things you asked for", NotificationManager.IMPORTANCE_HIGH),
                ),
            )
        }
    }
}
