# review.003 – überarbeitete Fassung

> **Zwischenstand, noch nicht abschließend geprüft.** Der aktuelle Umsetzungsstand, bekannte offene Punkte und die Schritte zur Wiederaufnahme stehen in [UMSETZUNGSSTAND.md](UMSETZUNGSSTAND.md). Ältere Erfolgsberichte unter test-results gelten nicht als Abschlussnachweis dieser Änderungen.

## Starten

Im Ordner review.003:

~~~powershell
npm start
~~~

## Einstellungen und Lizenz

Tabreihenfolge: Allgemein, Ausgabe / Export, Lizenz, Über lopsta. Allgemein umfasst Speicherort und Verhalten als eigene Abschnitte. Die vier angeforderten Lizenzbedingungen sind einzeln als Switch ausgeführt. Erst die vierte Zustimmung speichert die Annahme; die Main-Prozess-Schnittstelle erzwingt ebenfalls alle vier Bedingungen. Ausschalten eines Switches sperrt die App wieder. Frühere Annahmen der alten Lizenzversion reichen dafür nicht aus.

„Programm jetzt verlassen“ beendet die gesperrte App unmittelbar, auch bei einer noch vorhandenen ungespeicherten Arbeitskopie. „Über lopsta“ enthält die drei Abschnitte Strafverteidigung, Softwareentwicklung und Kontakt. Das Kontaktformular öffnet einen Mailentwurf an kassebohm@lopst.de. Erst im Mailprogramm versendet der Benutzer die Nachricht.

## Einträge und Metadaten

- Dauer: HH:MM oder ganze Minuten, z. B. 95 → 01:35. Leer bleibt leer; auch Zeiträume über 24 Stunden sind möglich.
- Neue DAUER-Werte werden als HH:MM gespeichert. Zahlen in bestehenden Dateien behalten ihre bisherige Bedeutung als Stunden und werden intern auf volle Minuten umgerechnet. Beim Bearbeiten eines solchen Eintrags wird seine Dauer als HH:MM übernommen. Altdateien werden beim Öffnen nicht überschrieben.
- Datum: yyyy-mm-dd, dd.mm.yyyy oder yyyyMMdd; gespeichert als ISO-Datum, angezeigt deutsch.
- Anfang/Ende: HH:MM am Datum des Eintrags. Für Tageswechsel sind vollständige Zeitpunkte möglich, auch dd.mm.yyyyTHH:MM. Beim Speichern ergänzt die Anwendung die Daten automatisch.
- Kalender-/Uhrzeitauswahl und Jetzt-Buttons; dauerhaft verkleinerte Labels.
- Beträge: ein Dezimalpunkt oder Dezimalkomma, keine Tausendertrenner in der Eingabe. Überzählige Nachkommastellen werden kaufmännisch gerundet.
- Eintrags-ID und Datei-ID: @lopsta/lopsta-guid. Die Eintrags-ID ist im Dialog unveränderlich. Im Metadaten-Tab kann eine fehlende oder nicht konforme Datei-ID ausdrücklich erzeugt werden.
- Der Timesheet-Name folgt dem Dateinamen ohne Extension.
- Bearbeitungszeitraum mit Anfang/Ende: lokale ISO-Zeitpunkte. Ein fehlender Anfang wird beim Speichern mit dem aktuellen Zeitpunkt ergänzt. Ein leeres Ende bleibt in der Quelle leer und wird bei der Auswertung als aktueller Zeitpunkt behandelt.
- META.TEXT speichert freie mehrzeilige Hinweise einschließlich Markdown. Die Ausgabe bewahrt den Text; sie führt kein eingebettetes HTML aus.

## Berechnung und Ausgabe

Die Eintragstabelle und alle Ausgaben werden chronologisch nach Datum und anschließend Anfangszeit sortiert. Ein Klick auf den **Spaltenkopf Datum** wechselt zwischen aufsteigend und absteigend; der Pfeil zeigt die aktuelle Richtung. Das funktioniert im Editor und direkt in der Exportvorschau. Das separate Sortier-Auswahlfeld ist entfallen. Standard ist aufsteigend. Die Einstellung gilt während der Sitzung gemeinsam für Editor, Vorschau und alle fünf Exportformate. Die Reihenfolge der Quelldaten wird dadurch nicht verändert. Gleiche Zeitpunkte behalten ihre bisherige Reihenfolge; Einträge ohne ermittelbare Anfangszeit stehen innerhalb ihres Tages hinten, ungültige Datumswerte am Tabellenende. Eine aus Ende und Dauer abgeleitete Anfangszeit wird berücksichtigt. CLI-Exporte unterstützen `--sort asc|desc`.

**Datum suchen** filtert ausschließlich das Eintragsdatum. Unterstützt werden deutsche Datumswerte, ISO-Daten, yyyyMMdd und Teilangaben wie `09.2026` oder `2026-09`. Beschreibungen, IDs, Uhrzeiten und Beträge werden nicht durchsucht. Die eingeblendete Mehrfachauswahl verwendet eine feste 48-Pixel-Spalte mit vollständig sichtbaren Checkboxen in Kopf und Zeilen.

Der Editor zeigt die tatsächlich erfasste Dauer und das daraus berechnete Honorar. Die Auswertung taktet jeden einzelnen Eintrag auf die nächste Takteinheit auf. Bei fünf Minuten wird beispielsweise 00:14 zu 00:15. Diese Berechnung verändert weder DAUER noch Anfang/Ende der Quelldatei.

Alle Geldberechnungen verwenden decimal.js und kaufmännische Rundung auf Cent. Summiert werden die gerundeten Einzelhonorare. Tabellen verwenden Datum, Anfang, Ende, Dauer, Beschreibung, Stundensatz, Satz und Honorar. Zeitangaben erscheinen als HH:MM, auch bei Tageswechsel; Beträge als deutsche Zahlen mit zwei Nachkommastellen. Beschreibung ist mehrzeilig, Zellen sind oben ausgerichtet, Geldspalten rechtsbündig. Datum und Zahlen-/Zeitspalten haben feste Breiten. Ergebnis enthält Einträge, Gesamtdauer und Honorar insgesamt.

HTML, PDF und DOCX folgen den A4-Ausgabeeinstellungen. Zusätzlich stehen JSON und XML zur Verfügung. Diese sind **formatierte Auswertungsexporte** mit denselben deutschen Tabellenwerten und getakteten Dauern, keine Sicherungskopien des editierbaren META/DATA-Quelldokuments. Der JSON-/XML-Export enthält außerdem IDs, Bearbeitungszeitraum ohne Uhrzeiten, Ergebnis und danach den Freitext. Die Auswertungszeile entfällt auch hier.

## Wiederverwendbares GUID-Paket

Quelle: D:/lopsta-npm/lopsta-guid  
Registry: http://127.0.0.1:4873/  
Veröffentlicht: @lopsta/lopsta-guid@0.1.0  
Archiv: D:/lopsta-npm/packages/lopsta-lopsta-guid-0.1.0.tgz

Das Paket verwendet das vorhandene lopsta-Format X + 8–4–4–4–12 Zeichen + X und korrigiert den zum bisherigen Generator unpassenden Validator. Es unterstützt ESM, CommonJS und TypeScript sowie sichere Zufallserzeugung ohne Laufzeitabhängigkeiten. Details stehen im README des Pakets.

## Prüfung

~~~powershell
npm run check
~~~

Fach-, Datei-, MCP- und IPC-Prüfungen, Build, Paketprüfung sowie Electron-Bedienprüfung mit isolierten temporären Daten. Die neuen Prüfungen decken Minutenkonvertierung, drei Datumseingaben, Tageswechsel, Einzel-Taktung, Cent-Rundung, JSON/XML, Dateinamenbindung, GUIDs und vier notwendige Zustimmungen ab. Screenshots und maschinenlesbare Berichte liegen in test-results.

Die Ausgabeüberschrift lautet fest „Timesheet“. Darunter folgen Mandat, Referenznummer und Bearbeitungszeitraum als Anfangs- und Enddatum ohne Uhrzeit. Die Auswertungszeile und die frühere Hinweiszeile unter dem Ergebnis entfallen. Der Freitext folgt nach der Ergebniszusammenfassung. Die Honorarspalte ist mit „Honorar €“ beschriftet. Dies gilt für Vorschau, HTML, PDF und DOCX.

Die Ausgabespalten Anfang, Ende und Dauer sind einheitlich 16 mm breit (Vorschau, HTML, PDF und DOCX).
