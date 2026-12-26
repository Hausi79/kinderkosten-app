# Kinderkosten

Eine deutschsprachige, lokal speichernde PWA für Kinder, Geburtsdaten, Kategorien und Ausgaben in CHF. Keine Registrierung, kein Backend, keine automatische Synchronisierung und keine externen Bibliotheken.

## Verwendung

1. Kinder und Kategorien erfassen. Anschliessend Ausgaben mit Betrag, Datum und optionaler Notiz erfassen. Einträge können bearbeitet und gelöscht werden. Kinder und Kategorien mit zugeordneten Ausgaben können erst nach deren Änderung oder Löschung entfernt werden.
2. Unter **Sicherung** regelmässig alle Daten als JSON exportieren. Zum Übertragen die Datei auf dem anderen Gerät importieren. Der Import prüft Format, Werte, IDs und Zuordnungen und ersetzt die dortigen Daten nur nach ausdrücklicher Bestätigung. Er führt keine Daten zusammen.
3. Die Sicherung enthält Namen, Geburtsdaten und Ausgaben **im Klartext**. Sicher aufbewahren, beispielsweise in einem verschlüsselten Speicher, und nicht unbedacht teilen. Gerät und Browserprofil vor unbefugtem Zugriff schützen. Die App verschlüsselt die Daten nicht selbst.

Browserdaten können durch Geräteverlust, Browserwechsel, Löschen von Website-Daten und unter Umständen durch Deinstallation oder Speicherbereinigung verloren gehen. Ein Export ist die einzige vorgesehene Sicherung. Browserprofile und Geräte haben jeweils eigene Daten. Andere Apps auf demselben Gerät erhalten die Daten nicht automatisch.

## Monatliche Ausgaben und Updates

Unter **Wiederkehrend** eine monatliche Vorlage anlegen. Sobald die App geöffnet wird, werden fällige Ausgaben bis zum heutigen Tag nachgetragen, auch rückwirkend und offline. An Tagen, die ein Monat nicht hat, gilt der Monatsletzte; danach gilt wieder der ursprünglich gewählte Tag. Eine Vorlage lässt sich bearbeiten, pausieren oder löschen. Beim Wiederaufnehmen werden alle seit der letzten Fälligkeit ausgelassenen Monate nachgetragen. Änderungen gelten nur für noch nicht erzeugte Ausgaben. Gelöschte erzeugte Ausgaben werden nicht erneut erzeugt. Für einen anderen Fälligkeitstag die alte Vorlage löschen und eine neue anlegen; bereits erzeugte Ausgaben bleiben erhalten. Ein Export enthält Vorlagen und deren Fortschritt. Der Import ersetzt Daten, er führt sie nicht zusammen; ein älteres Backup kann daher später erzeugte Ausgaben verlieren.

Ein optionales Enddatum begrenzt die Fälligkeiten einschliesslich dieses Tages. Ohne Enddatum läuft die Vorlage weiter. Das Datum kann später geändert oder entfernt werden; bereits erfasste Ausgaben bleiben unverändert, auch wenn ein früheres Enddatum gesetzt wird. Beim Verlängern oder Entfernen werden gegebenenfalls seit der nächsten Fälligkeit aufgelaufene Monate nachgetragen. Alte Sicherungen ohne Enddatum werden als unbegrenzte Vorlagen übernommen.

Die App prüft beim Start bei Internetverbindung auf neue Versionen. Bei ungespeicherten Eingaben wird die Aktualisierung angekündigt, statt automatisch neu zu laden. Offline bleibt die zuletzt vollständig installierte Version nutzbar und die nächste Prüfung erfolgt beim erneuten Online-Start. Beim Wechsel von einer älteren Installation bitte andere geöffnete App-Tabs schliessen, damit dort keine alten Datenstände überschrieben werden. Vor dem Update und regelmässig danach eine Sicherung exportieren.

## Android installieren

Die Dateien in `docs/` müssen für eine installierbare PWA unter einer **dauerhaften HTTPS-Adresse** erreichbar sein, auch ein Unterverzeichnis ist möglich. Dafür genügt ein statischer Webhost; es gibt keinen Anwendungsserver und Daten werden nicht an diesen Host übertragen. Den Host sorgfältig auswählen und HTTPS verwenden, damit niemand den App-Code unterwegs verändern kann. Den Inhalt von `docs/` hochladen, einschliesslich versteckter Dateien, falls später vorhanden. Der Webhost muss `.webmanifest` als `application/manifest+json` oder `application/json` ausliefern und `sw.js` im selben Verzeichnis wie die App bereitstellen.

Für GitHub Pages in den Repository-Einstellungen unter **Pages → Build and deployment** die Quelle **Deploy from a branch**, den Branch `main` und den Ordner `/docs` wählen. Niemals lokale Sicherungsdateien im öffentlichen Repository ablegen.

Auf Android die HTTPS-Adresse in Chrome oder einem anderen PWA-fähigen Browser öffnen und im Browsermenü **App installieren** bzw. **Zum Startbildschirm hinzufügen** wählen. Falls der Browser es anbietet, erscheint auch ein Installationsknopf in der App. Die Anzeige hängt vom Browser und dessen Installationskriterien ab. Nach dem ersten vollständigen Laden kann die App auch ohne Internetverbindung starten und genutzt werden.

Die Daten sind an den Ursprung (Protokoll, Domain und Port) und das Browserprofil gebunden. Bei Umzug auf eine andere Adresse vorher exportieren und danach importieren. Je nach Browser kann eine installierte App einen separaten Speicher haben: nach der Installation die Daten prüfen und bei Bedarf importieren. Auf mehreren Geräten sind Export und Import manuell erforderlich.

## Lokal testen

Python 3 ist nur für diese lokale Vorschau erforderlich, nicht für die App:

```sh
cd docs
python3 -m http.server 8000 --bind 127.0.0.1
```

Dann `http://localhost:8000/` auf demselben Computer öffnen. `localhost` gilt für Service Worker als sicherer Kontext. Eine per `file://` geöffnete Datei ist nicht ausreichend. Die Vorschau ist nicht für externen Zugriff oder die Android-Installation bestimmt.

## Technisches

Alle Daten liegen in einem einzelnen `localStorage`-Eintrag. Das Speichern und der bestätigte Import ersetzen diesen Eintrag in einer Operation; bei ungültigen Dateien oder Speicherfehlern werden bestehende Daten nicht absichtlich überschrieben. Die PWA zwischenspeichert nur die statischen App-Dateien, nicht die persönlichen Daten oder Sicherungsdateien. Es findet kein Netzwerkzugriff für App-Daten statt.

Für neue App-Versionen die Cache-Version in `sw.js` ändern und bei Änderungen an JavaScript oder CSS neue versionierte Dateinamen verwenden. Der Service Worker lädt vor der Aktivierung die vollständige neue App-Hülle; persönliche Daten liegen nicht in diesem Cache.

Die Funktionstests können mit `node --test tests/*.test.js` ausgeführt werden.
