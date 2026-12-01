# Raqqa production R8 rules.
# Keep metadata used by annotations/serialization and preserve useful crash traces.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# MainActivity is the manifest entry point and the host for the Capacitor bridge.
-keep class com.raqqa.app.MainActivity {
    public <init>();
}

# Capacitor discovers plugins from capacitor.plugins.json at runtime. Keep the
# concrete plugin entry points and their annotated methods available to the
# bridge while allowing unrelated application code to remain shrinkable.
-keep @interface com.getcapacitor.annotation.CapacitorPlugin
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keep class com.getcapacitor.community.admob.AdMob { *; }
-keep class com.getcapacitor.community.fcm.FCMPlugin { *; }
-keep class com.getcapacitor.community.database.sqlite.CapacitorSQLitePlugin { *; }
-keep class com.capacitorjs.plugins.app.AppPlugin { *; }
-keep class com.capacitorjs.plugins.camera.CameraPlugin { *; }
-keep class com.capacitorjs.plugins.filesystem.FilesystemPlugin { *; }
-keep class com.capacitorjs.plugins.localnotifications.LocalNotificationsPlugin { *; }
-keep class com.capacitorjs.plugins.preferences.PreferencesPlugin { *; }
-keep class com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin { *; }
-keep class com.capacitorjs.plugins.share.SharePlugin { *; }
-keep class io.capawesome.capacitorjs.plugins.liveupdate.LiveUpdatePlugin { *; }
-keep class com.codetrixstudio.capacitor.GoogleAuth.GoogleAuth { *; }
-keep class com.tchvu3.capacitorvoicerecorder.VoiceRecorder { *; }

# Preserve mediation adapters and their reflective initialization paths.
-keep class com.google.ads.mediation.unity.** { *; }
-keep class com.unity3d.ads.** { *; }
-keep class com.google.android.gms.ads.** { *; }
