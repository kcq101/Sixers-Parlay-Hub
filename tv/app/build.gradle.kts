plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Each GitHub build gets a higher version number, so installing a new build updates the old one.
val buildNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1

android {
    namespace = "com.kcq101.parlaytv"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.kcq101.parlaytv"
        minSdk = 26
        targetSdk = 34
        versionCode = buildNumber
        versionName = "0.1.$buildNumber"
    }

    // A fixed key that's only for sideloading onto your own TV. Using the same key every build
    // means a new build installs over the old one instead of asking you to uninstall first.
    signingConfigs {
        create("sideload") {
            storeFile = file("../keystore/parlaytv-sideload.jks")
            storePassword = "android"
            keyAlias = "parlaytv"
            keyPassword = "android"
        }
    }
    buildTypes {
        getByName("debug") { signingConfig = signingConfigs.getByName("sideload") }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
