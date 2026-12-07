# @lopsta/mcp v001 – Architektur

## Schichten

```text
MCP Client
   │ JSON-RPC 2.0 / stdio / MCP 2026-07-28
   ▼
LopstaMcpServer
   │
   ▼
ProviderRegistry
   ├── RiiSearchProvider ───────┐
   ├── RiiRepositoryProvider ───┼─> ToolHost -> LTP -> Domain Tool
   └── WorkspaceProvider ───────┘   (WorkspaceProvider nutzt Workspace API direkt)
```

## Single Source of Truth

RII-Schemas werden nicht in MCP gespeichert. `LtpProvider` liest Operation und Schema aus `ltp describe` und leitet daraus das MCP-Tool ab. `root` wird durch `bindingId` ersetzt.

Workspace-Schemas werden in `src/providers/workspace-contracts.js` einmalig definiert und identisch als JSON-Schemas veröffentlicht.

## Registrybindung

```text
MCP bindingId
  -> RepositoryRegistry live resolve
  -> AVAILABLE + RII
  -> canonicalRootPath
  -> interner Toolaufruf
```

## Lifecycle

`createConfiguredMcpServer()` baut SettingsStore, Registry, ToolHost und drei Provider. `server.initialize()` führt Capability Discovery der LTP-Tools aus. EOF auf stdin schließt Provider und ToolHost-Sessions.

## Concurrency

stdio-Nachrichten werden kontinuierlich gelesen. Toolcalls können parallel in-flight sein. Antworten werden durch `JsonLineWriter` serialisiert. Dies ist erforderlich, damit Cancellation während eines laufenden Calls verarbeitet werden kann.

## Keine Parallelarchitektur

MCP enthält weder SQLite-Zugriff noch RII-Toc/XML-Logik noch Repository-Mutationen. Es delegiert an die bereits freigegebenen Domainpakete.
