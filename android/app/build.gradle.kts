import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Signatur: Werte kommen aus Umgebungsvariablen (CI) oder android/keystore.properties (lokal, nicht im Repo).
val keyProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun signingValue(name: String): String? = System.getenv(name) ?: keyProps.getProperty(name)

android {
    namespace = "de.lorzen.kinderkino"
    compileSdk = 35

    defaultConfig {
        applicationId = "de.lorzen.kinderkino"
        minSdk = 22
        targetSdk = 35
        versionCode = (System.getenv("KK_VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("KK_VERSION_NAME") ?: "1.0"
        buildConfigField("String", "SERVER_URL", "\"${System.getenv("KK_SERVER_URL") ?: "https://bruno.lorzen.de"}\"")
    }

    signingConfigs {
        create("release") {
            val store = signingValue("KK_KEYSTORE_FILE")
            if (store != null) {
                storeFile = file(store)
                storePassword = signingValue("KK_KEYSTORE_PASSWORD")
                keyAlias = signingValue("KK_KEY_ALIAS") ?: "kinderkino"
                keyPassword = signingValue("KK_KEY_PASSWORD") ?: signingValue("KK_KEYSTORE_PASSWORD")
            }
        }
    }

    // eigen: mit Werbefilter, nur für die eigene Familie. freunde: ohne Werbefilter, zum Weitergeben.
    flavorDimensions += "fassung"
    productFlavors {
        create("eigen") { dimension = "fassung" }
        create("freunde") { dimension = "fassung" }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (signingValue("KK_KEYSTORE_FILE") != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    buildFeatures { buildConfig = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
