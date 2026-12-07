# Test Report – `@lopsta/electron-ipc` v001

**Stand:** 25.08.2026  
**Paketversion:** 0.1.0

## 1. Finaler Unit-/Contract-Test

Ausgeführt:

```text
npm run check
```

Ergebnis:

```text
18 Tests
18 erfolgreich
0 fehlgeschlagen
package smoke: ok
```

Geprüft wurden insbesondere:

1. autorisierter Invoke mit Request-/Response-Korrelation;
2. tatsächliche `senderFrame.url` unabhängig vom Renderer-Claim;
3. Ablehnung nicht registrierter `webContents`;
4. Route-/Typ-Permission aus der `EndpointRegistry`;
5. Request- und Response-Verträge;
6. Nicht-Leakage interner Exceptions;
7. kontrollierte `IpcPublicError`-Fehler;
8. fail-closed globale und Endpoint-Policies;
9. Envelope-/JSON-Sicherheitsprüfung;
10. fail-closed Verhalten eines Validators ohne explizite Freigabe;
11. konfiguriertes Nachrichtengrößenlimit;
12. Event-Payloadprüfung;
13. monotone Eventsequenzen pro Target/Stream;
14. erneute Ziel-URL-Prüfung nach Navigation;
15. Event-Zielpolicy;
16. sichere Preload-Bridge ohne Electron-Eventobjekt;
17. Preload-Prüfung von Invoke-Responses und Korrelation;
18. Preload-Event-Allowlist;
19. Subscription-Limit und Cleanup;
20. automatisches Deregistrieren zerstörter `webContents`.

Die Liste enthält mehrere Assertions pro Node-Testfall; deshalb sind mehr Prüfaspekte als Testfälle aufgeführt.

## 2. NPM-Pack-Prüfung

Das Paket wurde mit `npm pack` erzeugt und anschließend aus dem Tarball in ein leeres Projekt installiert.

Das Paket besitzt keine Runtime-Dependencies. Electron ist lediglich als optionale Peer Dependency deklariert.

## 3. Fresh-install-Test

Installation im isolierten Projekt erfolgte ausschließlich aus dem erzeugten lokalen Tarball:

```text
npm install --offline --omit=optional --legacy-peer-deps --ignore-scripts lopsta-electron-ipc-0.1.0.tgz
```

Geprüft wurden:

```text
ESM root export
CommonJS preload subpath export
EndpointRegistry
EventRegistry
TrustedRendererRegistry
createRendererRequest
IPC channel constant
```

Ergebnis:

```text
fresh install smoke test: ok
```

## 4. Dependency Audit

Offline-Audit des isolierten Projekts:

```text
0 vulnerabilities
```

## 5. Hinweis zur Testumgebung

Ein regulärer Online-`npm install` wurde in der isolierten Laufzeit nicht verwendet, weil dort kein verlässlicher Paketnetz-Zugriff zur Verfügung steht. Dies ist für das Paket sachlich unerheblich, da es keine Runtime-Dependencies benötigt. Die Freigabeprüfung wurde deshalb reproduzierbar vollständig aus dem lokal erzeugten Tarball durchgeführt.

## 6. Ergebnis

Die v001 erfüllt die vorgesehenen funktionalen und sicherheitsbezogenen Baseline-Kriterien für die weitere Integration in Lopsta-Electron-Anwendungen.
