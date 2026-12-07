# Technisches Fachkonzept – `@lopsta/mcp` v001

**Paket:** `@lopsta/mcp`  
**Version:** `0.1.0`  
**CLI:** `lopsta-mcp`  
**Stand:** 25. August 2026  
**MCP-Protokoll:** `2026-07-28`  
**Node.js:** `>= 22.12.0`  
**Technologie:** JavaScript, ESM, stdio, JSON-RPC 2.0

---

## 1. Zweck

`@lopsta/mcp` ist der einzige MCP-Server der Lopsta-Architektur. Er stellt bereits vorhandene Lopsta-Funktionen für MCP-Clients bereit, ohne deren Fachlogik oder maschinenlesbare Domainverträge neu zu definieren.

Der Server ist Adapter und Policy-Grenze, nicht RII-Domainservice.

```text
MCP Client
    ↓
@lopsta/mcp
    ↓
Provider Registry
    ├── RiiSearchProvider
    ├── RiiRepositoryProvider
    └── WorkspaceProvider
           ↓
    @lopsta/tool-host / Workspace API
           ↓
          LTP
           ↓
@lopsta/rii-search / @lopsta/rii-repository
```

## 2. Verbindliche Architekturregel

Die fachliche Semantik wird nicht in MCP dupliziert.

Für RII-Repository- und Search-Operationen gilt:

```text
Domain-Paket
  besitzt Request-/Response-Schema
        ↓
LTP Manifest
  veröffentlicht exakt dieses Schema
        ↓
@lopsta/mcp
  leitet MCP-Toolschema daraus ab
```

MCP darf insbesondere keine zweite Definition von `search.query@1`, `repository.inspect@1` oder `decision.get@1` enthalten.

## 3. MCP-Protokollstand

v001 unterstützt ausschließlich MCP `2026-07-28` für den implementierten stdio-Tools-Subset.

Die Revision 2026-07-28 verwendet einen stateless Core. Der frühere `initialize`/`initialized`-Handshake ist nicht Bestandteil des modernen Pfades. Eine optionale Capability-Ermittlung erfolgt über `server/discover`. Moderne Requests tragen ihre Protokollinformationen requestbezogen in `_meta`.

Es gibt in v001 keine Legacy-Kompatibilität zum alten Handshake.

## 4. Unterstützte MCP-Methoden

```text
server/discover
tools/list
tools/call
notifications/cancelled
```

Nicht implementiert sind unter anderem:

```text
initialize
initialized
prompts/*
resources/*
roots/*
sampling/*
logging/*
tasks/*
HTTP transport
SSE transport
```

Die Beschränkung ist bewusst. v001 benötigt ausschließlich lokale Tools über stdio.

## 5. JSON-RPC

Transportiert werden JSON-RPC-2.0-Nachrichten, jeweils als eine UTF-8-JSON-Zeile.

Anfrage:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

## 6. Moderne Request-Metadaten

Außer bei `server/discover` verlangt v001:

```text
params._meta["io.modelcontextprotocol/protocolVersion"]
params._meta["io.modelcontextprotocol/clientCapabilities"]
```

Optional wird akzeptiert:

```text
params._meta["io.modelcontextprotocol/clientInfo"]
```

`clientInfo` ist Diagnoseinformation und keine Autorisierung.

Eine andere Protokollversion führt zu JSON-RPC-Code:

```text
-32022
```

## 7. Discovery

`server/discover` liefert unter anderem:

```text
supportedVersions = ["2026-07-28"]
capabilities.tools
instructions
resultType = "complete"
ttlMs = 0
cacheScope = "private"
```

`ttlMs = 0` verhindert in v001 eine über den konkreten Prozesszustand hinausgehende Annahme über die Gültigkeit der Toolliste.

## 8. Toolkatalog

v001 stellt zwölf Tools bereit.

### 8.1 RII Search

```text
rii_search_status
rii_search_query
rii_search_decision_get
```

Zuordnung:

```text
rii_search_status       -> search.status@1
rii_search_query        -> search.query@1
rii_search_decision_get -> search.decision.get@1
```

### 8.2 RII Repository

```text
rii_repository_inspect
rii_repository_status
rii_repository_check
rii_repository_source_fingerprint
rii_repository_decision_find
rii_repository_decision_get
```

Zuordnung:

```text
repository.inspect@1
repository.status@1
repository.check@1
repository.sourceFingerprint@1
decision.find@1
decision.get@1
```

### 8.3 Workspace

```text
workspace_repository_info
workspace_playlists_list
workspace_playlist_get
```

Diese drei Operationen verwenden die read-only API von `@lopsta/repository-workspace`.

## 9. Keine mutierenden MCP-Operationen in v001

RII-MCP v001 ist read-only.

Nicht exponiert werden insbesondere:

```text
repository.init
repository.update
repository.verify
repository.rebuildIndex
repository.exportCopy
repository.exportZip
search.index.build
search.index.update
search.index.verify
Playlist create/update/delete
```

Auch wenn eine mutierende LTP-Operation versehentlich in eine Mapping-Tabelle aufgenommen würde, verweigert der generische `LtpProvider` sie fail-closed, solange das Mapping nicht ausdrücklich `allowMutating: true` setzt. In v001 existiert kein solches Mapping.

## 10. `repository.check` als Sonderfall

`rii_repository_check` ist nichtmutierend, kann aber das offizielle RII-Netzwerk abfragen. Daher wird es mit:

```text
readOnlyHint = true
openWorldHint = true
```

veröffentlicht.

Alle anderen initialen RII-/Workspace-Tools verwenden `openWorldHint = false`, sofern ihre LTP-Semantik keinen externen Zugriff benötigt.

## 11. Binding statt Root

MCP akzeptiert niemals einen vom Modell gelieferten Repository-Root.

Der LTP-Vertrag kann beispielsweise enthalten:

```json
{
  "root": { "type": "string" },
  "query": { "type": "string" }
}
```

Der MCP-Vertrag wird zur Laufzeit daraus abgeleitet:

```json
{
  "bindingId": { "type": "string" },
  "query": { "type": "string" }
}
```

`root` wird aus dem MCP-Eingabeschema entfernt.

## 12. Sichere Root-Auflösung

Vor einem LTP-Aufruf:

```text
bindingId
   ↓
@lopsta/repository-registry.resolveBinding()
   ↓
Live-Prüfung
   ↓
AVAILABLE?
   ↓
repositoryType == "rii"?
   ↓
canonicalRootPath
   ↓
LTP request.root
```

Der Root kommt damit ausschließlich aus der Main-/Server-seitigen Registry.

## 13. Registryzustand

Ein Binding muss live den Zustand:

```text
AVAILABLE
```

haben.

`MISSING`, `INVALID` und `UNSUPPORTED` werden nicht an das Domain-Tool durchgereicht.

Die persistierte letzte Availability ist kein Sicherheitsnachweis; maßgeblich ist die aktuelle Registry-Auflösung.

## 14. Repositorytyp

Die initialen RII-Provider akzeptieren nur:

```text
repositoryType = "rii"
formatVersion = "002-4"
```

Die Compatibility Policy liegt bei der Registry-Konfiguration und nicht in den RII-Toolschema-Kopien des MCP-Servers.

## 15. LTP-Schemaableitung

`LtpProvider.initialize()` ruft für das registrierte Tool `ToolHost.describe()` auf.

Aus dem Manifest werden verwendet:

```text
operation descriptor
requestSchemaId
responseSchemaId
schemas
mutating
```

Der MCP-Provider kopiert die RII-Domain-Schemas nicht in sein Paket.

## 16. Output-Schema

Das `outputSchema` eines RII-MCP-Tools ist exakt das vom LTP-Manifest referenzierte Response-Schema der jeweiligen Operation.

Damit bleibt beispielsweise die Response von `search.query@1` in:

```text
@lopsta/rii-search
```

autoritativ.

## 17. Workspace-Schemas

Workspace-Operationen besitzen keinen LTP-Toolprozess. Ihre Verträge gehören daher zu `@lopsta/mcp` als Adaptervertrag.

Sie werden genau einmal in:

```text
src/providers/workspace-contracts.js
```

definiert und sowohl vom Runtime-Provider als auch von den veröffentlichten JSON-Schemas verwendet.

Veröffentlicht werden je Input und Output:

```text
workspace-repository-info-*.schema.json
workspace-playlists-list-*.schema.json
workspace-playlist-get-*.schema.json
```

## 18. Keine Dateisystempfade in Workspace-Ergebnissen

`workspace_repository_info` liefert beispielsweise:

```text
bindingId
repositoryId
repositoryType
displayName
```

Nicht geliefert werden:

```text
root
canonicalRootPath
lastKnownPath
```

## 19. Playlistreferenzen

Playlistinhalte referenzieren Entscheidungen über:

```text
doknr
```

Ein optionaler `relativePath` innerhalb einer Playlist bleibt lediglich Workspace-Diagnoseinformation und begründet keine Dateiberechtigung.

## 20. Provider Registry

`ProviderRegistry` ist die einzige Toolnamens-Registry des MCP-Prozesses.

Sie erzwingt:

```text
eindeutige Provider-ID
eindeutige MCP-Toolnamen
gültige Toolnamen
initialisierte Provider vor Nutzung
```

Doppelte Toolnamen führen zum Startfehler statt zu Last-Writer-Wins.

## 21. Providergrenze

Ein Provider muss konzeptionell liefern:

```text
id
initialize()
listTools()
startCall(name, args, context)
close()
```

`startCall()` gibt einen Handle zurück:

```text
promise
cancel()
```

Diese Abstraktion ermöglicht echte MCP-Cancellation bis zum LTP-Job.

## 22. Cancellation

`notifications/cancelled` enthält eine `requestId`.

Der Server hält während eines `tools/call`:

```text
MCP requestId -> provider call handle
```

und ruft bei Cancellation:

```text
handle.cancel(reason)
```

auf.

Für LTP-Provider wird dies auf:

```text
ToolJob.cancel()
```

abgebildet.

## 23. Nicht blockierender stdio-Dispatcher

Der stdio-Reader wartet nicht auf den Abschluss eines einzelnen Toolcalls.

Sonst wäre folgende Reihenfolge defekt:

```text
tools/call (lang laufend)
notifications/cancelled
```

wenn der Reader erst nach Abschluss des Calls die nächste Zeile lesen würde.

v001 liest kontinuierlich und dispatcht Requests parallel. Der Writer serialisiert die Antwortzeilen. JSON-RPC-Antworten dürfen dadurch in anderer Reihenfolge erscheinen als Requests; die Zuordnung erfolgt über `id`.

## 24. stdio-Framing

```text
Encoding: UTF-8
Format:   eine JSON-RPC-Nachricht je Zeile
LF:       erlaubt
CRLF:     erlaubt
```

Leere Zeilen sind ungültig und werden nicht still ignoriert.

## 25. Größenlimits

```text
Default:  8 MiB je JSON-Zeile
Maximum: 16 MiB
```

Der Reader begrenzt Bytes, nicht JavaScript-Zeichen.

## 26. Backpressure

Der Writer beachtet:

```js
stream.write(...) === false
```

und wartet auf `drain`.

Parallele Responses werden über eine Writer-Queue serialisiert.

## 27. JSON-Sicherheitsmodell

Akzeptiert werden nur JSON-sichere Werte:

```text
null
boolean
finite number
string
array
plain object
```

Abgewiesen werden unter anderem:

```text
NaN
Infinity
BigInt
Date
Map
Set
Class Instances
Function
Symbol
```

Verbotene Objektkeys:

```text
__proto__
prototype
constructor
```

Zusätzlich bestehen Limits für Verschachtelung und Knotenzahl.

## 28. Fehlerklassen

Unterschieden werden:

```text
MCP-Protokollfehler
Provider-/Konfigurationsfehler
Tool-/Domainfehler
```

Protokollfehler werden als JSON-RPC `error` übertragen.

Ein normal ausgeführter `tools/call`, dessen Domainoperation fehlschlägt, liefert dagegen ein reguläres `CallToolResult` mit:

```text
isError = true
```

So bleibt die JSON-RPC-Ebene vom Domainfehler getrennt.

## 29. JSON-RPC-Codes

v001 verwendet insbesondere:

```text
-32700 Parse error
-32600 Invalid request
-32601 Method not found
-32602 Invalid params
-32603 Internal error
-32022 Unsupported MCP protocol version
```

## 30. Interne Fehler

Unbekannte interne Exceptions werden nicht mit Stacktrace über die MCP-Wire-Grenze übertragen.

Der Server liefert eine stabile generische Fehlermeldung. Technische Diagnose kann auf stderr erfolgen.

## 31. Serverresultate

Erfolgreiche moderne Results erhalten:

```text
resultType = "complete"
```

sowie Serverinfo unter:

```text
_meta["io.modelcontextprotocol/serverInfo"]
```

## 32. Toolresultate

Erfolgreiche Toolcalls enthalten:

```text
content[]
structuredContent
isError = false
resultType = "complete"
```

`structuredContent` enthält den maschinenlesbaren Domainwert; `content` enthält eine menschenlesbare JSON-Darstellung desselben Ergebnisses.

## 33. Cache-Hints

`tools/list` und Discovery verwenden in v001:

```text
ttlMs = 0
cacheScope = "private"
```

Eine spätere längere Cachezeit kann eingeführt werden, wenn Tool- und Providerkonfiguration während einer Serverinstanz garantiert unveränderlich behandelt werden.

## 34. Konfiguration

CLI:

```text
lopsta-mcp serve --config <absolute-config.json>
```

Konfigurationsformat:

```json
{
  "version": 1,
  "settingsRoot": "C:\\Users\\...\\Lopsta\\rii-desktop\\settings",
  "nodeExecutable": "C:\\Program Files\\nodejs\\node.exe",
  "riiRepositoryCli": "C:\\...\\@lopsta\\rii-repository\\src\\cli\\cli.js",
  "riiSearchCli": "C:\\...\\@lopsta\\rii-search\\src\\cli\\cli.js"
}
```

`nodeExecutable` ist optional und fällt auf `process.execPath` zurück.

## 35. Absolute Toolpfade

Konfigurationspfade müssen absolut sein.

Die Toolprozesse werden anschließend über `@lopsta/tool-host` registriert. Damit gelten dessen Hardeningregeln, insbesondere `shell:false`, Toolidentitätsprüfung und kontrollierte Prozessbeendigung.

## 36. Kein Rendererpfad

Die MCP-Konfiguration ist Server-/Main-Konfiguration. Ein Renderer oder MCP-Modell bestimmt weder Executable noch CLI-Dateipfad.

## 37. Toolidentität

Der Host erwartet:

```text
@lopsta/rii-repository
@lopsta/rii-search
```

als tatsächlich vom jeweiligen LTP-Manifest gemeldete Toolnamen.

## 38. Workspacezugriff

`WorkspaceProvider` öffnet den Workspace erst nach erfolgreicher Bindingauflösung.

Auch dieser Provider akzeptiert keinen Root im MCP-Input.

## 39. Keine MCP-eigene Repository-Persistenz

`@lopsta/mcp` speichert keine eigenen Repositorybindungen.

Es verwendet:

```text
@lopsta/settings
@lopsta/repository-registry
```

für die bereits definierte lokale Registry.

## 40. Keine MCP-eigene Playlist-Persistenz

Playlistdaten werden ausschließlich durch:

```text
@lopsta/repository-workspace
```

gelesen.

## 41. Keine MCP-eigene Suche

`@lopsta/mcp` öffnet weder SQLite direkt noch formuliert SQL/FTS5.

Jede Suche läuft:

```text
MCP -> ToolHost -> LTP -> @lopsta/rii-search
```

Damit gelten automatisch die dortigen Regeln für `sourceFingerprint`, `indexedSourceFingerprint` und `STALE`.

## 42. Keine MCP-eigene RII-Netzwerklogik

`@lopsta/mcp` kennt weder `rii-toc.xml` noch RII-ZIP- oder XML-Parsing.

`rii_repository_check` delegiert vollständig an `repository.check@1`.

## 43. Prozesslebenszyklus

Beim Start:

```text
Config laden
  ↓
Settings/Registry öffnen
  ↓
ToolHost anlegen
  ↓
RII-Tools registrieren
  ↓
Provider registrieren
  ↓
Provider initialize
  ↓
LTP describe / Schema Discovery
  ↓
MCP stdio bereit
```

Beim EOF auf stdin:

```text
laufende Requests beenden/abwarten
  ↓
Provider close
  ↓
ToolHost Sessions schließen
  ↓
Prozessende
```

## 44. Öffentliche JS-API

Das Paket exportiert unter anderem:

```text
LopstaMcpServer
createMcpServer
ProviderRegistry
LtpProvider
RiiSearchProvider
RiiRepositoryProvider
WorkspaceProvider
WORKSPACE_CONTRACTS
loadMcpConfig
createConfiguredMcpServer
```

## 45. Paketabhängigkeiten

Runtime:

```text
@lopsta/tool-host
@lopsta/settings
@lopsta/repository-registry
@lopsta/repository-workspace
```

Keine direkte Runtime-Abhängigkeit besteht zu:

```text
@lopsta/rii-repository
@lopsta/rii-search
```

Diese werden als registrierte ausführbare LTP-Tools angesprochen.

## 46. Kein offizielles MCP-SDK als Runtime-Abhängigkeit

v001 implementiert den benötigten modernen lokalen stdio-Tools-Subset direkt. Grund ist die kleine benötigte Oberfläche und die bereits vorhandene gehärtete stdio-/Hostarchitektur.

Dies ist keine Behauptung vollständiger MCP-Featureabdeckung. Nicht implementierte Methoden/Transporte bleiben ausdrücklich außerhalb des v001-Scope.

## 47. Teststrategie

Die Tests gliedern sich in:

```text
Protocol Contract Tests
Provider Tests
Binding Security Tests
Workspace Contract Tests
stdio Framing Tests
Cancellation Tests
Actual LTP Manifest Integration
Real Process stdio End-to-End
Published Schema Equality
```

## 48. Realer End-to-End-Pfad

Der Release-Test führt tatsächlich aus:

```text
lopsta-mcp serve --config
        ↓
JSON-RPC stdio
        ↓
Repository Registry
        ↓
RiiSearchProvider
        ↓
@lopsta/tool-host
        ↓
rii-search ltp serve
        ↓
search.query@1
        ↓
SQLite FTS5
```

Die Testsuche `244` muss die Fixture-Entscheidung `KORE999999999` liefern.

## 49. Release-Gates

v001 gilt erst als freigegeben, wenn mindestens erfüllt sind:

```text
alle Quelltests grün
alle veröffentlichten JSON-Schemas Draft-2020-12-valide
npm pack erfolgreich
Fresh Install ausschließlich aus finalen Tarballs
server/discover funktioniert
12 Tools gelistet
echter rii_search_query via stdio erfolgreich
Projekt-ZIP unabhängig lesbar
SHA-256 erstellt
```

## 50. Bewusste Nichtziele v001

Nicht Bestandteil:

```text
HTTP MCP
OAuth/Remote Authorization
MCP Apps
Tasks Extension
mutierende RII-Tools
mutierende Playlist-Tools
Legacy initialize
MCP-spezifische Domainlogik
zweite Search-API
zweite Repository-API
```

## 51. Erweiterungsrichtung

Spätere Versionen können weitere Provider oder explizit freigegebene Operationen ergänzen. Voraussetzung bleibt:

> Domainverträge werden aus dem zuständigen Domainpaket übernommen und nicht in MCP neu erfunden.

## 52. Definition of Done

`@lopsta/mcp` v001 ist abgeschlossen, wenn es als einzelner lokaler MCP-Server die drei Provider read-only bereitstellt, Repositorypfade ausschließlich über `bindingId` autorisiert, RII-Schemas aus LTP ableitet, Workspace-Schemas einmalig definiert, moderne MCP-2026-07-28-stdio-Anfragen verarbeitet, Cancellation während laufender Toolcalls unterstützt und der finale Tarball plus Projekt-ZIP alle Release-Gates bestehen.
