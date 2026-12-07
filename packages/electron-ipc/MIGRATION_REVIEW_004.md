# Migration aus `core/review.004`

## Ausgangspunkt

`review.004` besitzt bereits wesentliche richtige Architekturentscheidungen:

```text
Renderer ohne direkten Node-/FS-Zugriff
contextIsolation: true
nodeIntegration: false
sandbox: true
technischer Kanal lopsta:ipc
Envelope META / OPTIONS / PAYLOAD
Main-seitige Validierung / Policy / Routing / Services
```

Die Migration zu `@lopsta/electron-ipc` soll diese Struktur nicht ersetzen, sondern zentralisieren und härten.

## 1. Preload

Bisher:

```js
contextBridge.exposeInMainWorld('lopsta', {
    ipc: {
        invoke(message) {
            return ipcRenderer.invoke('lopsta:ipc', message);
        }
    }
});
```

Neu:

```js
const { createLopstaPreloadBridge } = require('@lopsta/electron-ipc/preload');

createLopstaPreloadBridge({
    contextBridge,
    ipcRenderer,
    allowedEventRoutes: [
        'job.progress',
        'job.status'
    ]
});
```

Die bestehende Renderer-API `window.lopsta.ipc.invoke(message)` bleibt erhalten. Hinzu kommt `subscribe`.

## 2. Senderprüfung

Die bisherige Policy prüft den behaupteten Wert:

```text
META.SENDER.KIND === renderer
```

Diese Prüfung bleibt als Protokollvalidierung möglich, ist aber nicht mehr sicherheitsentscheidend.

Neu muss jedes App-Fenster Main-seitig registriert werden:

```js
trustedRenderers.register(mainWindow.webContents, {
    allowedOrigins: ['app://lopsta']
});
```

## 3. Main Handler

Bisher:

```text
ipcMain.handle
  -> validateIncomingIpcMessage
  -> assertIpcPermission
  -> dispatchIpcMessage
```

Neu:

```text
LopstaIpcMainRuntime
  -> Envelope / JSON / Size Validation
  -> TrustedRendererRegistry
  -> requestPolicy
  -> EndpointRegistry
  -> Request Contract
  -> Endpoint authorize
  -> handler/dispatcher
  -> Response Contract
  -> Response Envelope
```

## 4. Endpoint-Fünf-Dateien-Muster

Das Muster

```text
contract.js
contract.json
endpoint.js
ipc.js
service.js
```

kann vollständig erhalten bleiben.

`ipc.js` registriert seinen Endpoint lediglich in einer zentralen `EndpointRegistry` oder liefert eine Registrierungsdefinition an die App-Registry.

Beispiel:

```js
export function createRegistration({ validateRequest, validateResponse, service }) {
    return {
        route: 'settings.getAppSettings',
        types: ['QUERY'],
        validateRequest,
        validateResponse,
        handler: ({ message }) => service.get(message.PAYLOAD)
    };
}
```

## 5. Bestehende AJV-Schemas

Sie bleiben erhalten. Ihre kompilierten Validatoren werden an `validateRequest` und `validateResponse` adaptiert. `@lopsta/electron-ipc` führt bewusst keine zweite JSON-Schema-Registry ein.

## 6. `ipc.policy.js`

Kurzfristig kann die bestehende Policy als `requestPolicy` weiterverwendet werden. Mittelfristig soll die reine Route-/Typ-Matrix nicht doppelt gepflegt werden, weil diese Information bereits in der `EndpointRegistry` liegt.

App-spezifische Sicherheitsregeln bleiben als Policy bestehen, zum Beispiel:

```text
aktiver Benutzer
Repositorybindung
Dateikontext
Lizenzzustand
Destructive-operation token
```

## 7. Main→Renderer

Neu wird der `EventPublisher` eingebaut. Fachliche Eventrouten werden in `EventRegistry` registriert.

Für RII Desktop insbesondere:

```text
job.progress
job.status
job.warning
repository.sourceChanged
index.stateChanged
```

Der Renderer darf daraus Redux-Actions ableiten. Der Eventkanal ersetzt keine Main-seitige fachliche Autorität.

## 8. Keine zweite IPC-Architektur

Nicht zulässig sind zusätzliche technische Kanäle wie:

```text
rii:job-progress
rii:repository-update
search:events
```

Alle Fachereignisse laufen als strukturierte Events über `lopsta:ipc`.
