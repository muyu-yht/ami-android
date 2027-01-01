# 阿秘 Android release 混淆/裁剪规则
# WebView 原生桥与所有应用类全部保留，避免反射 / @JavascriptInterface 被 R8 裁掉
-keep class com.yht.ami.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*
-keepattributes Signature
