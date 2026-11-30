# 🎬 Kinderkino

Eine Web-App (PWA) für Kinder: **nur von Eltern freigegebene YouTube-Kanäle und -Videos**,
mit **Tageslimit**, **Aufgaben für Bonus-Minuten**, **Sternen & Sticker-Album** und
**Elternkonten**, damit alle Tablets der Familie dieselben Einstellungen und dasselbe Zeitkonto haben.
Läuft auf iPad, Android- und Fire-Tablets im Browser und lässt sich wie eine App auf den
Startbildschirm legen.

## Funktionen

**Für das Kind**
- Große Vorschaubilder, keine Suche, keine YouTube-Empfehlungen, keine Kommentare.
- Zeitbalken mit Restzeit. Gezählt wird nur, solange wirklich ein Video läuft, und zwar über alle Geräte zusammen.
- Ist die Zeit um, erscheint „Die Video-Zeit ist für heute vorbei 🌙“ mit den Aufgaben der Eltern,
  z. B. 🧸 Zimmer aufräumen +10 Min, 🍽️ Geschirrspüler ausräumen +5 Min, 🧹 Staubsaugen +20 Min.
- Aufgabe antippen, dann gibt es zwei Wege:
  - 🔢 **Mama/Papa sind hier**: direkt mit der Eltern-PIN bestätigen.
  - 📨 **Mama/Papa fragen**: Die Anfrage erscheint sofort auf dem Eltern-Handy, nach dem „✔ Ja“ gibt es die Minuten.
- Jede erledigte Aufgabe bringt einen ⭐. Alle *n* Sterne gibt es einen neuen Sticker fürs **Sticker-Album** (40 Stück).
  Eine 🔥 **Serie** zählt die Tage in Folge mit erledigten Aufgaben.
- Eine Schutzschicht über dem Player verhindert Klicks auf YouTube-Links, das Logo oder Werbung.
  Am Videoende zeigt die App eigene Vorschläge aus den freigegebenen Kanälen.

**Für Eltern**
- Elternbereich hinter einer 4-stelligen PIN. Auf dem eigenen Handy („Eltern-Gerät“) öffnet er sich ohne PIN.
- Kanäle, Playlists oder einzelne Videos freigeben. Einzelne Videos lassen sich ausblenden, Shorts ebenfalls.
- Minuten pro Tag (Mo–Fr und Sa/So getrennt), Höchstzahl an Bonus-Minuten, optional Uhrzeitfenster („Schlafenszeit“).
- Aufgaben frei definieren: Emoji, Name, Minuten, wie oft pro Tag. Dazu gibt es eine Ideenliste zum Antippen.
- Anfragen des Kindes bestätigen oder ablehnen, optional mit Benachrichtigung.
- Schnellaktionen: +5/+15/+30 Minuten, „für heute sperren“, Tag zurücksetzen (auf allen Geräten).

## Elternkonten (PocketBase)

Mit Konto liegen Einstellungen, Zeitkonto und erledigte Aufgaben auf einem eigenen
[PocketBase](https://pocketbase.io)-Server (eine einzelne Datei, Open Source). Ohne Server läuft die App
weiterhin komplett lokal auf jedem Gerät.

So funktioniert der Abgleich:
- `families`: eine Zeile pro Konto mit allen Einstellungen (Kanäle, Aufgaben, Limits, PIN als Hash).
- `usage`: eine Zeile pro Konto, Tag und Gerät. Jedes Gerät schreibt nur seine eigene Zeile, die Summe ergibt das Tageskonto.
- `completions`: erledigte Aufgaben und Anfragen. Daraus werden Bonus-Minuten, Sterne und Serie berechnet.
- Änderungen kommen per Echtzeit-Verbindung sofort auf allen Geräten an. Offline zählt die App lokal weiter und gleicht später ab.
- Die Zugriffsregeln erlauben jedem Konto nur seine eigenen Daten (siehe `server/pb_migrations/`).

### Server starten

**Mit Docker** (z. B. auf einem eigenen Server oder über Coolify). PocketBase liefert dabei gleich die App mit aus:

```bash
docker compose up -d --build
# einmalig ein Admin-Konto für die PocketBase-Oberfläche anlegen:
docker compose exec kinderkino /pb/pocketbase superuser upsert admin@example.de EinLangesPasswort --dir=/pb/pb_data
```

Danach unter HTTPS veröffentlichen (Reverse-Proxy oder Coolify-Domain). Die App liegt dann unter
`https://deine-domain/` und findet den Server automatisch. Die Admin-Oberfläche liegt unter `/_/`.

**Ohne Docker:** [PocketBase herunterladen](https://pocketbase.io/docs/), den Ordner `server/pb_migrations`
daneben legen und `./pocketbase serve --publicDir=<Pfad zu diesem Repo>` starten.

**App und Server getrennt hosten:** Die App z. B. auf Netlify, den Server woanders. Dann die Server-Adresse
in `config.js` eintragen oder beim Anmelden in der App angeben.

### Empfehlungen

- **Registrierung schließen:** Sobald dein Konto existiert, in der Admin-Oberfläche unter
  *Collections → users → API Rules* die „Create rule“ auf „nur Superuser“ stellen. Sonst kann sich jeder,
  der die Adresse kennt, ein eigenes Konto anlegen. Dessen Daten bleiben zwar getrennt, aber Fremde haben auf deinem Server nichts zu suchen.
- **E-Mail-Versand** (für „Passwort vergessen“) unter *Settings → Mail settings* einrichten.
- **Backups:** Ordner `pb_data` sichern oder die Backup-Funktion in der Admin-Oberfläche nutzen.

## Werbung

Die App nutzt den offiziellen eingebetteten YouTube-Player im datensparsamen Modus (`youtube-nocookie.com`).
Eingebettete Videos zeigen meist deutlich weniger Werbung als die YouTube-App, ganz ausschließen lässt sie
sich damit aber nicht. Wirklich werbefrei wird es mit einem dieser Wege:

- **YouTube Premium**: Browser auf dem Tablet mit dem Premium-Konto bei YouTube anmelden.
- **Android-/Fire-App (geplant)**: Eine native Hülle um diese App, die Werbe-Anfragen des Players blockiert.
- Öffentliche Invidious-/Piped-Server wurden getestet (Nov. 2026). Sie sperren den API-Zugriff inzwischen
  (`403`) und sind daher keine verlässliche Lösung. Xposed-Module wie „YouTubeHideAds“ brauchen ein
  gerootetes Gerät, verändern nur die offizielle YouTube-App und funktionieren nicht auf Fire-Tablets oder dem iPad.

## Auf dem Tablet installieren

| Gerät | So wird es zur App |
|---|---|
| iPad (Safari) | Teilen-Symbol → „Zum Home-Bildschirm“ |
| Android (Chrome) | Menü ⋮ → „App installieren“ |
| Fire-Tablet (Silk) | Menü → „Zum Startbildschirm hinzufügen“ |

Beim ersten Start „Mit Elternkonto anmelden“ wählen und angeben, ob das Gerät dem Kind oder den Eltern gehört.

Damit das Kind die App nicht verlässt: **iPad**: *Geführter Zugriff* · **Android**: *App-Fixierung* ·
**Fire**: *Amazon Kids*-Profil oder App-Fixierung.

## Kanäle hinzufügen: mit oder ohne YouTube-API-Schlüssel

| | Ohne Schlüssel | Mit (kostenlosem) API-Schlüssel |
|---|---|---|
| Einzelvideo- und Playlist-Links | ✅ | ✅ |
| Kanal mit ID (`/channel/UC…`) | ✅ | ✅ |
| Kanal mit `@Name` | ❌ (Kanal-ID nötig) | ✅ |
| Videotitel | meist (über noembed.com) | immer |

## Dateien

- `index.html`, `styles.css`: Bildschirme und Gestaltung
- `js/core.js`: Einstellungen, Zeitkonto, Sterne/Sticker, Navigation, PIN
- `js/youtube.js`: YouTube-Links, Data API, Playlists ohne Schlüssel auslesen
- `js/kid.js`: Startseite, Player, Uhr, Aufgaben, Sticker-Album
- `js/sync.js`: Elternkonto und Abgleich mit PocketBase (inkl. Echtzeit)
- `js/parent.js`: Elternbereich, Anmeldung, App-Start
- `config.js`: optionale feste Server-Adresse
- `server/pb_migrations/`: Datenbank-Schema und Zugriffsregeln
- `Dockerfile`, `docker-compose.yml`: Server und App in einem Container
- `vendor/pocketbase.umd.js`: PocketBase-JS-SDK 0.29.0 (MIT-Lizenz)
- `sw.js`, `manifest.webmanifest`, `icons/`: Offline-Start und Installierbarkeit
