# Windows-Installation

Der Windows-Installer wird mit NSIS erstellt:

```powershell
npm run package:win:installer
```

Das Ergebnis liegt als
`release/Lopsta-Timesheet-Setup-<version>-<arch>.exe` vor. Der Installer
verwendet das Lopsta-App-Symbol und führt durch die Installation. Der Benutzer
kann den Installationsordner wählen. Standardmäßig werden Verknüpfungen auf dem
Desktop und im Startmenü erstellt; nach dem Abschluss kann die App gestartet
werden.

Die Installation erfolgt für den aktuellen Benutzer und benötigt normalerweise
keine Administratorrechte. Der Installer kann bei Bedarf eine Rechteerhöhung
anfordern. Bei der Deinstallation bleiben die lokal gespeicherten Einstellungen
und Nutzerdaten erhalten.

`npm run package:win` erzeugt den Installer und zusätzlich den entpackten Build.
Für einzelne Varianten stehen `package:win:installer` und `package:win:dir` zur
Verfügung.
