# Lokale Line-MD-Icons

Alle Anwendungssymbole stammen aus Material Line Icons (`line-md`) von
Vjacheslav Trushkin: https://icon-sets.iconify.design/line-md/.

Die verwendeten offiziellen **statischen** SVG-Dateien liegen einzeln unter
`assets/icons/line-md/`. `source.json` dokumentiert den unveränderlichen
Upstream-Commit und die Auswahl; `LICENSE.txt` enthält die MIT-Lizenz.
Die Dateien bleiben separate Assets: kein SVG-Markup in JSX/JavaScript,
kein Data-URI, kein Icon-Font, kein Iconify-Client und kein CDN/API zur Laufzeit.
Die SVG-Dateien werden als CSS-Masken dargestellt und übernehmen die Textfarbe.

## Wiederverwenden

```jsx
import {LineMdIcon, Save} from '../../components/icons';

<Save fontSize="small" />
<LineMdIcon name="folder" sx={{fontSize: 26}} />
<LineMdIcon name="calendar" titleAccess="Kalender" />
```

Dekorative Icons sind für Screenreader ausgeblendet. Icon-Buttons behalten
ihre verständlichen `aria-label`s. Bei eigenständigen informativen Icons
setzt `titleAccess` den zugänglichen Namen. `fontSize`, `color`, `sx`, `style`,
`className` und weitergereichte Refs unterstützen die vorhandenen MUI-Komponenten.

`components/icons/index.js` ordnet Aktionen den Line-MD-Dateien zu. Nicht jedes
Material-Symbol hat ein identisches Line-MD-Gegenstück: Speichern verwendet
`file-download`, Zeit `speedometer`, Jetzt/Aktualisieren `rotate-270`, Beenden
`log-out`. Die vorhandenen Beschriftungen und Tooltips erklären die Aktionen.

Die Theme-Vorgaben ersetzen auch Checkboxen (leer, markiert, teilweise markiert),
Select-Pfeile, Tabellen-Sortierpfeile, Meldungs- und Schließen-Symbole sowie
Tab-Scrollpfeile. Native Datumsfelder erhalten ein lokales Kalenderbild;
die vom Betriebssystem bereitgestellten Picker bleiben native Dialoge.
Die Exportvorschau verwendet dieselben Line-MD-Sortierpfeile.

## Neues Icon ergänzen

1. Eine passende statische Originaldatei aus dem dokumentierten Upstream-Commit
   unter `assets/icons/line-md/` speichern und in `source.json` ergänzen.
2. In `components/icons/iconUrls.js` explizit mit `?no-inline` importieren und
   registrieren. Dadurch schreibt Vite auch kleine SVG-Dateien als lokale
   Build-Dateien aus.
3. Bei Bedarf einen Aktionsnamen in `components/icons/index.js` ergänzen.

Es werden nur registrierte Dateien benötigt, kein vollständiges Icon-Paket.
Die Build-Dateien liegen unter `dist/renderer/assets/`; die bestehende
Electron-Packaging-Konfiguration nimmt sowohl `dist/**/*` als auch `assets/**/*`
und damit Icons samt Lizenz mit. Auch ein neuer Build benötigt keinen
Icon-Download, sobald die üblichen Projektabhängigkeiten installiert sind.

## Prüfen

`npm run build` erstellt die lokalen Assets. `npm run test:e2e:icons` prüft die
gebaute Desktop-App nach einem Neuladen bei gesperrtem Netzwerkzugriff,
alle registrierten Bilddateien sowie Checkboxen, Meldungen, Selects,
Sortierpfeile, Exportvorschau und zugängliche Button-Namen.

Prüfstand 07.09.2026: Build und Paketprüfung erfolgreich; 44 Fachtests
erfolgreich, ein bestehender Test übersprungen. Offline-Iconprüfung und
Desktop-Sortierprüfung erfolgreich. Der Offline-Bericht liegt unter
`test-results/icons-report.json`, Bildschirmaufnahmen unter
`test-results/icons-*.png`. Es wurde kein vollständiger `npm run check`-Lauf
durchgeführt; die genannten Prüfungen wurden einzeln ausgeführt.

## Lopsta-App-Symbol

Das Markensymbol der Anwendung ist `assets/lopsta.ico`, unverändert übernommen
aus `kantoor/review.001/review.001/public/assets/lopsta.ico`. Es wird für das
Electron-Fenster, das Favicon und die Windows-Programmdatei verwendet.
Die Windows-App-ID lautet `de.lopsta.timesheet.v002`.

`build.win.icon` verweist auf die unten beschriebene lokale Build-Variante. Die Ressourcenbearbeitung
durch electron-builder muss aktiviert bleiben, damit das Icon tatsächlich
in die EXE eingebettet wird. Die vorherige Einstellung
`signAndEditExecutable: false` wurde deshalb entfernt.
Die Line-MD-Icons bleiben die Symbole für Bedienelemente innerhalb der App.

Die Original-ICO enthält 16, 24, 32, 48 und 128 Pixel. Für den Windows-Build
liegt `assets/lopsta-app.ico` mit denselben Originalbildern und einer zusätzlichen
256-Pixel-PNG-Darstellung vor. Diese wurde über die Windows-/Electron-Bildladung
aus dem Original erzeugt, ohne das Motiv zu ändern. `build.win.icon` verwendet
diese Build-Variante, da electron-builder eine 256-Pixel-Darstellung verlangt.
