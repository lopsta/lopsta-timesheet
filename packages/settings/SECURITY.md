# Security – @lopsta/settings v001

## Trust Boundary

Das Paket ist Main-/Node-Infrastruktur. Ein Electron-Renderer darf es nicht importieren und keine Dateipfade bestimmen. Rendererzugriffe erfolgen über autorisierte App-Endpunkte, beispielsweise mit `@lopsta/electron-ipc`.

## Pfade

`appId`, `vendor`, `scope` und `subjectId` werden als sichere Storage-Identifier validiert. Pfadseparatoren und Traversalbestandteile sind dadurch ausgeschlossen. Electron übergibt ausschließlich einen Main-seitig gewonnenen absoluten `userDataPath`.

## Dateiberechtigungen

Auf POSIX-Systemen werden Settingsverzeichnisse nach Möglichkeit auf `0700`, Dateien und Locks auf `0600` gesetzt. Unter Windows sind POSIX-Modi keine ACL-Sicherheitsgarantie; das Paket verändert in v1 keine Windows-ACLs.

## Secrets

Settings sind nicht verschlüsselt. Passwörter, OAuth-Tokens, private Schlüssel oder vergleichbare Secrets gehören nicht in `@lopsta/settings`; dafür ist ein OS-Keychain-/Credential-Store erforderlich.

## JSON Safety

Persistierte Werte müssen reine JSON-Daten sein. `NaN`, `Infinity`, `BigInt`, Funktionen, Klasseninstanzen und die Schlüssel `__proto__`, `prototype`, `constructor` werden verworfen.

## Corruption

Korruption wird nicht still repariert. Eine Backup-Datei wird nicht automatisch eingespielt. Die App entscheidet über eine gegebenenfalls sichtbare Wiederherstellungsaktion.

## Migration

v1 führt keine Legacy-/Migrationslogik aus. Eine unbekannte `schemaVersion` wird fail-closed abgewiesen.
