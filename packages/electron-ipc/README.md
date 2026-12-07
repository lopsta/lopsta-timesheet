# @lopsta/electron-ipc

`@lopsta/electron-ipc` ist der wiederverwendbare, gehärtete Electron-IPC-Unterbau für Lopsta-Anwendungen. Das Paket abstrahiert die bewährte Ein-Kanal-Architektur aus `core/review.004` und ergänzt sie um einen kontrollierten Main→Renderer-Eventweg.

## Ziele

- genau ein technischer Electron-Kanal: `lopsta:ipc`;
- Renderer→Main über `ipcRenderer.invoke`;
- Main→Renderer über `webContents.send` auf demselben Kanal;
- minimale `contextBridge`;
- kein direktes `ipcRenderer` im Renderer;
- tatsächliche Senderprüfung anhand von `event.sender` und `event.senderFrame.url`;
- registrierte Endpoint- und Eventverträge;
- fail-closed Policies;
- JSON-sichere DTOs, Größen- und Komplexitätsgrenzen;
- keine Electron- oder RII-Fachlogik in Renderer-Controls;
- wiederverwendbar für alle Lopsta-Electron-Anwendungen.

## Installation

```powershell
npm install @lopsta/electron-ipc
```

Electron ist eine optionale Peer Dependency. Das Paket importiert Electron nicht selbst; die App injiziert `ipcMain`, `contextBridge`, `ipcRenderer` und `webContents`. Dadurch bleibt die Kernlogik testbar.

## Main-Prozess

```js
import { ipcMain } from 'electron';
import {
    EndpointRegistry,
    EventRegistry,
    EventPublisher,
    IPC_TYPES,
    LopstaIpcMainRuntime,
    TrustedRendererRegistry
} from '@lopsta/electron-ipc';

const endpoints = new EndpointRegistry();
const events = new EventRegistry();
const trustedRenderers = new TrustedRendererRegistry();

endpoints.register({
    route: 'app.getInfo',
    types: [IPC_TYPES.QUERY],
    validateRequest: payload => payload && Object.keys(payload).length === 0,
    validateResponse: payload => typeof payload?.name === 'string',
    handler: async () => ({ name: 'RII Desktop' })
});

events.register({
    route: 'job.progress',
    validatePayload: payload => Number.isInteger(payload?.current)
});

const ipc = new LopstaIpcMainRuntime({
    ipcMain,
    endpointRegistry: endpoints,
    trustedRenderers
});

ipc.register();

const publisher = new EventPublisher({
    eventRegistry: events,
    trustedRenderers
});
```

## BrowserWindow registrieren

```js
trustedRenderers.register(mainWindow.webContents, {
    allowedOrigins: [
        'app://lopsta',
        'http://localhost:5173'
    ]
});
```

Die Registrierung allein genügt nicht: bei jedem Invoke wird die tatsächliche `senderFrame.url` erneut geprüft; vor jedem Eventversand wird die aktuelle `webContents.getURL()` erneut geprüft. Navigation zu einer nicht autorisierten URL entzieht damit faktisch die IPC-Berechtigung.

Für `file://` gibt es absichtlich keine pauschale Origin-Freigabe. Falls eine bestehende App noch `file://` nutzt, ist eine enge `allowedUrls`- oder `urlPredicate`-Policy erforderlich. Für neue Apps ist ein eigenes sicheres App-Protokoll vorzuziehen.

## Preload

```js
const { contextBridge, ipcRenderer } = require('electron');
const { createLopstaPreloadBridge } = require('@lopsta/electron-ipc/preload');

createLopstaPreloadBridge({
    contextBridge,
    ipcRenderer,
    allowedEventRoutes: [
        'job.progress',
        'job.status',
        'repository.changed'
    ]
});
```

Im Renderer steht danach ausschließlich zur Verfügung:

```js
window.lopsta.ipc.invoke(message)
window.lopsta.ipc.subscribe(route?, callback)
window.lopsta.ipc.unsubscribeAll()
```

Das Electron-Eventobjekt wird bei Subscriptions niemals an den Renderer weitergereicht.

## Renderer→Main

```js
import {
    createRendererRequest,
    IPC_TYPES
} from '@lopsta/electron-ipc';

const response = await window.lopsta.ipc.invoke(
    createRendererRequest({
        route: 'repository.update',
        type: IPC_TYPES.COMMAND,
        payload: {
            repositoryId: '...'
        }
    })
);
```

Die Hülle bleibt kompatibel zum Lopsta-Grundmodell:

```text
META
OPTIONS
PAYLOAD
```

Die fachliche Route steht in:

```text
META.ENDPOINT.ROUTE
```

## Main→Renderer

```js
await publisher.publish(mainWindow.webContents, {
    route: 'job.progress',
    streamId: job.jobId,
    correlationId: job.jobId,
    payload: {
        current: 25,
        total: 100,
        phase: 'download'
    }
});
```

Renderer:

```js
const unsubscribe = window.lopsta.ipc.subscribe(
    'job.progress',
    message => {
        console.log(message.PAYLOAD);
    }
);
```

Bei `streamId` erzeugt `EventPublisher` pro Zielrenderer eine monotone Sequenz:

```text
1, 2, 3, 4, ...
```

## Endpoint-Vertrag

Jeder Endpoint muss mindestens definieren:

```js
{
    route,
    types,
    validateRequest,
    validateResponse,
    handler
}
```

Optional:

```js
authorize(context)
```

`authorize` ist fail-closed: nur `true` erlaubt.

Die Route-/Typ-Kombination ist in der `EndpointRegistry` selbst autoritativ. Dadurch muss eine Lopsta-App nicht dieselbe Route zusätzlich in einer losgelösten Permissions-Tabelle pflegen. Bestehende Apps können ihre zusätzliche `ipc.policy.js` dennoch über `requestPolicy` weiterverwenden.

## Event-Vertrag

```js
{
    route,
    validatePayload,
    authorizeTarget?
}
```

`authorizeTarget` eignet sich beispielsweise dafür, sensible Ereignisse nur an ein bestimmtes Fenster oder einen bestimmten Benutzerkontext zu senden.

## Validierungsadapter

Das Paket erzwingt keine konkrete JSON-Schema-Bibliothek. `validateRequest`, `validateResponse` und `validatePayload` sind Validatorfunktionen. Eine App kann daher vorhandene AJV-Validatoren direkt einhängen:

```js
const validate = ajv.compile(schema);

endpoints.register({
    route: 'repository.get',
    types: [IPC_TYPES.QUERY],
    validateRequest: value => ({
        valid: validate(value),
        errors: validate.errors
    }),
    // ...
});
```

Damit bleiben App-Schemas und Schema-Migrationen außerhalb der Electron-Transportbibliothek.

## Security Defaults

- kein direkter Electron-Import im Renderer;
- kein direktes `ipcRenderer` über `contextBridge`;
- tatsächliche Senderprüfung;
- Zielrendererprüfung auch für Main→Renderer;
- erneute URL-Prüfung nach Navigation;
- Route-/Typ-Allowlist;
- Request-/Response-/Event-Verträge;
- JSON-only DTOs;
- keine Funktionen, Prototypobjekte, `BigInt`, `NaN` oder `Infinity`;
- blockierte Schlüssel `__proto__`, `prototype`, `constructor`;
- maximale Tiefe 32;
- maximale Knotenanzahl 100.000;
- Standard-Nachrichtengröße 8 MiB;
- absolute Bibliotheksgrenze 16 MiB;
- interne Exceptions werden nicht ungefiltert an den Renderer geleakt;
- höchstens 32 Preload-Subscriptions standardmäßig.

## Tool-Host-Integration

`@lopsta/electron-ipc` kennt `@lopsta/tool-host` nicht. Die App verbindet beide Bausteine ausdrücklich:

```js
job.on('progress', progress => {
    publisher.publish(mainWindow.webContents, {
        route: 'job.progress',
        streamId: job.jobId,
        correlationId: job.jobId,
        payload: progress
    });
});
```

Damit bleibt die Abhängigkeit gerichtet:

```text
Renderer
   │
   ▼
@lopsta/electron-ipc
   │
   ▼
Electron Main / Application Services
   │
   ▼
@lopsta/tool-host
   │
   ▼
LTP
```

## Tests

```powershell
npm test
npm run check
```

Siehe `TEST_REPORT.md`.
