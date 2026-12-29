import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Repozytorium jest publiczne, więc PIN pochodzi z local.properties (poza gitem).
val pin: String = Properties().apply {
    rootProject.file("local.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}.getProperty("blokada.pin")
    ?: throw GradleException("Dopisz do local.properties linię: blokada.pin=<4 cyfry>")
require(Regex("\\d{4}").matches(pin)) { "blokada.pin musi mieć dokładnie 4 cyfry" }

android {
    namespace = "pl.kran.blokada"
    compileSdk = 36
    defaultConfig {
        applicationId = "pl.kran.blokada"
        minSdk = 33
        targetSdk = 36
        versionCode = 2
        versionName = "1.1"
        buildConfigField("String", "PIN", "\"$pin\"")
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }

dependencies { testImplementation("junit:junit:4.13.2") }
