# Umsetzungsstand und Fortsetzung – review.003

**Stand: 06.09.2026, Europe/Berlin. Umsetzung noch nicht abgeschlossen.**

## Neuester Nachtrag: Überschrift und Zeitspalten korrigiert

- Ausgabeüberschrift auf „Timesheet“ korrigiert, einschließlich HTML-Titel und DOCX-Dokumenttitel.
- Anfang, Ende und Dauer verwenden einheitlich 16 mm Breite, zuvor 12/12/14 mm. Die gemeinsame Definition gilt für Vorschau, HTML, PDF und DOCX.
- Bestehende Erwartungen an die Überschrift und die aktuelle Beschreibung in REVIEW.003.md aktualisiert.
- Renderer-/Preload-Build und bestehende isolierte Desktopprüfung einschließlich aller fünf Exportformate erfolgreich. Nachweis: test-results/sorting-report.json, 2026-09-06T21:53:37.234Z. Exportvorschau mit gleich breiten Zeitspalten und vollständig sichtbarem Spaltenkopf Anfang auch visuell geprüft.

## Nachtrag: Aufbau der Auswertung und Exporte (06.09.2026, 23:44)

Die anschließend beauftragten Ausgabeänderungen sind umgesetzt und geprüft:

- Vorschau, HTML, PDF und DOCX verwenden die feste Überschrift „Timescheet“ entsprechend der ausdrücklich genannten Schreibweise. Darunter folgen Mandat, Referenznummer und Bearbeitungszeitraum.
- Anfang und Ende des Bearbeitungszeitraums erscheinen ausschließlich als Datum (TT.MM.JJJJ). Die gespeicherten Zeitpunkte bleiben unverändert.
- Die Zeile „Auswertung: Alle Einträge“ sowie die frühere Hinweiszeile über Taktung, nicht berechenbare Einträge, Fehler und Warnungen sind entfernt.
- META.TEXT wird nach der Ergebniszusammenfassung ausgegeben, mit erhaltenen Zeilenumbrüchen. Leerer Text erzeugt keinen zusätzlichen Absatz.
- Honorarspalte heißt „Honorar €“, mit unveränderter fester Breite und Rechtsausrichtung.
- JSON/XML geben den Bearbeitungszeitraum ebenfalls ohne Uhrzeiten aus, entfernen Auswertung und führen TEXT nach Ergebnis. JSON verwendet den Tabellenkopf „Honorar €“ als Schlüssel; XML behält den gültigen Elementnamen Honorar bei. Der Quelldateiname bleibt in den strukturierten Metadaten erhalten.
- Validierung: npm test erfolgreich (44 bestanden, 0 fehlgeschlagen, 1 Windows-Symlinktest übersprungen); Renderer-/Preload-Build erfolgreich; erweiterte Desktopprüfung test:e2e:sorting erfolgreich, einschließlich aller fünf Exportformate. Neue Erwartungen prüfen Kopf, Zeitraum, Honorarspalte, entfernte Zeilen sowie Freitextposition in HTML/PDF-Vorlage, DOCX und Vorschau.
- Nachweise: test-results/sorting-report.json mit checkedAt 2026-09-06T21:43:52.814Z, aktualisierte sorting-sample.* und sorting-export.png. Die Vorschauaufnahme wurde visuell kontrolliert. Übrige offene Punkte der Gesamtüberarbeitung bleiben bestehen.

## Nachtrag: Datumssuche, Checkboxen und Sortierung im Spaltenkopf (06.09.2026, 23:31)

Die drei anschließend angeforderten Verbesserungen sind umgesetzt und geprüft. Dieser Nachtrag ersetzt die Bedienbeschreibung des separaten Sortier-Selects im vorherigen Nachtrag:

- **Datumssuche:** `matchesEntryDate` in `packages/timesheet/src/time.js` filtert ausschließlich DATUM. Das Suchfeld heißt „Datum suchen“. Vollständige deutsche, ISO- und kompakte ISO-Daten sowie Teilangaben funktionieren. Andere Felder liefern keine Treffer.
- **Checkbox-Spalte:** feste 48 Pixel mit angepassten Innenabständen. Der MUI-Modus `padding="checkbox"` musste entfallen, weil dessen Small-Variante die tatsächliche Breite trotz einfacher sx-Breitenangabe auf 28 Pixel reduzierte. Kopf und Zeilen verwenden jetzt `padding="none"` und dieselbe explizite Spaltenformatierung.
- **Datum als Sortierkopf:** `TableSortLabel` im Editor mit Richtungspfeil, Tastaturbedienung und aria-sort. Die bisherige `SortDirection.jsx` wurde entfernt. Exportvorschau ebenfalls direkt am Datum-Spaltenkopf umschaltbar; alle Datei-Exportformate behalten die gemeinsame Sortierrichtung.
- **Passive Exportvorschau:** `createHtmlExport` bietet optionale Sortierkopf-Parameter ausschließlich für die App-Vorschau. Das iframe erlaubt same-origin-Zugriff für den vom übergeordneten React-Renderer registrierten Button-Listener, weiterhin keine Skriptausführung. Inhalt wird weiterhin escaped und per CSP beschränkt. Gespeicherte HTML-/PDF-Ausgaben werden ohne interaktive Buttons erzeugt.
- **Tests:** 45 Fach-/Integrationstests, davon 44 bestanden, 0 fehlgeschlagen und 1 wegen Windows-Symlinkprivileg übersprungen. Renderer-/Preload-Build erfolgreich. Erweiterter `npm run test:e2e:sorting` erfolgreich: Datumsfilter einschließlich Ausschluss fremder Felder, Sortierkopf per Tastatur, interaktiver Vorschaukopf, alle fünf Exporte, originale Eintragsidentität und Mehrfachlöschung sowie gemessene Checkbox-Geometrie bei 1024/1280/1440 Pixeln.
- **Nachweise:** `test-results/sorting-report.json`, Zeitstempel `2026-09-06T21:30:52.635Z`; neue Bilder `checkbox-table-1024.png`, `checkbox-table-1280.png`, `checkbox-table-1440.png` und aktualisierte `sorting-editor.png` / `sorting-export.png`. Checkboxdarstellung bei 1024 Pixeln und die Exportvorschau wurden auch visuell kontrolliert.
- Die übrigen offenen Punkte der ursprünglichen Gesamtüberarbeitung bleiben bestehen. Ein erfolgreicher kompletter alter `test:e2e`-Lauf wird damit weiterhin nicht behauptet.

## Nachtrag: chronologische Sortierung (06.09.2026, 23:19)

Der anschließend beauftragte Sortierungswunsch ist **implementiert und separat erfolgreich geprüft**:

- Datum ist das erste, Anfangszeit das zweite Sortierkriterium. Standard aufsteigend.
- In Eintragstabelle und Exportbereich steht die Auswahl „Reihenfolge“ mit aufsteigend/absteigend bereit. Eine gemeinsame Sitzungseinstellung hält Editor, Vorschau und Exporte synchron.
- HTML, PDF, DOCX, JSON und XML übernehmen die gewählte Richtung durchgehend über Renderer, IPC und Dateiexport. CLI: `--sort asc|desc`; API: optionales `sortDirection` mit `asc` als Standard.
- Die Quelle wird nicht umsortiert und allein die Umschaltung macht die Datei nicht ungespeichert. Originalindizes bleiben erhalten, sodass Bearbeiten und Mehrfachlöschen die korrekten Einträge treffen.
- Gleiche Sortierschlüssel bleiben stabil. Fehlende Anfangszeiten stehen innerhalb ihres Tages hinten, ungültige Daten ganz hinten, in beiden Richtungen. Abgeleitete Anfangszeiten werden berücksichtigt.
- Neue Dateien: `src/renderer/components/SortDirection.jsx`, `test/unit/sorting.test.js`, `test/browser/sorting.mjs`. Gemeinsame Sortierfunktionen: `sortEntryItems` und `sortEntries` in `packages/timesheet/src/domain.js`.
- Aktueller Fachtestlauf: **43 Tests, 42 bestanden, 0 fehlgeschlagen, 1 wegen Windows-Symlinkprivileg übersprungen**. Renderer- und Preload-Build sowie `npm run test:pack` einschließlich GUID-Importcheck erfolgreich.
- `npm run test:e2e:sorting` erfolgreich: beide Richtungen, Synchronisierung mit Vorschau, Bearbeitung des ursprünglichen Eintrags nach Sortierung, alle fünf Exportformate, unveränderte Quellreihenfolge und Mehrfachlöschung nach Sortierung. Keine Rendererfehler.
- Aktueller Nachweis: `test-results/sorting-report.json` (`checkedAt: 2026-09-06T21:18:41.557Z`). Screenshots: `sorting-editor.png`, `sorting-export.png`; Beispiele: `sorting-sample.*`. Editor- und Exportaufnahme wurden auf Darstellung der Sortierung visuell kontrolliert. Der bestehende schmale Exportspaltenkopf „Anfang“ bricht um; dies bleibt bei der allgemeinen Layout-Abnahme zu prüfen.
- `npm run check` wurde um `npm run test:e2e:sorting` ergänzt. Der ältere Gesamtlauf `test:e2e` und die unten dokumentierten übrigen offenen Punkte sind dadurch **nicht** als abgeschlossen zu betrachten.

Der folgende ursprüngliche Zwischenstand bleibt als Ausgangspunkt für die noch offenen Gesamtarbeiten erhalten; seine Testzahlen sind durch den Nachtrag oben ergänzt.

Der Benutzer hat nach Beginn der Implementierung ausdrücklich gebeten: „Merke dir den Stand. Protokolliere den Umsetzungsstand, damit die Umsetzung später abgeschlossen werden kann.“ Dieses Dokument sichert den Zwischenstand. Die nächste Sitzung soll auf den vorhandenen Änderungen aufbauen und zuerst die offenen Prüfungen und Punkte unten bearbeiten.

## Auftrag und bestätigte Entscheidungen

- Originalauftrag: `docs/ANFORDERUNGEN_2026-09-06.txt` (unveränderte Kopie der eingefügten Anforderungsdatei).
- Arbeitsverzeichnis: `D:/engineering/lopsta-ocean/engineering/lopsta-timesheet-v002/review.003`.
- Nur review.003 wurde fachlich geändert; review.001 und review.002 dienen weiterhin als ältere Stände.
- Der Benutzer hat bestätigt, dass das Taktungsbeispiel „00:14 → 00:14“ ein Tippfehler ist. Bei fünf Minuten gilt **00:14 → 00:15**. Jeder Eintrag wird einzeln aufgerundet; die Quelle bleibt ungetaktet.
- Bestätigte Kontaktdaten: **+49 (0)170 7900096**, **kassebohm@lopst.de**. Die Schreibweise `lopst.de` ist ausdrücklich die Benutzereingabe und kein zu korrigierender Tippfehler.
- Adresse aus dem vorhandenen Lizenztext: Oxfordstr. 4, 53111 Bonn.
- Das Kontaktformular erstellt einen Mailentwurf im lokalen Mailprogramm. Es verschickt keine Nachricht selbstständig.
- Kein Commit angelegt: Das übergeordnete Arbeitsverzeichnis wurde von `git status` nicht als Git-Repository erkannt.

## Bereits implementiert

### Einstellungen und Lizenz

- Tabs: Allgemein, Ausgabe / Export, Lizenz, Über lopsta.
- Speicherort und Verhalten sind als Abschnitte in Allgemein zusammengeführt.
- Vier Switches mit den exakten angeforderten Bedingungen ersetzen die Annahme-/Widerrufsbuttons.
- Erst alle vier Zustimmungen erlauben die Nutzung. Der IPC-Vertrag und der Main-Service erzwingen ein Array aus exakt vier `true`-Werten.
- Ausschalten eines Switches widerruft die Annahme und sperrt die Oberfläche.
- Lizenzversion `v002-four-conditions`: Alte Annahmen der früheren Version erfüllen das neue Gate nicht.
- „Programm jetzt verlassen“ zerstört das Fenster und beendet die App unmittelbar, auch wenn noch eine ungespeicherte Arbeitskopie existiert.
- Über lopsta enthält Berufsprofil, Softwareentwicklung seit 45 Jahren sowie Kontakt und Mailformular.
- Neue geschlossene IPC-Route `app.contact`; Empfänger im Main fest vorgegeben, Betreff und Nachricht URL-kodiert.

### Zeit, Eingaben und Metadaten

- `parseDuration` akzeptiert HH:MM oder ganze Minuten; `formatDuration` stellt auch Dauern über 24 Stunden korrekt dar.
- Neue Einträge speichern DAUER als HH:MM oder leere Zeichenfolge. Das Formular zeigt kein `null`.
- **Kompatibilitätsentscheidung:** Numerische DAUER-Werte in Altdateien werden weiterhin als Stunden interpretiert und auf volle Minuten umgerechnet. Beim Bearbeiten erscheinen sie als HH:MM. Altdateien werden beim Öffnen nicht überschrieben. Das Schema akzeptiert deshalb noch Zahlen und null zusätzlich zur neuen Form.
- Datum akzeptiert ISO, deutsches Datum und yyyyMMdd; Speicherung ISO, Tabellenanzeige deutsch.
- Kurze Uhrzeiten erhalten beim Speichern das Eintragsdatum. Vollständige Zeitpunkte für Tageswechsel werden auch in deutscher Schreibweise akzeptiert.
- Gemeinsames `DateTimeField.jsx` mit nativen date-/time-Auswahlfeldern, Kalender-/Uhrbuttons, Jetzt-Buttons und dauerhaft verkleinertem Label.
- Geldparser akzeptiert Dezimalkomma/-punkt, lehnt gemischte Tausender-/Dezimaltrenner und Exponentialnotation ab und rundet zusätzliche Nachkommastellen kaufmännisch.
- Eintrags-ID ist im Eingabedialog schreibgeschützt und bleibt beim Übernehmen erhalten.
- Berechnung steht unter der ID. Der Editor zeigt tatsächliche Dauer und das daraus berechnete Honorar, die Auswertung verwendet Taktung.
- Neue Datei- und Eintrags-IDs kommen aus `@lopsta/lopsta-guid`.
- Der Metadaten-Tab bietet für eine fehlende oder nicht konforme Datei-ID einen ausdrücklichen Erzeugungsbutton.
- META.NAME folgt beim Lesen und Speichern dem Dateinamen ohne Extension; Namensfeld schreibgeschützt.
- Bearbeitungszeitraum statt Gültigkeitszeitraum, Felder Anfang/Ende. Fehlender Anfang wird beim Speichern ergänzt. Leeres Ende bleibt in der Quelle leer und wird bei der Auswertung zum aktuellen Zeitpunkt aufgelöst.
- META.TEXT und mehrzeiliges Hinweise-Feld mit zulässigem Markdown. Ausgabe bewahrt den Text, rendert Markdown derzeit nicht als formatiertes HTML.

### Berechnung, Tabelle und Exporte

- Gemeinsame Berechnung mit decimal.js und kaufmännischer Cent-Rundung; Summe aus gerundeten Einzelhonoraren.
- Taktung pro Eintrag, keine Persistierung der getakteten Dauer.
- Deutsche Datums-/Betragsformate; Anfang, Ende und Dauer als HH:MM, auch bei Tageswechsel.
- Honorar statt Betrag; Stundensatz, Satz und Honorar rechtsbündig; feste Zeit-/Zahlenspalten, Zellen oben ausgerichtet, Beschreibung mehrzeilig.
- Ergebnis: Einträge, Gesamtdauer, Honorar insgesamt.
- HTML, PDF und DOCX nutzen die überarbeitete gemeinsame Darstellung.
- JSON und XML hinzugefügt, einschließlich IPC-Formaten und CLI.
- **Formatentscheidung:** JSON/XML sind formatierte Auswertungsexporte mit deutschen Tabellenwerten und getakteten Dauern, keine META/DATA-Quelldatei-Sicherung. Sie enthalten IDs, Metadaten, Hinweise und Ergebnis. Eine Importfunktion dafür wurde nicht beauftragt oder ergänzt.

## Eigenständiges GUID-Paket – bereits veröffentlicht

- Paket: **@lopsta/lopsta-guid@0.1.0**.
- Eigenständige Quelle: `D:/lopsta-npm/lopsta-guid`.
- Archiv: `D:/lopsta-npm/packages/lopsta-lopsta-guid-0.1.0.tgz`.
- Registry: `http://127.0.0.1:4873/`.
- Veröffentlichung wurde erfolgreich ausgeführt und mit `npm view @lopsta/lopsta-guid@0.1.0 version` geprüft: **0.1.0**.
- Tarball-SHA1: `1a4109490d9c268cea6e5265327856acdc58d30b`.
- Installation in review.003 erfolgreich; `npm ls @lopsta/lopsta-guid --depth=1` zeigt 0.1.0 sowohl direkt als auch dedupliziert unter @lopsta/timesheet.
- Format aus `kantoor/review.001/review.001/src/Utils/LopstaGUID.js`: äußere X, Gruppen 8–4–4–4–12, Alphabet `lopstaLOPSTA0123456789`, insgesamt 38 Zeichen.
- Historischer Validator passte nicht zum vorhandenen Generator; das neue Paket prüft dessen tatsächliches Ausgabeformat korrekt.
- Sichere Web-Crypto-Zufallsquelle mit Rejection Sampling, keine Laufzeitabhängigkeiten. ESM, CommonJS, Typdeklarationen; Browser über einen Bundler.
- API: createLopstaGuid, isLopstaGuid, assertLopstaGuid, LopstaGUID.generate/isValid sowie Formatkonstanten.
- README, ARCHITECTURE, SECURITY, CHANGELOG und TEST_REPORT vorhanden.
- Drei Pakettests bestanden, darunter 10.000 unterschiedliche gültige IDs, ungültige Eingaben, Referenz-ID und CommonJS.
- **Nicht erneut dieselbe Version veröffentlichen.** Falls das Paket geändert werden muss, eine neue Version vergeben.

## Tatsächlich beobachteter Prüfstand

| Prüfung | Ergebnis / Einschränkung |
| --- | --- |
| GUID-Paket `npm test` | 3 bestanden |
| review.003 `npm test` | 39 Tests: 38 bestanden, 0 fehlgeschlagen, 1 übersprungen |
| Übersprungener Test | Windows-Symlinkprivileg nicht verfügbar; vorhandener Test wird entsprechend übersprungen |
| Vite Renderer + Preload | Letzter Build erfolgreich nach Deduplizierung von React/Theme-Abhängigkeiten |
| Paketprüfung | Bisheriger Fünf-Pakete-Test bestanden. Danach wurde der GUID-Importcheck ergänzt; diesen geänderten Check noch einmal ausführen |
| Electron-Gesamtlauf | **Noch nicht vollständig erfolgreich** |
| Letzter Electron-Fortschritt | Lizenzfreigabe, Workspace, Datei, Metadaten, Eintrag, Speicherung, Linter, Editorgrößen, axe-Prüfung, alle fünf Exportformate und Allgemein-Einstellungen erreicht |
| Letzter sichtbarer Fehlerstand | `test-results/failure.png`, 06.09.2026 18:29:44; geöffneter neuer Eintragsdialog mit leerer Dauer |

**Achtung: `test-results/electron-report.json` und `test-results/check.log` stammen vom 06.09.2026 09:41 und melden den alten Stand erfolgreich. Sie sind kein Erfolgsnachweis für diese Änderungen.** Die neueren Beispielausgaben `sample.html`, `.pdf`, `.docx`, `.json`, `.xml` stammen aus dem teilweise durchgelaufenen neuen Test um 18:29. Eine vollständige visuelle Abnahme der neuen Ausgaben steht aus.

Die alte Exec-Sitzung 49872 ließ sich nach der Unterbrechung nicht mehr abrufen. Der genaue stderr-Abschluss dieses Laufs ist deshalb nicht gesichert. Keine laufende Testsitzung voraussetzen.

## Zuerst fortsetzen: konkreter Testfehler

In `test/browser/electron.mjs` steht im Ablauf nach den Allgemein-Einstellungen noch:

~~~js
await page.getByLabel('Dauer (Std.)', {exact:true}).fill('30');
~~~

Die App verwendet inzwischen das Label **Dauer**. Dieser veraltete Locator ist der naheliegende Grund für den Abbruch mit leerem Dauerfeld. Die frühere Textersetzung erfasste diese Stelle nicht. **Zuerst korrigieren, dann `npm run test:e2e` erneut ausführen.** Nicht nur den Locator ändern und anschließend ungeprüft einen erfolgreichen Gesamtstand behaupten.

Der Test enthält bereits zusätzliche spätere Prüfungen für Tabreihenfolge, Kontaktentwurf mit gemocktem shell.openExternal, GUID im schreibgeschützten Feld, 95 → 01:35 und ungültige Geldbeträge. Sie liegen nach der Fehlerstelle und wurden noch nicht erreicht. Ebenso stehen die nachfolgenden bestehenden Lösch-, Umbenennungs-, Workspace-, Querformat- und Widerrufsabläufe im neuen Gesamtstand aus.

## Weitere offene Abschlussarbeiten

1. Vollständige Electron-Bedienprüfung erfolgreich abschließen; etwaige tatsächliche UI-Probleme beheben. Neue Berichte dürfen alte Erfolgsberichte erst nach echtem Erfolg ersetzen. Testbericht im Skript nennt stellenweise noch drei Exportformate und alte Ablaufbezeichnungen; aktualisieren.
2. Screenshots von Eintrag, Metadaten, Lizenz, Über lopsta und Export prüfen. Datums-/Zeitpicker, Jetzt-Buttons, Labels und lange Beschreibungen bei 1024/1280/1440 Pixeln verifizieren. PDF/DOCX visuell kontrollieren; bisher liegen nur strukturelle DOCX-Tests und erzeugte Beispieldateien vor.
3. Anforderungen noch einmal vollständig gegen die Implementierung prüfen. Insbesondere: Angebot einer neuen Datei-ID direkt nach Öffnen einer Altdatei ist derzeit nur im Metadaten-Tab sichtbar; entscheiden, ob zusätzlich ein sichtbarer Hinweis im Editor nötig ist.
4. Die ID ist im normalen Dialog geschützt. Der allgemeine JSON-Editor und direkte Speicheraufrufe wurden noch nicht auf vollständige Unveränderlichkeit bestehender IDs eingeschränkt. Diese Lücke gegen die ausdrückliche Anforderung prüfen und gegebenenfalls schließen, ohne Altdateien oder legitime Löschungen/Reihenfolgeänderungen zu beschädigen.
5. Dateiumbenennung: readTimesheet zeigt META.NAME passend zum Dateinamen; renameFile schreibt bisher nicht zwingend sofort den neuen META.NAME in die JSON-Datei. Persistente Konsistenz nach Umbenennung prüfen. Der ältere renameTimesheet-Pfad versucht den Metanamen zu ändern, wird durch prepareDocument aber wieder auf den bestehenden Dateinamen normalisiert; fachlich konsistent bereinigen.
6. Sehr große Geldbeträge und extreme zulässige Seitenränder gegen feste Exportspaltenbreiten prüfen. Native Picker-Zugänglichkeit sowie Metadaten-Geldeingabe mit Komma genauer prüfen. Dies sind offene Prüfungen, keine bereits bestätigten Fehler.
7. Altdatei-Kompatibilität für numerische DAUER bewusst beibehalten und dokumentieren; keine Zahlen unbemerkt von Stunden in Minuten umdeuten. Falls strengere Dateiformate gewünscht sind, eine ausdrückliche Migration vorsehen.
8. `npm run check` nach den notwendigen Korrekturen einmal vollständig durchlaufen lassen. Ausgabe als neuen Prüfbericht sichern; danach Statusdokument und REVIEW.003.md anpassen.
9. Temporäre Abhängigkeits-Sicherung nach erfolgreicher Prüfung gezielt bereinigen (siehe unten). Keine fremden oder ungesicherten Dateien löschen.

## Umgebungsbesonderheiten und Wiederaufnahme

- Zu Beginn scheiterten normale Shell-/Node-Zugriffe am Windows-Sandbox-Startfehler `helper_unknown_error: setup refresh had errors`. Viele damalige Lese-/Schreibbefehle wurden deshalb über automatisch genehmigte Eskalationen ausgeführt. Beim Schreiben dieses Protokolls funktionieren normale Shell-Lesezugriffe wieder.
- Aktuelle Schreibfreigabe umfasst das Timesheet-Projekt; D:/lopsta-npm gehört in der zuletzt übergebenen Umgebung nicht mehr zu den Schreibwurzeln. Für spätere Paketänderungen dort erforderlichenfalls reguläre Eskalation verwenden. Die Veröffentlichung wurde in der vorher autorisierten Umgebung abgeschlossen.
- Verdaccio wurde für die Veröffentlichung gestartet. Ob der Prozess bei Wiederaufnahme noch läuft, erst prüfen; keine zweite Registry oder alternative Zugangsdaten anlegen.
- Eine vollständige npm-Installation blieb beim Entpacken hängen; ein Offline-Abschluss gelang. Das lokale Icon-Paket blieb unvollständig.
- `review.003/node_modules/@mui/icons-material` ist deshalb jetzt eine **Junction auf die bereits vollständige identische Version 9.4.0** unter `../node_modules/@mui/icons-material`.
- Die Teilinstallation ist als regulärer Ordner unter `review.003/test-results/icons-material-install-backup` gesichert. Es sind von diesem Arbeitslauf erzeugte Abhängigkeitsdateien, keine Benutzerquellen. Bei Bereinigung zuerst den absoluten Zielpfad und den regulären Ordnertyp prüfen; die Junction nicht versehentlich rekursiv zum Ziel hin löschen.
- Die gemeinsame Abhängigkeit löste zunächst doppelte React-Instanzen aus (`Cannot read properties of null (reading 'useContext')`). `vite.config.js` enthält jetzt resolve.dedupe für React, React DOM, Emotion und die MUI-Themepakete. Der danach gebaute Desktop-Lauf kam über diesen Fehler hinaus bis zu den fünf Exporten.
- Electron-Installation wurde mit `node node_modules/electron/install.js` vervollständigt.
- `.npmrc` enthält nur die lokale @lopsta-Scope-Registry, keine Zugangsdaten.

## Betroffene Dateien für den Wiedereinstieg

- Renderer: `src/renderer/components/DateTimeField.jsx`, `components/primitives.jsx`, `features/timesheet/EntryDialog.jsx`, `features/timesheet/Editor.jsx`, `features/license/LicensePage.jsx`, `features/settings/SettingsPage.jsx`, `features/settings/AboutPage.jsx`, `features/export/ExportPage.jsx`, `app/App.jsx`, `ipc/client.js`.
- Main/IPC: `electron/main.js`, `electron/services/license-service.js`, `electron/ipc/contracts.js`, `electron/ipc/register-endpoints.js`.
- Domain: `packages/timesheet/src/time.js`, `domain.js`, `export.js`, `node.js`, `cli.js`; `packages/timesheet/package.json`; Dauer-/Export-Schemas.
- Tests: `test/integration/requirements.test.js` neu; `test/unit/domain.test.js`, `test/integration/files.test.js`, `test/integration/review003.test.js`, `test/contract/ipc.test.js`, `test/browser/electron.mjs`, `scripts/package-smoke.mjs` geändert.
- Integration/Dokumentation: `package.json`, `package-lock.json`, `.npmrc`, `vite.config.js`, `REVIEW.003.md`, dieses Protokoll.

## Befehle für die Fortsetzung

~~~powershell
Set-Location D:/engineering/lopsta-ocean/engineering/lopsta-timesheet-v002/review.003
# Zuerst den dokumentierten alten Dauer-Locator korrigieren.
npm run test:e2e
# Nach erforderlichen Implementierungskorrekturen:
npm run check
~~~

Für die reine Paketprüfung der bereits veröffentlichten Quelle:

~~~powershell
Set-Location D:/lopsta-npm/lopsta-guid
npm test
~~~

**Abschlusskriterium:** Anforderungen einschließlich offener Konsistenzfragen umgesetzt, aktuelle Tests und visuelle Prüfung erfolgreich, aktuelle Prüfnachweise gespeichert. Dieses Kriterium ist zum Stand dieses Protokolls noch nicht erreicht.
