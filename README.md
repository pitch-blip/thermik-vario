# ChiemgauGlider

Gleitschirm-App mit zwei gleichwertigen Bereichen, erreichbar über das Startmenü:

- **Flugcheck**: Karte der Startplätze im Chiemgau und Umgebung (DE/AT), Windprognose auf Starthöhe und als Profil 1000–3000 m (Open-Meteo), Föhn-Indikator (Druckdifferenz Bozen–Innsbruck–München), Ampel je Startplatz und Hinweise zum Winterbetrieb.
- **Vario**: Variometer mit Handy-Barometer, Vario-Ton, Thermikassistent und IGC-Aufzeichnung (vorher eigenständig als „Thermik Vario“).

## Installieren
- **Android (APK):** Unter **Releases** die neueste `chiemgauglider.apk` herunterladen, öffnen und die Installation aus dieser Quelle erlauben. Nur die APK nutzt das eingebaute Barometer.
- **Web-App (Windows, Android, iPhone):** https://pitch-blip.github.io/thermik-vario/ öffnen (GitHub Pages muss aktiviert sein).
  - Chrome/Edge: „App installieren“.
  - iPhone/iPad: Safari → Teilen → „Zum Home-Bildschirm“ oder `www/ChiemgauGlider-iOS.mobileconfig` öffnen und unter Einstellungen → „Profil geladen“ installieren.

## Aufbau
- `www/index.html` – Startmenü ChiemgauGlider
- `www/flugcheck.html` – Flugcheck (Karte, Wetter, Startplätze)
- `www/vario.html` – Vario (Oberfläche und Logik)
- `www/manifest.webmanifest`, `www/sw.js`, `www/icon-*.png` – installierbare Web-App
- `android/app/src/main/java/de/thermikvario/app/BarometerPlugin.java` – liest den Drucksensor, speichert/teilt IGC
- `.github/workflows/android.yml` – baut bei jedem Push auf `main` die APK und legt ein Release an
- `index.html` (Wurzel) – leitet auf `www/` weiter

## Lokal bauen
```
npm ci
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Grenzen
- Kein Ersatz für ein zugelassenes Fluginstrument oder die Beurteilung am Startplatz. Die Flugcheck-Ampel ist eine Modellprognose.
- Startplätze mit „ungeprüft“ haben recherchierte, nicht amtlich bestätigte Daten – vor dem ersten Flug im DHV-Geländeverzeichnis prüfen.
- Bei gesperrtem Bildschirm pausiert das Vario; deshalb bleibt der Bildschirm an.
- Bluetooth-Vario-Sensoren gehen nur in der Web-Version (Chrome), nicht in der APK.
