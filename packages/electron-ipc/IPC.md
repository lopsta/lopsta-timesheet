# Lopsta Electron IPC v1

## 1. Transport

Technischer Kanal:

```text
lopsta:ipc
```

Renderer→Main:

```text
ipcRenderer.invoke("lopsta:ipc", message)
```

Main→Renderer:

```text
webContents.send("lopsta:ipc", eventMessage)
```

Invoke-Antworten sind Electron-interne Antworten auf den Invoke und erscheinen nicht als Main→Renderer-Eventlistener.

## 2. Envelope

Jede Lopsta-IPC-Nachricht enthält exakt:

```json
{
  "META": {},
  "OPTIONS": {},
  "PAYLOAD": null
}
```

Die Route befindet sich ausschließlich in:

```text
META.ENDPOINT.ROUTE
```

## 3. Request

```json
{
  "META": {
    "IPC": {
      "PROTOCOL": "lopsta-electron-ipc",
      "VERSION": 1
    },
    "ID": "...",
    "TYPE": "QUERY",
    "STATUS": "PENDING",
    "ENDPOINT": {
      "ROUTE": "repository.get"
    },
    "SENDER": {
      "KIND": "renderer"
    }
  },
  "OPTIONS": {},
  "PAYLOAD": {
    "repositoryId": "..."
  }
}
```

Zulässige Renderer-Requesttypen:

```text
QUERY
COMMAND
EVENT
```

`SENDER.KIND` ist lediglich ein Protokollfeld. Es beweist nicht die Identität des Senders.

## 4. Response

```json
{
  "META": {
    "IPC": {
      "PROTOCOL": "lopsta-electron-ipc",
      "VERSION": 1
    },
    "ID": "...",
    "TYPE": "RESPONSE",
    "STATUS": "SUCCESS",
    "ENDPOINT": {
      "ROUTE": "repository.get"
    },
    "SENDER": {
      "KIND": "main"
    },
    "REQUEST_ID": "..."
  },
  "OPTIONS": {},
  "PAYLOAD": {}
}
```

Zulässige Statuswerte:

```text
SUCCESS
REJECTED
ERROR
```

Der Preload prüft Route und `REQUEST_ID` gegen den ursprünglichen Request.

## 5. Rejected Response

```json
{
  "META": {
    "TYPE": "RESPONSE",
    "STATUS": "REJECTED",
    "ENDPOINT": { "ROUTE": "repository.update" },
    "SENDER": { "KIND": "main" },
    "REQUEST_ID": "..."
  },
  "OPTIONS": {},
  "PAYLOAD": {
    "ERROR": {
      "CODE": "IPC_REQUEST_NOT_AUTHORIZED",
      "MESSAGE": "IPC request authorization denied.",
      "DETAILS": null
    }
  }
}
```

Nur `IpcPublicError` darf fachliche Fehlermeldungen bewusst bis zur Renderergrenze transportieren. Unbekannte interne Exceptions werden zu `IPC_INTERNAL_ERROR` normalisiert.

## 6. Main→Renderer Event

```json
{
  "META": {
    "IPC": {
      "PROTOCOL": "lopsta-electron-ipc",
      "VERSION": 1
    },
    "ID": "...",
    "TYPE": "EVENT",
    "STATUS": "PUBLISHED",
    "ENDPOINT": {
      "ROUTE": "job.progress"
    },
    "SENDER": {
      "KIND": "main"
    },
    "EVENT": {
      "STREAM_ID": "job-id",
      "SEQUENCE": 3,
      "CORRELATION_ID": "job-id",
      "OCCURRED_AT": "2026-08-25T13:00:00.000Z"
    }
  },
  "OPTIONS": {},
  "PAYLOAD": {
    "current": 30,
    "total": 100
  }
}
```

`STREAM_ID` ist optional. Ist er vorhanden, vergibt der `EventPublisher` eine pro Zielrenderer und Stream monotone Sequenz.

## 7. Route Grammar

Routen müssen dem Muster entsprechen:

```text
namespace.action
namespace.subnamespace.action
```

Beispiele:

```text
app.getInfo
repository.update
index.status
search.query
job.progress
repository.sourceChanged
```

## 8. JSON Boundary

IPC-Daten sind DTOs. Zugelassen werden nur:

```text
null
boolean
finite number
string
array
plain object
```

Nicht zugelassen werden insbesondere:

```text
Function
Symbol
BigInt
Date als Objekt
Buffer
Map
Set
Custom Class Instances
NaN
Infinity
```

Zeitpunkte werden als ISO-8601-String übertragen, Binärdaten als zuvor autorisierte Referenz und nicht als beliebiges IPC-Objekt.

## 9. Größen

Standard:

```text
8 MiB
```

absolute v1-Grenze:

```text
16 MiB
```

Apps dürfen geringere Grenzen wählen.

## 10. Senderprüfung

Sicherheitsrelevant sind ausschließlich die Main-seitig beobachteten Electron-Objekte:

```text
event.sender.id
event.senderFrame.url
```

Der Sender muss zuvor in `TrustedRendererRegistry` registriert sein. Zusätzlich muss die jeweilige URL die bei dieser Registrierung hinterlegte URL-Policy erfüllen.

## 11. Zielprüfung für Events

Vor einem Eventversand werden geprüft:

```text
webContents registriert?
webContents noch existent?
aktuelle webContents.getURL() autorisiert?
Eventroute registriert?
Payload valide?
authorizeTarget === true, soweit definiert?
```

Erst anschließend wird `webContents.send` ausgeführt.

## 12. Verhältnis zu LTP

Lopsta Electron IPC und Lopsta Tool Protocol sind getrennte Verträge:

```text
Renderer <-> Electron Main     Lopsta Electron IPC
Electron Main <-> CLI Tool     Lopsta Tool Protocol
```

Ein Main-seitiger Application Service übersetzt zwischen beiden Bereichen. LTP-`requestId` und Host-`jobId` dürfen nicht als Electron-Sicherheitsidentitäten missverstanden werden.
