plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.tramontane.game"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.tramontane.game"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = rootProject.file("../dist/version.txt").readText().trim() // from tools/build.mjs
    }
    // A fixed test key, so each new APK installs over the previous one.
    // Use a private key of your own before publishing on a store.
    signingConfigs.getByName("debug") {
        storeFile = file("test.keystore")
        storePassword = "android"
        keyAlias = "test"
        keyPassword = "android"
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    sourceSets["main"].assets.srcDirs(layout.buildDirectory.dir("generated/gameAssets"))
}

// The game is built once into /dist (npm run build) and copied into the APK.
val copyGame by tasks.registering(Copy::class) {
    val dist = rootProject.projectDir.resolve("../dist")
    doFirst { check(dist.resolve("game.js").exists()) { "Run « npm ci && npm run build » first." } }
    from(dist) { exclude("**/*.m4a", "sw.js") } // iPhone tunes and offline page: not for the APK
    into(layout.buildDirectory.dir("generated/gameAssets/game"))
}
tasks.named("preBuild") { dependsOn(copyGame) }

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
}
