# Technisches Fachkonzept – `@lopsta/electron-ipc` v001

**Stand:** 25. August 2026  
**Status:** implementierte Erstfassung  
**Paket:** `@lopsta/electron-ipc`  
**Version:** `0.1.0`

---

## 1. Zweck

`@lopsta/electron-ipc` stellt die universelle IPC-Infrastruktur für Lopsta-Electron-Anwendungen bereit. Das Paket abstrahiert die in `core/review.004` bewährte Trennung zwischen Renderer, Preload und Main, erhält den einheitlichen technischen Kanal `lopsta:ipc` und ergänzt einen gehärteten Main→Renderer-Eventweg.

Das Paket enthält keine RII-Fachlogik, keine Repositorylogik, keine Settingslogik und keine Tool-Prozesslogik.

## 2. Ausgangslage

`review.004` besitzt bereits:

```text
Renderer
  React / Redux / MUI
        │
        ▼
Preload
  contextBridge
        │
        ▼
Main
  Validierung / Policy / Routing / Services
```

mit:

```text
contextIsolation: true
nodeIntegration: false
sandbox: true
IPC channel: lopsta:ipc
Envelope: META / OPTIONS / PAYLOAD
```

Die bisherige Main-Policy prüft jedoch primär den vom Renderer selbst behaupteten `META.SENDER.KIND`. Für eine Desktop-Anwendung mit externen Tools, Dateirechten und destruktiven Repositoryoperationen genügt dies nicht als Senderauthentisierung.

Daneben fehlte ein universeller Main→Renderer-Mechanismus für langlaufende Prozesse.

## 3. Zielbild

```text
Renderer
  │
  │ window.lopsta.ipc.invoke(...)
  │ window.lopsta.ipc.subscribe(...)
  ▼
Preload
  @lopsta/electron-ipc/preload
  │
  │ genau ein Kanal: lopsta:ipc
  ▼
Main
  @lopsta/electron-ipc
  ├── TrustedRendererRegistry
  ├── EndpointRegistry
  ├── EventRegistry
  ├── LopstaIpcMainRuntime
  └── EventPublisher
        │
        ▼
Application Services
        │
        ├── @lopsta/tool-host
        ├── @lopsta/settings
        └── Domain Services
```

## 4. Architekturgrundsätze

1. Es existiert genau ein technischer IPC-Kanal.
2. Fachlichkeit wird durch Routen und Verträge unterschieden, nicht durch zusätzliche Electron-Kanäle.
3. Rendererangaben über die eigene Identität sind nicht vertrauenswürdig.
4. Sender und Eventtargets werden Main-seitig anhand realer Electron-Objekte geprüft.
5. Alle App-Endpoints sind explizit registriert.
6. Alle Main→Renderer-Events sind explizit registriert.
7. Request-, Response- und Eventdaten sind JSON-sichere DTOs.
8. Policies sind fail-closed.
9. Der Preload exponiert keine rohe Electron-API.
10. Fachliche Services bleiben außerhalb des IPC-Pakets.

## 5. Paketgrenze

`@lopsta/electron-ipc` ist zuständig für:

```text
IPC Envelope
Message validation
Message size/complexity protection
Endpoint registry
Event registry
Trusted renderer registry
Main invoke handler
Main event publisher
Preload bridge
Error boundary
Correlation
Event sequencing
```

Nicht zuständig ist das Paket für:

```text
Tool process lifecycle
LTP
Repository permissions
User permissions
Filesystem authorization
Settings
Redux
UI
Business rules
```

## 6. Technischer Kanal

Verbindlich:

```text
lopsta:ipc
```

Renderer→Main:

```js
ipcRenderer.invoke('lopsta:ipc', message)
```

Main→Renderer:

```js
webContents.send('lopsta:ipc', eventMessage)
```

Damit entsteht kein zweites technisches Eventprotokoll.

## 7. Message Envelope

Verbindlich bleiben exakt drei Rootfelder:

```text
META
OPTIONS
PAYLOAD
```

Die fachliche Route steht in:

```text
META.ENDPOINT.ROUTE
```

## 8. Requesttypen

Zulässig sind:

```text
QUERY
COMMAND
EVENT
```

mit:

```text
STATUS = PENDING
SENDER.KIND = renderer
```

`SENDER.KIND` ist reine Protokollsemantik und keine Autorisierung.

## 9. Responses

Responses besitzen:

```text
TYPE = RESPONSE
SENDER.KIND = main
STATUS = SUCCESS | REJECTED | ERROR
REQUEST_ID = Request META.ID
```

Der Preload prüft vor Rückgabe an den Renderer mindestens:

```text
Envelope
Response-Typ
Response-Status
Main-Senderclaim
Route
REQUEST_ID-Korrelation
```

## 10. Events

Main→Renderer-Events besitzen:

```text
TYPE = EVENT
STATUS = PUBLISHED
SENDER.KIND = main
```

und optional:

```text
STREAM_ID
SEQUENCE
CORRELATION_ID
OCCURRED_AT
```

## 11. Eventsequenzen

Bei einem `streamId` erzeugt `EventPublisher` eine monotone Sequenz pro:

```text
webContents.id + streamId
```

Dadurch kollidieren zwei Fenster oder zwei Jobs nicht miteinander.

## 12. Trusted Renderer

Jedes privilegierte Lopsta-Fenster muss explizit registriert werden:

```js
trustedRenderers.register(webContents, policy)
```

Die Registry bindet:

```text
konkretes webContents-Objekt
webContents.id
URL-Policy
```

## 13. Incoming Sender Validation

Bei jedem Invoke wird geprüft:

```text
event.sender vorhanden?
event.sender.id registriert?
Objektidentität entspricht registriertem webContents?
event.senderFrame vorhanden?
senderFrame.url parsebar?
URL durch Policy erlaubt?
```

Damit reicht weder ein gefälschtes `SENDER.KIND` noch ein gleichnamiger IPC-Aufruf aus einem fremden Frame.

## 14. Outgoing Target Validation

Bei jedem Event wird erneut geprüft:

```text
Target registriert?
Target nicht zerstört?
aktuelle webContents.getURL() autorisiert?
```

Eine spätere Navigation zu einer fremden Seite entzieht dadurch automatisch die Eventzustellung.

## 15. URL-Policies

Unterstützt werden:

```text
allowedOrigins
allowedUrls
urlPredicate
```

`allowedOrigins` eignet sich für beispielsweise:

```text
http://localhost:5173
app://lopsta
```

`allowedUrls` eignet sich für exakt gebundene URLs.

`urlPredicate` ist der kontrollierte Escape Hatch für komplexe Apps.

Eine pauschale `file://`-Freigabe wird nicht angeboten.

## 16. Endpoint Registry

Ein Endpoint registriert:

```text
route
types
validateRequest
validateResponse
handler
authorize? 
```

Die Registry ist die autoritative Quelle für die fachliche Route-/Typ-Zulässigkeit.

## 17. Verhältnis zur bestehenden `ipc.policy.js`

Die bisherige Route-/Typ-Tabelle wird durch die Endpointdefinition redundant. Eine doppelte Pflege birgt Driftgefahr.

Bestehende Apps können `ipc.policy.js` kurzfristig als `requestPolicy` weiterverwenden. Dauerhaft sollte `requestPolicy` nur zusätzliche App-Sicherheitsregeln enthalten, die nicht bereits aus Endpointdefinitionen folgen.

## 18. Schemaarchitektur

Das Paket enthält bewusst keine eigene AJV-Instanz und keine zweite zentrale App-Schemaquelle.

Stattdessen erwartet es Validatorfunktionen:

```text
validateRequest(value, context)
validateResponse(value, context)
validatePayload(value, context)
```

Damit können bestehende App-Schemas und AJV-Registries unverändert verwendet werden.

## 19. Validatorergebnis

Akzeptiert wird:

```js
true
{ valid: true }
```

Abgelehnt werden:

```js
false
{ valid: false, errors: [...] }
throw
```

Ein `throw` im Validator wird als Vertragsverletzung behandelt, nicht als Freigabe.

## 20. Endpoint Authorization

Ein Endpoint kann zusätzlich definieren:

```js
authorize(context)
```

Nur exaktes `true` autorisiert.

Beispiel für RII Desktop:

```text
repositoryId gebunden?
aktiver Benutzer berechtigt?
Repository nicht gesperrt?
Operation entspricht aktuellem Confirmation Token?
```

Diese Regeln bleiben App-fachlich und werden nicht im IPC-Paket implementiert.

## 21. Global Request Policy

`LopstaIpcMainRuntime` unterstützt zusätzlich:

```js
requestPolicy(context)
```

Auch diese Policy ist fail-closed.

## 22. Event Registry

Ein Event registriert:

```text
route
validatePayload
authorizeTarget?
```

Unregistrierte Main→Renderer-Events dürfen nicht publiziert werden.

## 23. Event Target Authorization

`authorizeTarget` kann beispielsweise sicherstellen, dass:

```text
Job gehört zu diesem Fenster
Repository ist diesem Benutzerkontext zugeordnet
Event enthält keine Daten für ein anderes Fenster
```

## 24. Preload API

Exponiert werden nur:

```js
window.lopsta.ipc.invoke(message)
window.lopsta.ipc.subscribe(route?, listener)
window.lopsta.ipc.unsubscribeAll()
```

Nicht exponiert werden:

```text
ipcRenderer
IpcRendererEvent
send(channel,...)
on(channel,...)
removeListener(channel,...)
Electron objects
```

## 25. Callback-Härtung

Intern:

```js
ipcRenderer.on(channel, (_electronEvent, message) => {
    listener(message);
});
```

Das erste Electron-Argument wird bewusst verworfen.

## 26. Preload Event Allowlist

Eine App kann im Preload festlegen:

```js
allowedEventRoutes: [
    'job.progress',
    'job.status'
]
```

Andere Eventrouten werden verworfen beziehungsweise können nicht explizit abonniert werden.

Diese Allowlist ersetzt nicht die Main-seitige Zielautorisierung; sie ist zusätzliche Defense in Depth.

## 27. Subscription Limit

Standardmäßig maximal:

```text
32
```

gleichzeitige Subscriptions pro Preload-Instanz.

Maximal konfigurierbar:

```text
256
```

## 28. JSON-Grenze

Erlaubt sind ausschließlich JSON-sichere Werte.

Nicht erlaubt sind insbesondere Klasseninstanzen, Node-/Electron-Objekte und Spezialtypen.

## 29. Prototype-Pollution-Härtung

Verbotene Schlüssel:

```text
__proto__
prototype
constructor
```

## 30. Komplexitätsgrenzen

Standard:

```text
maxDepth = 32
maxNodes = 100000
```

## 31. Größenlimits

Standard:

```text
8 MiB
```

Absolute v1-Grenze:

```text
16 MiB
```

Apps dürfen kleinere Grenzwerte konfigurieren.

## 32. Fehlergrenze

Interne Fehler werden normalisiert zu:

```text
IPC_INTERNAL_ERROR
IPC operation failed.
```

Nur `IpcPublicError` ist für bewusst an den Renderer freizugebende fachliche Fehlermeldungen vorgesehen.

## 33. Security Errors

Sender-/Targetfehler werden ohne interne Details nach außen gegeben.

Insbesondere werden nicht automatisch übertragen:

```text
lokale Pfade
Stacktraces
Tokens
Electron-Objekte
WebContents-Metadaten
```

## 34. Logger

Die Runtime kann einen Main-seitigen Logger erhalten. Der Logger bekommt das interne Errorobjekt, aber dessen Ausgabe ist nicht Bestandteil des IPC-Vertrags.

Loggerfehler dürfen den IPC-Pfad nicht beeinflussen.

## 35. Lebenszyklus Main Handler

```text
new LopstaIpcMainRuntime(...)
        │
        ▼
register()
        │
        ▼
ipcMain.handle(lopsta:ipc)
        │
        ▼
dispose()
        │
        ▼
ipcMain.removeHandler(lopsta:ipc)
```

Mehrfaches `register()` ist idempotent auf Runtime-Ebene.

## 36. Verhältnis zu `@lopsta/tool-host`

Es besteht keine direkte Paketabhängigkeit.

RII Desktop verbindet beide in Main:

```text
ToolJob progress
      │
      ▼
Application Job Service
      │
      ▼
EventPublisher
      │
      ▼
job.progress
```

## 37. Jobidentität

Der IPC-Eventstream kann `jobId` als:

```text
STREAM_ID
CORRELATION_ID
```

verwenden. Diese ID ist Anwendungssemantik, nicht Teil des Electron-Sicherheitsmodells.

## 38. Redux

Der Eventkanal transportiert Ereignisse. Redux darf daraus UI-State ableiten.

Main bleibt für privilegierte Zustände autoritativ. Ein Redux-State darf keine Main-Berechtigung ersetzen.

## 39. Rohlogs

Technische Tool-Logs sollen nicht ungefiltert als globale Live-Events an Renderer gestreamt werden. Strukturierte Jobstatus- und Progressdaten sind vorzuziehen. Logabruf kann als eigener Query-Endpoint modelliert werden.

## 40. Einbindung in `review.004`

Die bestehende `window.lopsta.ipc.invoke(message)`-Form bleibt erhalten.

Die Preload-Implementierung wird durch `createLopstaPreloadBridge` ersetzt.

## 41. Bestehende Endpointordner

Das Fünf-Dateien-Muster kann bleiben:

```text
contract.js
contract.json
endpoint.js
ipc.js
service.js
```

Die registrierbare Endpointdefinition entsteht aus `ipc.js`/`contract.js`.

## 42. Bestehende AJV-Schema-Registry

Sie wird nicht dupliziert. Ihre kompilierten Funktionen werden an den Endpointvertrag übergeben.

## 43. Route-/Policy-Drift

Ziel ist, Route und zulässige Typen nur noch einmal zu deklarieren. Zusätzliche Policylogik bleibt separat, soweit sie tatsächlich eine andere Dimension betrifft.

## 44. Keine Legacy-Schicht

Die Erstimplementierung enthält keine automatische Kompatibilität für alte Parallelkanäle oder frühere IPC-Protokolle.

Eine spätere Legacyunterstützung erfolgt nur auf ausdrückliche Anforderung.

## 45. Electron-Sicherheitskonfiguration

Das Paket setzt voraus:

```text
contextIsolation: true
nodeIntegration: false
sandbox: true
```

Es übernimmt nicht BrowserWindow-Erzeugung, Navigation Policy, CSP, Permission Handler oder Electron Fuses.

## 46. Custom Protocol

Für neue Produktionsanwendungen soll ein kontrolliertes eigenes App-Protokoll vorgesehen werden. Eine pauschale Freigabe von `file://` ist nicht Bestandteil dieses Pakets.

## 47. Destruktive Operationen

Das Paket darf niemals aus einem Rendererpfad automatisch eine Dateiberechtigung ableiten. Destruktive Fachoperationen werden über Main-seitige Kontexte und Bestätigungstoken abgesichert.

## 48. Eventbroadcast

`broadcast()` ist nur ein Convenience-Mechanismus über eine vom Main bereits ausgewählte Liste von `webContents`. Für jedes Ziel laufen sämtliche Target- und Eventprüfungen erneut.

## 49. Navigation

Die Registrierung eines Fensters ist keine dauerhafte Blankovollmacht. Jede eingehende und ausgehende Kommunikation prüft die aktuelle Frame-/Seiten-URL.

## 50. Destroyed Windows

`TrustedRendererRegistry` entfernt registrierte `webContents` beim `destroyed`-Event automatisch.

## 51. API-Oberfläche

Main:

```text
EndpointRegistry
EventRegistry
TrustedRendererRegistry
LopstaIpcMainRuntime
EventPublisher
createRendererRequest
Message factories/validators
Error classes
```

Preload:

```text
createLopstaPreloadBridge
```

## 52. Abhängigkeiten

Runtime Dependencies:

```text
keine
```

Electron:

```text
optionale Peer Dependency
```

Die App besitzt Electron bereits selbst.

## 53. Node-Version

```text
Node >= 20
```

## 54. Modulmodell

Main/Shared:

```text
ESM
```

Preload:

```text
CommonJS
```

Dies entspricht der verbreiteten Electron-Konstellation eines `preload.cjs` bei ESM-Anwendungen.

## 55. Testbarkeit

Elektron-Objekte werden injiziert. Daher kann die komplette Policy-, Routing- und Eventlogik mit Fakes getestet werden, ohne im Unit-Test ein echtes BrowserWindow zu starten.

## 56. Unit-Testschwerpunkte

Verbindlich getestet werden insbesondere:

```text
Trusted sender
Untrusted frame
Unknown webContents
Endpoint type
Request contract
Response contract
Internal error sanitization
Public errors
Global policy
Endpoint policy
JSON boundary
Event contract
Event sequence
Navigation invalidation
Event target policy
Preload wrapper
Response correlation
Event allowlist
Subscription cleanup
Destroyed target cleanup
```

## 57. Integrationsprüfung

Zusätzlich wird das gepackte NPM-Artefakt in einem frischen Projekt installiert und über seine öffentlichen ESM- und CJS-Exports geladen.

## 58. Architekturentscheidung: kein zweiter Eventkanal

Verworfen wird:

```text
lopsta:ipc
lopsta:events
rii:progress
search:events
```

Verbindlich ist:

```text
lopsta:ipc
```

für beide Richtungen.

## 59. Architekturentscheidung: Main kontrolliert Empfänger

Eine Eventsubscription im Renderer ist keine Berechtigung. Die Berechtigung entsteht ausschließlich dadurch, dass Main ein konkretes registriertes `webContents` als Ziel auswählt und autorisiert.

## 60. Architekturentscheidung: kein rohes Electron Event

Das `IpcRendererEvent` wird nicht durch `contextBridge` gereicht.

## 61. Architekturentscheidung: keine eigene Domain-Schema-Engine

`@lopsta/electron-ipc` bleibt Transport-/Security-Infrastruktur. App- und Domain-Schemas bleiben bei den jeweiligen Apps/Paketen.

## 62. Architekturentscheidung: JSON-only

Auch wenn Electrons Structured Clone weitere Typen transportieren könnte, begrenzt Lopsta IPC die Daten absichtlich auf JSON-sichere DTOs. Das verbessert Determinismus, Logging, Tests und Schemafähigkeit.

## 63. RII Desktop – erste Eventrouten

Für die spätere App werden voraussichtlich benötigt:

```text
job.progress
job.status
job.warning
repository.sourceChanged
index.stateChanged
```

Die endgültigen Payloadschemas gehören zum RII-Desktop-/Job-Fachkonzept, nicht zu diesem Paket.

## 64. RII Desktop – erste Endpointrouten

Das Paket legt keine RII-Routen fest. Die in Fachkonzept v003 beschriebenen `repository.*`, `index.*`, `search.*`, `playlist.*` und `job.*`-Routen werden app-seitig registriert.

## 65. Fehlercodes – Kern

Beispiele:

```text
IPC_SENDER_NOT_TRUSTED
IPC_EVENT_TARGET_NOT_TRUSTED
IPC_ROUTE_NOT_FOUND
IPC_TYPE_NOT_PERMITTED
IPC_REQUEST_NOT_AUTHORIZED
IPC_ENDPOINT_NOT_AUTHORIZED
IPC_REQUEST_CONTRACT_INVALID
IPC_RESPONSE_CONTRACT_INVALID
IPC_EVENT_CONTRACT_INVALID
IPC_MESSAGE_TOO_LARGE
IPC_JSON_TOO_COMPLEX
IPC_INTERNAL_ERROR
```

## 66. Determinismus

Routen, Status, Typen und Envelope sind fest definiert. IDs sind Korrelationselemente. Eventsequenzen sind pro Stream deterministisch monoton.

## 67. Ausblick

Nach Abschluss von `@lopsta/electron-ipc` folgt in der Infrastrukturreihenfolge `@lopsta/settings`. Erst danach sollte die RII-Domäne mit `@lopsta/rii-repository` an LTP adaptiert werden.

## 68. Abnahmekriterien

v001 gilt als abgeschlossen, wenn:

1. Invoke auf `lopsta:ipc` funktioniert;
2. Main→Renderer Events auf demselben Kanal funktionieren;
3. Preload kein `ipcRenderer` exponiert;
4. Electron-Eventargumente nicht geleakt werden;
5. SenderFrame geprüft wird;
6. Eventtarget erneut geprüft wird;
7. Endpoint- und Eventverträge fail-closed sind;
8. interne Exceptions nicht geleakt werden;
9. Navigation die Berechtigung wirksam beendet;
10. Tests und Fresh-install-Test erfolgreich sind.

## 69. Ergebnis

Mit `@lopsta/electron-ipc` entsteht nach `@lopsta/tool-protocol`, `@lopsta/tool-sdk` und `@lopsta/tool-host` der vierte universelle Infrastrukturbaustein. Die bisherige Ein-Kanal-Architektur wird erhalten, der fehlende bidirektionale Eventpfad wird ergänzt und die Sender-/Targetprüfung auf eine Main-seitig belastbare Grundlage gestellt.
