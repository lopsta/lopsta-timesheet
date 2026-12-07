# Test Report – @lopsta/settings v001

## Paket

```text
@lopsta/settings 0.1.0
Node >= 20
Runtime dependencies: 0
```

## Testbefehl

```text
npm run check
```

## Ergebnis der finalen Quellprüfung

```text
15 Tests
15 erfolgreich
0 fehlgeschlagen
package smoke: ok
```

## Geprüfte Bereiche

1. Defaults ohne Dateierzeugung.
2. Atomisches Schreiben eines Overrides.
3. Schemafehler und unbekannte Properties.
4. Nested Setting Path und Delete zurück zum Default.
5. Reset eines Scopes inklusive Backupentfernung.
6. Backup der letzten gültigen persistenten Revision.
7. Fail-closed Verhalten bei korruptem JSON und Erkennung eines vorhandenen Backups.
8. Ablehnung einer nicht unterstützten `schemaVersion` ohne Migration.
9. Optimistic Concurrency über `expectedRevision`.
10. Writer-Lock bei konkurrierenden Operationen innerhalb eines Prozesses.
11. Subject-Isolation.
12. Windows-, macOS-, Linux/XDG- und Electron-Pfadadapter.
13. Fail-closed Verhalten bei unbekannten JSON-Schema-Keywords.
14. Writer-Lock zwischen unabhängigen Node-Prozessen.
15. Kein Revisionsanstieg bei identischem Write.

## Nicht durch diese Laufzeit geprüft

- reale Windows-ACLs;
- reale macOS-Sandbox-/Entitlement-Konfiguration;
- Electron-End-to-End mit einem echten `app.getPath('userData')`;
- Netzwerkdateisysteme mit abweichender Lock-/Rename-Semantik.

Diese Punkte gehören in die spätere App-Integrations- und Plattformmatrix. Die Kernlogik selbst ist plattformunabhängig getestet; Windowspfade werden mit `path.win32`, POSIX-Pfade mit `path.posix` deterministisch erzeugt.
