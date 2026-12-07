# @lopsta/mcp v001 – Security

## Trust Boundary

MCP-Input ist untrusted. Insbesondere dürfen Toolargumente keinen Dateisystemroot autorisieren.

## Binding statt Root

Alle RII- und Workspace-Tools nehmen `bindingId`. Der Root wird ausschließlich serverseitig über `@lopsta/repository-registry` live aufgelöst. Nicht verfügbare, ungültige oder nicht unterstützte Bindings werden abgewiesen.

## Read-only

v001 exponiert keine mutierenden RII- oder Playlistoperationen. `LtpProvider` prüft zusätzlich das `mutating`-Flag im LTP-Manifest fail-closed.

## Executables

Toolprozesse werden nur über `@lopsta/tool-host` gestartet. Konfiguration verlangt absolute CLI-/Executable-Pfade; `ToolHost` prüft die erwartete LTP-Toolidentität und startet ohne Shell.

## JSON

Nur JSON-sichere Werte und Plain Objects. Verboten sind unter anderem `__proto__`, `prototype`, `constructor`, nicht-finite Zahlen, Klasseninstanzen und ausführbare Werte. Es bestehen Tiefen-, Knotenzahl- und Zeilengrenzen.

## stdio

stdout ist ausschließlich JSON-RPC/NDJSON. Technische Diagnose gehört auf stderr. Eingehende Zeilen sind auf standardmäßig 8 MiB begrenzt; absolutes v1-Maximum 16 MiB.

## Fehler

Interne Exceptions und Stacktraces werden nicht als MCP-Domaininhalt ausgegeben. Toolfehler werden als `isError:true` im `tools/call`-Result übertragen; Protokollfehler bleiben JSON-RPC-Fehler.

## Cancellation

Der Reader blockiert nicht hinter einem laufenden Toolcall. `notifications/cancelled` kann daher zeitnah bis zum `ToolJob.cancel()` weitergegeben werden.

## Nichtziele

Kein Remote-HTTP, kein OAuth, kein Legacy-Handshake, keine MCP-eigene RII-Domainlogik in v001.
