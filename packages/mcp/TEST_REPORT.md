# Testbericht – @lopsta/mcp v001

**Stand:** 25. August 2026  
**Paket:** `@lopsta/mcp@0.1.0`  
**Status:** vollständig bestanden

## 1. Quelltests

```text
npm run check
```

Ergebnis:

```text
30 Tests
30 erfolgreich
0 fehlgeschlagen
0 übersprungen
```

## 2. Abgedeckte Bereiche

- MCP `2026-07-28` Discovery
- `resultType`, Cache-Hints und Server-Metadaten
- requestbezogenes `_meta`
- Ablehnung des Legacy-`initialize`
- Fehlercode `-32022` bei falscher Protokollversion
- `tools/list` und `tools/call`
- Provider Registry und Duplicate Tool Detection
- Ableitung von MCP-Schemas aus echten LTP-Manifests
- Entfernung von `root` und Einfügung von `bindingId`
- Live-Auflösung auf `canonicalRootPath`
- Ablehnung nicht verfügbarer/falscher Repositorytypen
- read-only Allowlist und Mutationsschutz
- Workspace ohne Pfadleakage
- Workspace-Argumente fail-closed
- Runtime-/Published-Schema-Identität
- UTF-8 NDJSON, LF/CRLF, leere Zeilen
- Writer-Serialisierung und Backpressure-Grundpfad
- Cancellation bis zum LTP-Job
- Cancellation während eines laufenden stdio-Toolcalls
- echter Prozess-E2E: CLI -> Registry -> ToolHost -> LTP -> RII Search

## 3. Echte LTP-Manifestintegration

Der Integrationstest verwendet die tatsächlich installierten CLIs von `@lopsta/rii-repository` und `@lopsta/rii-search`.

Geprüft:

```text
Provider initialize           ✓
ToolHost.describe             ✓
12 MCP Tools                  ✓
root aus Input entfernt       ✓
bindingId eingefügt           ✓
rii_search_status = CURRENT   ✓
repository.inspect            ✓
Workspace List                ✓
```

## 4. Echter stdio-Prozess

`lopsta-mcp serve --config` wird als echter Child Process mit `stdin/stdout/stderr` gestartet.

Über JSON-RPC/NDJSON werden ausgeführt:

```text
server/discover
tools/list
tools/call -> rii_search_query
```

Ergebnis der Testsuche:

```text
query = "244"
total = 1
doknr = KORE999999999
Exitcode = 0
```

## 5. Cancellation-Regressionsprüfung

Ein langsamer `tools/call` bleibt in-flight, während unmittelbar danach `notifications/cancelled` gesendet wird. Der stdio-Reader verarbeitet die Notification vor Abschluss des Calls, der Provider-Handle erhält `cancel()`, und das Toolresultat endet mit `isError: true`.

Damit ist abgesichert, dass der stdio-Dispatcher nicht requestweise seriell blockiert.

## 6. JSON-Schemas

Veröffentlicht werden sieben eigene Draft-2020-12-Schemas:

```text
config                                         1
workspace_repository_info input/output         2
workspace_playlists_list input/output          2
workspace_playlist_get input/output            2
                                                ─
total                                           7
```

Unabhängige Prüfung mit Python `jsonschema`:

```text
draft-2020-12 schema validation: ok 7
```

Zusätzlich prüfen Tests, dass Config- und Workspace-Schemas exakt den Runtime-Verträgen entsprechen.

RII-Domain-Schemas werden absichtlich nicht kopiert; sie werden zur Laufzeit aus LTP-Manifests gelesen.

## 7. Fresh-Install aus Tarballs

In einem vollständig neuen NPM-Projekt wurden ausschließlich folgende erzeugten Tarballs in einem einzigen Offline-Installationslauf installiert:

```text
@lopsta/tool-protocol
@lopsta/tool-sdk
@lopsta/tool-host
@lopsta/settings
@lopsta/repository-registry
@lopsta/repository-workspace
@lopsta/rii-repository
@lopsta/rii-search
@lopsta/mcp
```

NPM-Ergebnis:

```text
added 9 packages
0 vulnerabilities
```

Anschließend wurde eine neue Registry-Persistenz erzeugt, das RII-Fixture-Repository registriert und die MCP-Konfiguration auf die frisch installierten RII-CLIs gesetzt.

## 8. Fresh-Tarball-E2E

Der installierte `node_modules/@lopsta/mcp/bin/lopsta-mcp.js` wurde im stdio-Modus gestartet.

Geprüft:

```text
server/discover                           ✓
supportedVersions = ["2026-07-28"]       ✓
tools/list = 12                           ✓
rii_search_query("244")                   ✓
KORE999999999                             ✓
rii_repository_inspect                    ✓
workspace_playlists_list                  ✓
Exitcode 0                                ✓
```

Gate-Ergebnis:

```text
FRESH_TARBALL_MCP_E2E_OK
```

## 9. Schlussfolgerung

Quell-, Schema-, tatsächliche LTP-, tatsächliche stdio- und Fresh-Install-Prüfungen sind bestanden. Die Release-Gates wurden nach dem Repack erneut gegen den gepackten Tarball ausgeführt. Der abschließende Release-Gate wird nach der finalen Statusaktualisierung nochmals gegen exakt den endgültigen Tarball wiederholt.
