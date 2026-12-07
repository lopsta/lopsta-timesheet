# Release Report – @lopsta/mcp v001

**Paket:** `@lopsta/mcp@0.1.0`  
**Stand:** 25. August 2026  
**MCP:** `2026-07-28`  
**Status:** final freigegeben

## Releaseumfang

Ein einzelner lokaler MCP-Server mit:

```text
RiiSearchProvider
RiiRepositoryProvider
WorkspaceProvider
```

Exponierte MCP-Tools:

```text
12
```

Alle v001-Tools sind read-only. Repositoryzugriff erfolgt ausschließlich über `bindingId`; beliebige Rootpfade sind kein MCP-Input.

## Bestandene Gates

```text
30/30 Quelltests                         ✓
7/7 Draft-2020-12-Schemas               ✓
Runtime-/Published-Schema-Gleichheit    ✓
npm pack --dry-run                      ✓
npm pack                                ✓
Fresh Offline Install aller 9 Pakete    ✓
npm audit: 0 vulnerabilities            ✓
server/discover                         ✓
supported MCP = 2026-07-28              ✓
tools/list: 12                          ✓
rii_search_query                        ✓
rii_repository_inspect                  ✓
workspace_playlists_list                ✓
notifications/cancelled während Call    ✓
Child Process Exitcode 0                ✓
```

## Fresh-Install-Resultat

Der MCP-Prozess wurde ausschließlich aus erzeugten Tarballs installiert und gestartet.

```text
query = 244
result count = 1
doknr = KORE999999999
```

Der tatsächlich geprüfte Pfad:

```text
MCP stdio
  -> @lopsta/mcp
  -> RepositoryRegistry
  -> RiiSearchProvider
  -> @lopsta/tool-host
  -> rii-search ltp serve
  -> search.query@1
  -> SQLite FTS5
```

## Protokollentscheidung

v001 implementiert ausschließlich den benötigten lokalen stdio-Tools-Subset von MCP `2026-07-28`. Der alte `initialize`/`initialized`-Handshake wird nicht implementiert.

## Kein offizieller MCP-SDK-Conformance-Test

Die lokale Laufzeit verfügte nicht über das offizielle MCP-SDK als installierbare Offline-Abhängigkeit. Deshalb wird ausdrücklich nicht behauptet, ein offizieller SDK-Client-Conformance-Test sei durchgeführt worden. Die implementierten Wire- und Verhaltensverträge wurden anhand der aktuellen MCP-2026-07-28-Spezifikation und über direkte JSON-RPC-/stdio-End-to-End-Tests geprüft.

## Sicherheitsfreigabe v001

- keine mutierenden RII-Operationen
- keine mutierenden Workspace-Operationen
- kein MCP-Input `root`
- Live-Bindingauflösung
- LTP-Manifest als RII-Schemaquelle
- ToolHost-Prozesshardening
- JSON-/Zeilengrenzen
- kein Stacktrace-Leak über die Wire-Grenze
- Cancellation bis zum LTP-Job

Der Release ist nach erfolgreichem abschließendem Exact-Tarball-Gate und ZIP-/SHA-Prüfung vollständig abgeschlossen.
