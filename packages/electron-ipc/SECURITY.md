# Security Model – @lopsta/electron-ipc v001

## Vertrauensgrenzen

```text
Renderer
  untrusted / least privilege
        │
        ▼
Preload
  eng begrenzte Bridge
        │
        ▼
Electron Main
  privileged
```

## Verbindliche App-Konfiguration

Die Bibliothek ersetzt nicht die Electron-Sicherheitskonfiguration. Die Anwendung muss mindestens verwenden:

```js
webPreferences: {
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    preload
}
```

Navigation und neue Fenster sind app-seitig zu begrenzen. Remote-Inhalte erhalten keinen privilegierten Lopsta-IPC-Zugang.

## Warum `SENDER.KIND` nicht genügt

Ein Renderer kann beliebige JSON-Felder erzeugen. Daher ist:

```json
{ "SENDER": { "KIND": "renderer" } }
```

kein Sicherheitsbeweis.

Der Main-Prozess prüft stattdessen:

```text
event.sender
+ event.senderFrame.url
+ TrustedRendererRegistry
```

## TrustedRendererRegistry

Eine BrowserWindow/WebContents-Instanz muss explizit registriert werden. Die Registry speichert die konkrete Objektidentität und eine URL-Policy.

Die URL wird nicht nur bei Registrierung betrachtet. Dadurch bleibt eine spätere Navigation nicht privilegiert.

## Preload

Der Preload exponiert niemals:

```text
ipcRenderer
ipcRenderer.send
ipcRenderer.invoke als rohe Referenz
Electron event objects
```

Stattdessen werden nur eng begrenzte Wrapper exponiert.

## Event Delivery

Main→Renderer-Ereignisse werden nicht global gebroadcastet, sofern die App dies nicht ausdrücklich über eine Menge bereits autorisierter Targets tut. Standardoperation ist ein gezieltes `publish(webContents, event)`.

## Fehler

Unbekannte Exceptions dürfen insbesondere keine Stacktraces, Token, lokalen Pfade oder interne Objekte an den Renderer weitergeben. Nur explizite `IpcPublicError`-Instanzen dürfen fachlich kontrollierte Meldungen transportieren.

## Prototype Pollution / strukturierte Daten

Alle Envelope-Daten werden auf JSON-sichere Plain-Objects reduziert. Die Schlüssel

```text
__proto__
prototype
constructor
```

sind an der IPC-Grenze verboten.

## DoS-Grenzen

- maximale Nachrichtengröße;
- maximale JSON-Tiefe;
- maximale JSON-Knotenanzahl;
- begrenzte Zahl der Preload-Subscriptions.

App-spezifische Rate Limits können über `requestPolicy` ergänzt werden.

## `file://`

Eine pauschale `file://`-Freigabe ist nicht vorgesehen. Neue Lopsta-Apps sollen ein kontrolliertes App-Protokoll verwenden. Bestehende `file://`-Apps müssen eine enge URL-Policy implementieren und sollten später migriert werden.
