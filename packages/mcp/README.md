# @lopsta/mcp v001

Ein einzelner gehärteter MCP-Server für Lopsta. v001 stellt RII-Suche, lesenden RII-Repositoryzugriff und lesenden Repository-Workspacezugriff über MCP `2026-07-28`/stdio bereit.

## Grundsatz

`@lopsta/mcp` ist Adapter, nicht Domainservice. RII-Request-/Response-Schemas werden aus den LTP-Manifests von `@lopsta/rii-search` und `@lopsta/rii-repository` übernommen. Es gibt keine zweite Search- oder Repository-API im MCP-Paket.

## Voraussetzungen

```text
Node.js >= 22.12
@lopsta/rii-repository mit CLI rii-repo
@lopsta/rii-search mit CLI rii-search
lokale Lopsta Repository Registry
```

## Start

```powershell
node .\bin\lopsta-mcp.js serve --config C:\Pfad\mcp.json
```

Bei Installation als Binärkommando:

```powershell
lopsta-mcp serve --config C:\Pfad\mcp.json
```

## Konfiguration

```json
{
  "version": 1,
  "settingsRoot": "C:\\Users\\NAME\\AppData\\Roaming\\Lopsta\\rii-desktop\\settings",
  "nodeExecutable": "C:\\Program Files\\nodejs\\node.exe",
  "riiRepositoryCli": "C:\\...\\node_modules\\@lopsta\\rii-repository\\src\\cli\\cli.js",
  "riiSearchCli": "C:\\...\\node_modules\\@lopsta\\rii-search\\src\\cli\\cli.js"
}
```

Alle Pfade müssen absolut sein. `nodeExecutable` kann entfallen; dann wird `process.execPath` verwendet.

## MCP-Protokoll

v001 implementiert den lokalen stdio-Tools-Subset der Revision `2026-07-28`:

```text
server/discover
tools/list
tools/call
notifications/cancelled
```

Der alte `initialize`/`initialized`-Handshake wird nicht angeboten.

## Tools

### RII Search

```text
rii_search_status
rii_search_query
rii_search_decision_get
```

### RII Repository

```text
rii_repository_inspect
rii_repository_status
rii_repository_check
rii_repository_source_fingerprint
rii_repository_decision_find
rii_repository_decision_get
```

### Workspace

```text
workspace_repository_info
workspace_playlists_list
workspace_playlist_get
```

Insgesamt: **12 Tools**.

## Binding-Sicherheit

MCP-Toolinputs verwenden `bindingId`, niemals `root`.

```text
bindingId
  -> @lopsta/repository-registry.resolveBinding()
  -> live AVAILABLE
  -> canonicalRootPath
  -> interner LTP request.root
```

Ein MCP-Modell kann dadurch keinen beliebigen Dateisystempfad an RII-Tools übergeben.

## Read-only v001

Keine mutierenden RII- oder Workspaceoperationen werden exponiert. Insbesondere nicht `repository.update`, Index-Build/Update oder Playlist-CRUD.

## LTP-Schemaableitung

`RiiSearchProvider` und `RiiRepositoryProvider` rufen `ToolHost.describe()` auf und verwenden die dort veröffentlichten Domain-Schemas. Der MCP-Input ersetzt ausschließlich `root` durch `bindingId`; das Output-Schema bleibt der LTP-Domainvertrag.

## Cancellation

Der stdio-Server verarbeitet Eingaben parallel genug, dass `notifications/cancelled` während eines noch laufenden `tools/call` gelesen werden kann. Für LTP-Aufrufe wird die Cancellation an `ToolJob.cancel()` weitergegeben.

## API

```js
import {
  LopstaMcpServer,
  ProviderRegistry,
  RiiSearchProvider,
  RiiRepositoryProvider,
  WorkspaceProvider,
  loadMcpConfig,
  createConfiguredMcpServer,
} from '@lopsta/mcp';
```

## Tests

```powershell
npm run check
npm run smoke
```

Die Releaseprüfung umfasst zusätzlich einen echten Prozesspfad von `lopsta-mcp` über Registry, ToolHost und LTP bis zu `@lopsta/rii-search`.

Weitere Details: `ARCHITECTURE.md`, `SECURITY.md`, `TEST_REPORT.md`, `RELEASE_REPORT.md` sowie das eigenständige technische Fachkonzept.
