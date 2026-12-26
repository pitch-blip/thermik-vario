# ChiemgauGlider

Gleitschirm-App mit zwei gleichwertigen Bereichen, erreichbar über das Startmenü:

- **Flugcheck**: Karte der Startplätze im Chiemgau und Umgebung (DE/AT), Windprognose auf Starthöhe und als Profil 1000–3000 m (Open-Meteo), Föhn-Indikator (Druckdifferenz Bozen–Innsbruck–München), Ampel je Startplatz, Leegebiete als Geländeflächen und Hinweise zum Winterbetrieb.
- **Vario**: Variometer mit Handy-Barometer, Vario-Ton, Thermikassistent und IGC-Aufzeichnung (vorher eigenständig als „Thermik Vario“).

## Installieren
- **Android (APK):** Unter **Releases** die neueste `chiemgauglider.apk` herunterladen, öffnen und die Installation aus dieser Quelle erlauben. Nur die APK nutzt das eingebaute Barometer.
- **Web-App (Windows, Android, iPhone):** https://pitch-blip.github.io/thermik-vario/ öffnen (GitHub Pages muss aktiviert sein).
  - Chrome/Edge: „App installieren“.
  - iPhone/iPad: Safari → Teilen → „Zum Home-Bildschirm“ oder `www/ChiemgauGlider-iOS.mobileconfig` öffnen und unter Einstellungen → „Profil geladen“ installieren.

## Updates
- **Android:** Ab Build 17 sucht die App beim Öffnen (höchstens einmal pro Stunde) nach einem neueren Release und bietet es im Startmenü an. „Nach Updates suchen“ unten im Startmenü prüft sofort. Die APK wird geladen, über die SHA-256-Prüfsumme des Releases kontrolliert und an den Android-Installationsdialog übergeben. Beim ersten Mal fragt Android nach der Freigabe „Aus dieser Quelle zulassen“. Einstellungen bleiben erhalten.
- **Web-App:** lädt neue Fassungen im Hintergrund und bietet „Neu laden“ an.
- **Neue Version veröffentlichen:** Änderung auf `main` pushen. Der Workflow baut die APK, zählt die Build-Nummer hoch (`versionCode`) und legt das Release an. Die erste Zeile der Commit-Nachricht erscheint in der App als Beschreibung des Updates. Bei Änderungen in `www/` die Cache-Nummer in `www/sw.js` erhöhen, damit die Web-App das Update meldet.

## Aufbau
- `www/index.html` – Startmenü ChiemgauGlider
- `www/flugcheck.html` – Flugcheck (Karte, Wetter, Startplätze)
- `www/vario.html` – Vario (Oberfläche und Logik)
- `www/update.js` – Update-Funktion für APK und Web-App
- `www/manifest.webmanifest`, `www/sw.js`, `www/icon-*.png` – installierbare Web-App
- `android/app/src/main/java/de/thermikvario/app/BarometerPlugin.java` – liest den Drucksensor, speichert/teilt IGC
- `android/app/src/main/java/de/thermikvario/app/UpdaterPlugin.java` – lädt, prüft und startet das Update
- `test/lee.test.js` – prüft die Lee-Berechnung gegen Handrechnung (`node test/lee.test.js`)
- `.github/workflows/android.yml` – baut bei jedem Push auf `main` die APK und legt ein Release an
- `index.html` (Wurzel) – leitet auf `www/` weiter

## Lokal bauen
```
npm ci
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Leegebiete
Für jeden Geländepunkt sucht die App gegen den Wind nach dem Kamm, der ihn abschattet (Verfahren „maximum upwind slope“, Winstral & Marks 2002).
- **Kernzone (dunkel):** näher als 3 Kammhöhen.
- **Auslauf (hell):** Kammhöhe × Windgeschwindigkeit in mph, höchstens 5 km. Beide Regeln stehen im DHV-Magazin 190 (2015), die zweite nach Dennis Pagen.
- Ein Kamm zählt im Auslauf nur, wenn das Gelände dahinter steil abfällt (ab 0,3 = 17°). Unter 8 km/h zeigt die App kein Lee.
- Gelände: [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) (Mapzen/AWS), Wind: Open-Meteo auf Kammhöhe.

## Grenzen
- Leegebiete sind eine Schätzung aus Gelände und Modellwind. Talwinde, Kanalisierung und Thermik sind nicht enthalten.
- Kein Ersatz für ein zugelassenes Fluginstrument oder die Beurteilung am Startplatz. Die Flugcheck-Ampel ist eine Modellprognose.
- Startplätze mit „ungeprüft“ haben recherchierte, nicht amtlich bestätigte Daten – vor dem ersten Flug im DHV-Geländeverzeichnis prüfen.
- Bei gesperrtem Bildschirm pausiert das Vario; deshalb bleibt der Bildschirm an.
- Bluetooth-Vario-Sensoren gehen nur in der Web-Version (Chrome), nicht in der APK.
