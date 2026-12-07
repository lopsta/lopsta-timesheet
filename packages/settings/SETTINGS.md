# Lopsta Settings Contract v1

## 1. Verantwortungsgrenze

`@lopsta/settings` verwaltet allgemeine Settingspersistenz. Es kennt keine fachlichen Setting-Namen. App-Schema und Defaults sind alleinige Verantwortung der konsumierenden Anwendung.

## 2. Scope-Modell

Ein Scope ist eine getrennt schreibbare Persistenzeinheit. Typische Anwendungen verwenden `app`, `user` und `ui`; das Paket erzwingt diese Namen jedoch nicht. Jeder registrierte Scope besitzt genau ein Schema, eine unterstützte `schemaVersion` und Defaults.

## 3. Subject-Modell

Ein Scope kann optional durch `subjectId` partitioniert werden. Ohne Subject liegt die Datei direkt im Settings-Root. Mit Subject liegt sie unter `<scope>/<subjectId>.settings.json`.

## 4. Defaults und Overrides

Persistiert werden ausschließlich Overrides. Effektive Werte entstehen deterministisch durch rekursives Mergen von Defaults und Overrides; Arrays werden ersetzt, nicht elementweise gemergt. `deleteValue` entfernt einen Override. Existiert für diesen Pfad ein Default, wird danach wieder der Default wirksam.

## 5. Revision

Nicht persistierte Defaults besitzen `revision = 0`. Jede tatsächliche persistente Änderung erhöht die Revision um 1. Ein identischer Write erhöht sie nicht. `expectedRevision` ermöglicht optimistic concurrency zusätzlich zum Writer-Lock.

## 6. Atomic Write

Der Writer erzeugt im Zielverzeichnis eine private temporäre Datei, schreibt und synchronisiert sie und ersetzt anschließend die Zieldatei durch `rename`. Temporärdatei und Ziel liegen auf demselben Dateisystem.

## 7. Backup

Wenn eine gültige persistierte Fassung ersetzt wird, kann sie zuvor atomar als `.bak` gesichert werden. Die Backup-Datei wird beim normalen `readScope` niemals automatisch verwendet. `readBackup` erlaubt nur eine explizite Leseoperation.

## 8. Lock

Pro Zieldatei existiert eine `.lock`. Sie wird exklusiv mit `wx` erzeugt. Abgelaufene Locks werden nur gebrochen, wenn sie alt genug sind und der aufgezeichnete lokale PID nicht mehr lebt. Der Lock schützt Prozesse, nicht nur Promises innerhalb einer Instanz.

## 9. JSON Schema

v001 enthält einen dependency-freien, fail-closed Baseline-Validator für die von Lopsta-Settings benötigten Draft-2020-12-Konstrukte. Unbekannte Keywords werden nicht still ignoriert. Die Validatorgrenze ist austauschbar; das Store-API hängt nicht von einer konkreten Engine ab.

## 10. Versionierung

`formatVersion` versioniert den universellen Envelope. `schemaVersion` versioniert das App-spezifische Scope-Schema. v1 besitzt keine Migration. Eine abweichende `schemaVersion` wird als `SETTINGS_UNSUPPORTED_VERSION` zurückgewiesen.

## 11. Fehlercodes

```text
SETTINGS_VALIDATION_FAILED
SETTINGS_CORRUPT
SETTINGS_UNSUPPORTED_VERSION
SETTINGS_REVISION_CONFLICT
SETTINGS_LOCK_TIMEOUT
SETTINGS_SCOPE_INVALID
SETTINGS_SCHEMA_*
SETTINGS_PATH_IDENTIFIER_INVALID
SETTINGS_PLATFORM_PATH_UNAVAILABLE
```
