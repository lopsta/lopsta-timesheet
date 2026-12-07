# @lopsta/settings v001

`@lopsta/settings` ist die universelle Node-seitige Settingspersistenz für Lopsta-Anwendungen. Das Paket enthält keine RII- oder UI-Fachlogik. Anwendungen liefern ihre Scopes, JSON-Schemas und Defaults selbst.

## Grundsätze

- kein direkter Renderer-Einsatz;
- Plattformpfade zentral im Paket;
- ein versionierter Settings-Envelope je Scope bzw. Subject;
- persistiert werden Overrides, Defaults bleiben im Anwendungscode;
- JSON-Schema-Validierung fail-closed;
- atomische Ersetzung im selben Verzeichnis;
- Writer-Lock für konkurrierende Prozesse;
- optionale `.bak` der letzten gültigen persistenten Revision;
- keine automatische Backup-Wiederherstellung;
- keine Legacy- oder Migrationslogik in v1;
- `schemaVersion` ist vorbereitet, andere Versionen führen zu `SETTINGS_UNSUPPORTED_VERSION`;
- keine Geheimnisverwaltung oder Verschlüsselung.

## Installation

```powershell
npm install @lopsta/settings
```

## Electron

Electron ermittelt den kanonischen User-Data-Pfad. Das Paket hängt nicht von Electron ab:

```js
const provider = createElectronSettingsPathProvider({
  userDataPath: app.getPath('userData')
});
```

Gespeichert wird darunter in `settings/`.

## Node

```js
const provider = createNodeSettingsPathProvider({
  appId: 'rii-desktop'
});
```

Standardpfade:

```text
Windows  %APPDATA%\Lopsta\<appId>\settings
macOS    ~/Library/Application Support/Lopsta/<appId>/settings
Linux    ${XDG_CONFIG_HOME:-~/.config}/lopsta/<appId>/settings
```

## Store

```js
const store = createSettingsStore({
  pathProvider: provider,
  scopes: {
    ui: {
      schema: uiSchema,
      schemaVersion: 1,
      defaults: {
        searchPageSize: 25,
        highlightSearchTerms: true
      }
    }
  }
});
```

## API

```js
await store.readScope('ui');
await store.getValue('ui', 'searchPageSize');
await store.setValue('ui', 'searchPageSize', 50);
await store.setValue('ui', ['reader', 'drawerOpen'], true);
await store.deleteValue('ui', 'searchPageSize');
await store.patchScope('ui', { searchPageSize: 100 });
await store.replaceScope('ui', { searchPageSize: 25, highlightSearchTerms: false });
await store.resetScope('ui');
await store.readBackup('ui');
```

`setValue`, `deleteValue`, `patchScope`, `replaceScope` und `resetScope` akzeptieren optional `expectedRevision` zur optimistic concurrency.

## Subject-spezifische Settings

```js
await store.setValue('user', 'foo', true, {
  subjectId: 'user-17'
});
```

Dies erzeugt einen getrennten persistenten Datensatz für dieses Subject. `subjectId` ist eine Storage-ID und kein Anzeigename.

## Dateiformat

```json
{
  "format": "lopsta-settings",
  "formatVersion": 1,
  "scope": "ui",
  "subjectId": null,
  "schemaId": "lopsta://settings/rii-desktop/ui/v1",
  "schemaVersion": 1,
  "revision": 4,
  "updatedAt": "2026-08-25T12:00:00.000Z",
  "overrides": {
    "searchPageSize": 50
  }
}
```

Die effektiven Werte werden als `defaults + overrides` berechnet und vor Rückgabe bzw. Persistenz validiert.

Weitere Einzelheiten: `SETTINGS.md`, `SECURITY.md`, `TEST_REPORT.md`.
