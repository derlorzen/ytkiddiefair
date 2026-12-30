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
  Er ist in Reiter aufgeteilt: 🏠 Heute (Anfragen, Restzeit, schnell Minuten dazugeben), ⏱️ Zeit & Aufgaben,
  📺 Videos, 🎮 Spiele, 📈 Auswertung (mit Verlauf) und ⚙️ Gerät & Konto. Neue Anfragen öffnen automatisch „Heute“.
- Kanäle, Playlists oder einzelne Videos freigeben. Einzelne Videos lassen sich ausblenden, Shorts ebenfalls.
- Minuten pro Tag (Mo–Fr und Sa/So getrennt), Höchstzahl an Bonus-Minuten, optional Uhrzeitfenster („Schlafenszeit“).
- Aufgaben frei definieren: Emoji, Name, Minuten, wie oft pro Tag. Dazu gibt es eine Ideenliste zum Antippen.
- **Kanal-Vorschläge** nach Alter und Interessen, mit „Übernehmen“. Altersangaben stammen von FLIMMO; Kanäle ohne
  Angabe werden getrennt angezeigt. Die Liste wird von Hand in `js/suggestions.js` gepflegt.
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

**Mit Coolify (so läuft es auf bruno.lorzen.de):** Build-Pack „Docker Compose“ mit `docker-compose.yml`,
Domain für den Service `kinderkino` auf Port 8090. PocketBase liefert dabei gleich die App mit aus, die
App findet den Server automatisch. Die Daten liegen im Volume `pb_data`. Umgebungsvariablen:

| Variable | Bedeutung |
|---|---|
| `KK_MAX_USERS` | Höchstzahl an Elternkonten (Standard 1; weitere Eltern kommen per Einladungscode dazu und zählen nicht mit). `0` = unbegrenzt |
| `PB_ADMIN_EMAIL`, `PB_ADMIN_PASSWORD` | legt beim Start den Admin-Zugang für die Verwaltung unter `/_/` an |
| `YT_API_KEY` | zentraler YouTube-Data-API-Schlüssel für alle Geräte (siehe unten) |

**Lokal mit Docker:**

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build   # → http://localhost:8090
```

**Ohne Docker:** [PocketBase herunterladen](https://pocketbase.io/docs/) und starten mit
`./pocketbase serve --publicDir=<dieses Repo> --migrationsDir=server/pb_migrations --hooksDir=server/pb_hooks`.

**App und Server getrennt hosten:** Die App z. B. auf Netlify, den Server woanders. Dann die Server-Adresse
in `config.js` eintragen oder beim Anmelden in der App angeben.

### Empfehlungen

- **Zweiter Elternteil:** Elternbereich → ⚙️ Gerät & Konto → „Zugang teilen“ (24 h gültig, einmal nutzbar):
  Link per Teilen-Menü, WhatsApp oder E-Mail schicken oder kopieren. Der Link öffnet gleich das Beitreten-Formular mit Code;
  von Hand geht es über Anmeldeseite → „Ich habe einen Einladungscode“. Jeder hat eigene E-Mail und Passwort,
  beide sehen dieselbe Familie; bei Freigaben steht, wer bestätigt hat. Das Hauptkonto kann Eltern wieder entfernen.
- **Registrierung:** Mit `KK_MAX_USERS=1` ist sie nach dem ersten Elternkonto automatisch geschlossen
  (`server/pb_hooks/signup_limit.pb.js`). Weitere Familien kommen nur mit einem Startlink dazu.
- **Andere Familien:** Das erste Elternkonto ist der Betreiber und sieht unter ⚙️ Gerät & Konto den Bereich
  „Andere Familien“: Anbieterangaben eintragen (erscheinen auf `recht.html`), eigene Kanäle als Start-Kanäle speichern
  und Startlinks erstellen (begrenzte Plätze, 14 Tage gültig). Playlists, Einzelvideos, Schlüssel und PIN werden nie weitergegeben.
  Der Text in `recht.html` ist ein Entwurf und keine Rechtsberatung.
- **Schutz vor Massenanfragen:** Die Migration `1767600000_start.js` schaltet die Anfragebegrenzung von PocketBase ein und liest die
  Besucher-Adresse aus `X-Forwarded-For` (letzter Eintrag). Der Server muss deshalb hinter genau einem Proxy laufen, z. B. dem von Coolify.
- **E-Mail-Versand** (für „Passwort vergessen“) unter *Settings → Mail settings* einrichten.
- **Backups:** Ordner `pb_data` sichern oder die Backup-Funktion in der Admin-Oberfläche nutzen.

### Datensicherung (je Familie)

Elternbereich → ⚙️ Gerät & Konto → „💾 Datensicherung“. Gesichert werden alle Daten der Familie
(Einstellungen, Kanäle, Aufgaben, Sterne, Spielstände, Verlauf, Eltern-Videos) als eine JSON-Datei.

- **Als Datei:** „Sicherung herunterladen“ / „Sicherung einspielen“ (Einspielen nur Hauptkonto; ersetzt alle Familiendaten).
- **Google Drive (optional):** Jede Familie verbindet ihr eigenes Google Drive. Jede Nacht (03:23 Uhr Serverzeit) landet eine
  Sicherung im Ordner „Kinderkino-Sicherung“; die 20 neuesten bleiben erhalten. Wiederherstellen direkt aus der Liste.
  Kinderkino nutzt nur das Recht `drive.file` (sieht ausschließlich selbst angelegte Dateien).

Google Drive einmalig für den Server einrichten:

1. console.cloud.google.com → Projekt wählen/anlegen → „APIs & Dienste“ → Bibliothek → **Google Drive API** aktivieren.
2. „OAuth-Zustimmungsbildschirm“: Typ *Extern*, App-Name „Kinderkino“, Bereich `.../auth/drive.file` hinzufügen,
   danach **veröffentlichen** („In Produktion“; mit diesem Bereich ist keine Google-Prüfung nötig).
3. „Anmeldedaten“ → „OAuth-Client-ID“ → Typ **Webanwendung**, autorisierte Weiterleitungs-URI:
   `https://bruno.lorzen.de/api/kk/gdrive/callback`
4. In Coolify als Umgebungsvariablen setzen und neu deployen:
   `KK_GOOGLE_CLIENT_ID`, `KK_GOOGLE_CLIENT_SECRET`, `KK_PUBLIC_URL=https://bruno.lorzen.de`

Ohne diese Variablen gibt es nur Herunterladen/Einspielen als Datei. Zusätzlich empfiehlt sich eine Sicherung des
ganzen Servers (Ordner `pb_data`, z. B. über die Backup-Funktion im PocketBase-Dashboard unter `/_/`).

### Google-Stimme „Sulafat“ (optional)

1. console.cloud.google.com → Projekt wählen (mit Rechnungskonto) → „APIs & Dienste“ → Bibliothek → **Cloud Text-to-Speech API** aktivieren.
2. „Anmeldedaten“ → „API-Schlüssel“ erstellen und auf die Cloud Text-to-Speech API beschränken.
3. In Coolify `KK_GOOGLE_TTS_KEY` setzen und neu deployen. Danach unter 🎮 Spiele → Stimme „Sulafat“ wählen.

Jeder Satz wird einmal erzeugt und dann für alle Familien genutzt; gelöscht wird er erst, wenn ihn ein Jahr niemand braucht.
Der Name des Kindes und eigene Texte liegen getrennt und werden nach 30 Tagen gelöscht. `KK_GOOGLE_TTS_FAMILY` begrenzt neue Zeichen je
Familie und Monat (Standard 60000, gilt nicht für den Betreiber). `KK_GOOGLE_TTS_LIMIT` begrenzt die Zeichen je Kalendermonat
(Standard 900000, bei Google ist 1 Mio. frei); danach, ohne Schlüssel oder bei Fehlern spricht Ramona. Die vorgelesenen Texte gehen
an Google, der Schlüssel bleibt auf dem Server. Andere Stimme: `KK_GOOGLE_TTS_VOICE`.

### Zentraler YouTube-Schlüssel

Ist auf dem Server `YT_API_KEY` gesetzt, brauchen die Geräte keinen eigenen Schlüssel. Die App fragt die
YouTube Data API über den Server ab (`/api/kk/yt/…`, siehe `server/pb_hooks/youtube_proxy.pb.js`). Der Schlüssel
verlässt den Server nie, nur angemeldete Elternkonten dürfen den Proxy nutzen, und Antworten werden 30 Minuten
zwischengespeichert, um das Tageskontingent (10.000 Einheiten) zu schonen.

Schlüssel anlegen: console.cloud.google.com → Projekt → „YouTube Data API v3“ aktivieren → Anmeldedaten →
API-Schlüssel. Bei den Einschränkungen „IP-Adressen“ mit der Server-IP wählen (nicht „HTTP-Verweiser“, denn
der Server schickt keinen) und als API nur „YouTube Data API v3“ zulassen.

## Werbung

Die App nutzt den offiziellen eingebetteten YouTube-Player im datensparsamen Modus (`youtube-nocookie.com`).
Eingebettete Videos zeigen meist deutlich weniger Werbung als die YouTube-App, ganz ausschließen lässt sie
sich damit aber nicht. Wirklich werbefrei wird es mit einem dieser Wege:

- **YouTube Premium**: Browser auf dem Tablet mit dem Premium-Konto bei YouTube anmelden.
- **Android-/Fire-App** (siehe unten): blockiert Werbe-Anfragen des Players und entfernt Werbeblöcke aus den
  Player-Daten. YouTube ändert das regelmäßig, ein Werbespot kann also gelegentlich trotzdem durchrutschen.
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

Damit das Kind die App nicht verlässt: **iPad**: *Geführter Zugriff* (Einstellungen → Bedienungshilfen).
Auf Android und Fire besser die Android-App (unten) nutzen.

## Live-Ansicht, Verlauf, Kamera und Sprechen

Die Android-App zeigt dieselbe Web-App wie der Browser, hat aber einen eigenen Speicher: In der App
und im Browser muss man sich jeweils einmal mit dem Elternkonto anmelden. Welche Geräte angemeldet sind,
zeigt „👀 Jetzt gerade“.

Im Elternbereich (mit Elternkonto) zeigt unter 🏠 Heute **„👀 Geräte gerade“** für jedes Kindergerät, was gerade läuft
(Video, Kanal, seit wann, pausiert), wie viel Zeit heute noch übrig ist und wie viel auf welchem Gerät
geschaut wurde. Geräte lassen sich mit ✏️ benennen. **„🕘 Verlauf“** listet, was wann wie lange
angesehen wurde (die letzten 7 Tage auswählbar, gespeichert 180 Tage).

**📹 Kamera ansehen / 🎙️ Sprechen:** Eltern sehen und hören, was vor dem Kindergerät passiert, und können
mit dem Kind sprechen oder sich zeigen. Solange Mama oder Papa sprechen, hält das Video an.

- Auf dem Kindergerät erscheint dabei **immer** oben der rote Hinweis „📹 Mama oder Papa schauen zu“.
  Das ist bewusst nicht abschaltbar.
- Bild und Ton gehen direkt von Gerät zu Gerät (WebRTC, verschlüsselt). Der Server vermittelt nur den
  Verbindungsaufbau und speichert nichts davon.
- **Einmal vorbereiten:** Auf dem Kindergerät den Elternbereich öffnen und
  **„📷 Kamera & Mikrofon erlauben“** tippen. Danach fragt das Gerät nicht mehr nach, und das Kind
  muss nichts bestätigen.
- Kinderkino muss auf dem Kindergerät geöffnet sein und der Bildschirm an. Ein ausgeschaltetes Tablet
  lässt sich nicht aufwecken.
- **Fire TV** hat keine Kamera und kein Mikrofon. Dort kannst du nur sprechen, dein Kind hört dich über
  den Fernseher.
- **Kindergerät im Browser (z. B. iPad):** Der Browser fragt beim Einschalten der Kamera ggf. auf dem
  Kindergerät nach. Damit das entfällt, auf dem iPad *Einstellungen → Apps → Safari → Kamera* und
  *→ Mikrofon* auf „Erlauben“ stellen. Wird die Rückfrage abgelehnt, zeigt das Elterngerät das an.
  Sprechen geht dann trotzdem.

**Von unterwegs:** Im selben WLAN klappt die Verbindung immer. Über Mobilfunk scheitert sie manchmal an
den Routern. Dann braucht es einen TURN-Server, den man in Coolify einträgt:

| Variable | Bedeutung |
|---|---|
| `KK_CF_TURN_KEY_ID`, `KK_CF_TURN_TOKEN` | Cloudflare Realtime TURN (kostenloses Kontingent, im Cloudflare-Dashboard unter „Realtime → TURN“) |
| `KK_TURN_URLS`, `KK_TURN_USER`, `KK_TURN_PASS` | eigener TURN-Server, z. B. coturn (`turn:turn.example.de:3478`) |

## Spiele

Über den 🎮-Knopf auf dem Startbildschirm gibt es eigene Spiele für Kinder ab etwa 5 Jahren, die meisten mit 18 bis 60 Leveln in mehreren Welten. Alles funktioniert ohne Lesen: Regeln und Hinweise sind Bilder und werden vorgelesen.

| Spiel | Worum es geht | Level |
|---|---|---|
| 🤖 **Robo-Pfad** | Programmieren: Befehle aneinanderreihen, Schleifen, Drehen, eigene „Zaubersprüche“ (Funktionen) | 60 |
| 🔢 **Zahlenzauber** | Zählen, Plus und Minus bis 20, Zahlenhäuser, Rechenpyramiden, Waage, Geld, Teilen | 40 |
| 🔤 **Buchstabenland** | Alle Buchstaben kennenlernen, nachspuren, Anlaute hören, Wörter legen und lesen | 45 |
| 🧱 **Klotzkiste** | Endlos-Spiel: fallende Klötze drehen und Reihen füllen. Zwei Startarten (kleine Klötze aus drei Steinen, später kommen große dazu; oder gleich alle großen). Mit jeder Stufe wird es schneller. Für volle Reihen, mehrere Reihen auf einmal und Edelsteine gibt es Sterne, die als Bilder gezeigt werden (10 kleine = 1 großer Stern, 100 = Pokal) und sich auf einem Sternenkonto sammeln. | endlos |
| 🧭 **… im Dino-Land** (mit dem Namen des Kindes) | Jump 'n' Run durchs Dino-Land: vier Welten, fünf Dino-Arten als Gegner, 3 Leben, Extraleben, Checkpoint und echtes Game Over | 32 |
| 🦉 **Eulen-Wache** | Aufmerksamkeit und Impulskontrolle: Nachts schauen Tiere aus Löchern, das gesuchte schnell antippen, die anderen in Ruhe lassen. Mit der Zeit mehr Löcher, mehr Tiere gleichzeitig, neue Tiere, Regelwechsel und „alle, die fliegen/schwimmen“. 5 Herzen, Sterne wie in der Klotzkiste. Zwei Startarten (Anfang / Eulen-Profi) | endlos |
| 🚂 **Merk-Zug** | Arbeitsgedächtnis: Tiere im Zug merken – vorwärts, fehlendes Tier, nach Wagenfarbe, rückwärts; Länge passt sich an | 30 |
| 🕵️ **Logik-Detektiv** | Schlussfolgern: Bild-Hinweise anhören und Tiere in Häuser setzen (genau eine Lösung) | 32 |

- Aufgaben werden vorgelesen (🗣️ wiederholt). Im Browser per Web-Sprachausgabe, in der Android-App ab Version 1.2 über die Sprachausgabe des Geräts.
- Gegen „Sucht“: Jedes Level hat ein klares Ende, Sterne gibt es nur durch Können (keine Zufallsbelohnungen), nach drei geschafften Leveln schlägt das Spiel eine Pause vor.
- 🌙 **Ruhe-Ecke:** kurze Atemübung mit Ballon (oben in der Spiele-Übersicht und automatisch beim Pause-Knopf).
- **Zwei Timer:** Spiele haben ein eigenes Zeitkonto (🎮), getrennt von YouTube (⏳); beide sind im Elternbereich unter ⏱️ Zeit & Aufgaben einstellbar. Bonus-Minuten aus Aufgaben gelten wahlweise für beide, nur Videos oder nur Spiele. Unter Heute lässt sich jedes Konto einzeln aufstocken. Im Elternbereich (🎮 Spiele) lässt sich einstellen, dass die Lernspiele nicht zählen. Dort lassen sich auch einzelne Spiele ausblenden oder die Vorlesestimme abschalten.
- Der Fortschritt (Sterne je Level) wird im Konto gespeichert (Collection `progress`) und zwischen den Geräten abgeglichen.
- **Kamera & Mikrofon erlauben:** Elternbereich → ⚙️ Konto → „Kamera & Mikrofon auf diesem Gerät“, auf jedem Gerät (Eltern-Handy und Kindergerät). Ein Knopf, Statusanzeige; fragt das Gerät nicht mehr nach, führt ein Knopf direkt zu den App-Berechtigungen (Android-App ab 1.4) bzw. es gibt eine Anleitung für den Browser.
- **Alte Geräte entfernen:** In „Geräte gerade“ haben nicht verbundene Geräte einen Knopf 🗑️ „Gerät entfernen“ (Nutzungszeit und Verlauf bleiben).
- **Nachspuren:** 10 Schwünge und Formen, die Ziffern 0–9 und alle Großbuchstaben mit dem Finger nachfahren – mit Startpunkt, Richtungspfeilen und Strichreihenfolge. Freie Auswahl, Geschafftes bekommt einen Stern. Eigene kurze Wörter (bis 6 Buchstaben, z. B. Namen) tragen die Eltern unter „Spiele“ ein. Zählt als Lernspiel (auf Wunsch nicht zur Spielzeit).
- **Memory:** Karten aufdecken und Paare finden, mit 6, 8, 12, 16 oder 20 Karten. Fünf Themen: Dinos, Haushaltsgeräte, Gefühle, Zahlen und Punkte, „Was gehört zusammen?“. Jede Karte sagt, was sie zeigt; zu jedem Paar gibt es einen kurzen Satz.
- **Meine Dino-Insel:** Aufbauspiel über Tage, Monate und Jahre, steht in der Übersicht ganz oben. Bausteine (🧱) gibt es für Runden in allen anderen Spielen (2 je Runde, höchstens 12 am Tag), für jede freigegebene Aufgabe (3) und für die Dino-Frage des Tages (2; wird mit dem Können in Zahlenzauber, Muster-Detektiv und Tier-Waage schwerer). Je Insel 12 Bauplätze, immer nur eine Baustelle; Größeres braucht 1 bis 3 Nächte. Vier Dinos ziehen je Insel ein (Ei aussuchen, am nächsten Tag schlüpfen), jeden Tag spült das Meer ein Fundstück an (117, danach in Gold und funkelnd), dazu freies Dekorieren, Tag und Nacht, Jahreszeiten und Feste. 12 Inselwelten mit 44 Bauwerken, danach entstehen immer neue Mischungen. Nichts verfällt, es gibt keine Serien und keinen Zeitdruck. Der Spielstand wird zwischen Geräten verlustfrei abgeglichen.
- **Muster-Detektiv:** In einem Bilderfeld (2×2 oder 3×3) fehlt das letzte Bild. Regeln aus Form, Farbe, Größe, Anzahl und Drehung, 32 Level.
- **Tier-Waage:** Vergleichen, ordnen, ausgleichen und einsetzen („Ein Bär wiegt so viel wie zwei Hasen …“), 20 Level.
- **Spiegelbild:** Die andere Hälfte eines Musters ergänzen, erst links/rechts, später im Wasser auf dem Kopf, 24 Level.
- **Rausfahren:** Autos verschieben, bis das rote Auto rauskommt. 24 berechnete Rätsel mit 1 bis 15 nötigen Zügen, mit Hilfe-Knopf.
- **Ampel-Dino:** Gedrückt halten zum Laufen, loslassen zum Stehen; später ist die Regel vertauscht. 18 Level.
- **Leise Schnecke:** Die Schnecke langsam den Weg entlangführen; wer hetzt, bei dem versteckt sie sich kurz. 18 Level.
- **Was hilft dem Dino?** Gefühle erkennen, Hilfreiches aussuchen (ohne „falsch“) und Atmen, Zählen, Drücken selbst ausprobieren. 18 Level.
- **Mein Puzzle:** Freie Auswahl aus allen Malbuch-Bildern, auch den hochgeladenen; selbst ausgemalte stehen vorne, die anderen werden automatisch eingefärbt. Puzzle mit 6, 9, 12, 16, 20, 24, 30, 36, 42 oder 48 Teilen. Ziehen oder antippen; 💡 zeigt den richtigen Platz. Selbst ausgemalte Bilder gibt es nur auf dem Gerät, auf dem sie gemalt wurden.
- **Malbuch:** 18 selbst gezeichnete Ausmalbilder (kleiner Dino, Tiere, Fahrzeuge, Burg, Regenbogen …) zum freien Auswählen, ohne Level und Sterne. Farbeimer füllt Flächen, Pinsel malt frei, dazu Regenbogenfarbe, Rückgängig und Neu. Jedes Bild bleibt auf dem Gerät gespeichert und kann weitergemalt werden. Eltern laden unter 🎮 Spiele → „Eigene Ausmalbilder“ ein Foto, eine Bilddatei oder eine PDF hoch (jede Seite wird ein Bild, bis 20 Seiten; mit „↻ Drehen“ lassen sich Bilder im Querformat drehen; PDF-Leser: pdf.js, Apache-2.0, in vendor/pdfjs); daraus werden automatisch schwarze Linien zum Ausmalen (nur für die Familie sichtbar).
- **Pause/Weiter aus der Ferne:** Läuft auf einem Kindergerät ein Video, zeigt „Geräte gerade“ die Knöpfe ⏸️ Pause bzw. ▶️ Weiter. Weiter geht nur, solange noch Video-Zeit übrig ist.
- **Lautstärke aus der Ferne:** Elternbereich → 🏠 Heute → „Geräte gerade“: pro Kindergerät Schieberegler und 🔇 Stumm (beim Wieder-Einschalten gilt die Lautstärke von vorher), darunter eine Höchstgrenze für alle Kindergeräte. In der Android-App (ab 1.3) wird die echte Geräte-Lautstärke gestellt und die Lauter-Taste stoppt an der Grenze; im Browser, auf dem iPad und bei Geräten ohne eigene Lautstärke (z. B. Fire TV am Fernseher) gilt die Einstellung für den Ton innerhalb von Kinderkino.
- **Datensicherung:** als Datei oder automatisch ins eigene Google Drive, Wiederherstellen per Klick (siehe unten).
- **Sanftes Ende:** Elternbereich → ⏱️ Zeit → „Sanftes Ende“. Vorwarnung (2/5/10 Min. vorher), das laufende Video (höchstens 5 Min. Überzeit) bzw. die laufende Spielrunde (max. 3 Min.) darf zu Ende gehen, danach ein ruhiger Abschluss-Bildschirm mit Vorschlag zur Ruhe-Ecke. Ansagen lassen sich in der Aufnahme-Ecke selbst aufnehmen („Gleich ist Schluss“, „Letztes Mal“).
- **Eure Videos und Texte (Aufnahme-Ecke):** Elternbereich → 🎮 Spiele → „Eure Videos und Texte für dein Kind“. Pro Anlass (Lob, Rekord, Mut machen, Aufgabe erledigt, Begrüßung, Zeit ist um, Gute Nacht) kurze Video- oder Sprachclips direkt mit dem Handy aufnehmen. Sie erscheinen in einer runden Blase, z. B. nach einem geschafften Level; Dazu eigene Texte, die die Vorlesestimme spricht (eine Zeile je Text). Pro Anlass beliebig viele Aufnahmen und bis zu 30 Texte; gespielt wird zufällig, und nichts wiederholt sich, bevor alle dran waren. Gespeichert als geschützte Dateien im Familienkonto (nur mit Anmeldung abrufbar), auf den Geräten zwischengespeichert.
- **Vorlesestimme:** Mit Elternkonto liest „Ramona“ vor, eine freie neuronale Stimme (Piper), die direkt auf dem Kinderkino-Server läuft – auf allen Geräten gleich, auch auf Fire TV. Jeder Satz wird einmal erzeugt und zwischengespeichert. Ist der Server nicht erreichbar, springt die Gerätestimme ein; umstellbar unter 🎮 Spiele → Stimme. Dort steht auch „Sulafat“ (Google Chirp 3 HD) zur Wahl, sobald der Server einen Google-Schlüssel hat (siehe „Google-Stimme“).
- **Auswertung** im Elternbereich: Minuten pro Tag (YouTube/Spiele) der letzten 7 Tage und je Spiel ein Vergleich mit der Vorwoche (geschaffte Level, Trefferquote, bei Eulen-Wache Reaktionszeit und vorschnelles Tippen, bei Merk-Zug die Merkspanne). Beobachtungen, keine Diagnose.
- Die Live-Ansicht zeigt, welches Spiel und Level gerade läuft. Spiele erscheinen auch im Verlauf.
- **Grafik und Ton:** Bruno läuft mit PixiJS (WebGL, sonst Canvas) und Kenney-Grafiken, die Dinos stammen aus einem freien Dino-Set. Die Klotzkiste nutzt Kenney-Puzzle-Kacheln mit Edelsteinen und Funkel-Effekten. Alle Spiele haben echte Geräusche; Bruno, Klotzkiste und Ruhe-Ecke haben Hintergrundmusik, die beim Vorlesen leiser wird. Musik lässt sich im Elternbereich (🎮 Spiele) abschalten, alle Töne über den 🔊-Knopf. Quellen und Lizenzen: `assets/CREDITS.md`.
- **Gestaltung aller Spiele:** Titelbilder in der Übersicht, Kulissen hinter den Spielen, Kenney-Tiere statt Emoji (Merk-Zug, Logik-Detektiv, Eulen-Wache, Buchstabenland), Robo als Kenney-Roboter mit Blickrichtung, bunte Antwort-Knöpfe, Sternen-Funken bei richtigen Antworten, Sternen-Konfetti beim Gewinnen, Abendhimmel in der Ruhe-Ecke.
- Steuerung: Touch auf Tablets und Handys, Pfeiltasten und OK auf der Fire-TV-Fernbedienung, Tastatur im Browser.

## Android-App (Tablet, Fire-Tablet, Fire TV)

Die App unter `android/` ist eine schlanke Hülle um diese Web-App. Sie bringt Werbefilter, Sperrmodus,
Fernbedienung und Display-an-während-Video mit. Konto, Kanäle und Zeitkonto bleiben dieselben wie im Browser.

**Installieren:** Auf dem Gerät `https://bruno.lorzen.de/kinderkino-1.5.apk` öffnen und die Installation aus
unbekannten Quellen erlauben.

Es gibt zwei Fassungen: `kinderkino-1.5.apk` mit Werbefilter nur für die eigene Familie und
`kinderkino-freunde-1.5.apk` ohne Werbefilter zum Weitergeben. Die App zeigt jeder Familie die passende an.

- **Fire TV:** Im Amazon-Appstore die App **Downloader** installieren, darin `bruno.lorzen.de/kinderkino-1.5.apk`
  eingeben. Vorher unter *Einstellungen → Mein Fire TV → Entwickleroptionen → Apps unbekannter Herkunft*
  den Downloader freigeben. Kinderkino erscheint dann unter *Apps*.
- Bedienung mit der Fernbedienung: Pfeiltasten wählen, OK spielt ab, Zurück geht zurück,
  Play/Pause und Vor/Zurück steuern das Video.

**Sperrmodus (App nicht verlassen):**

| Stufe | Gerät | So geht's |
|---|---|---|
| App-Fixierung | Android-Tablet, Fire-Tablet | Startet automatisch. Lösen nur über den Elternbereich (PIN). |
| Startbildschirm | Android-Tablet | Elternbereich → „Als Startbildschirm festlegen“ → Kinderkino wählen. Home-Taste führt zurück in die App. |
| Voller Kiosk | Tablet **ohne** Google-/Amazon-Konto | einmalig per USB: `adb shell dpm set-device-owner de.lorzen.kinderkino/.AdminReceiver` |
| Fire TV | Fire TV | Amazon erlaubt weder Fixierung noch einen anderen Startbildschirm. Die Zurück-Taste verlässt die App nicht, die Home-Taste schon. Das Zeitlimit gilt trotzdem, auch geräteübergreifend. |

Den vollen Kiosk entfernt der Elternbereich („Geräteinhaber entfernen“). Danach kann die App normal
deinstalliert werden.

**Selbst bauen:** `cd android && gradle assembleEigenRelease assembleFreundeRelease` (Android-SDK 35, Java 17+). Signiert wird mit
`KK_KEYSTORE_FILE`, `KK_KEYSTORE_PASSWORD`, `KK_KEY_PASSWORD` (Alias `kinderkino`). Die fertige APK als
`downloads/kinderkino-<Version>.apk` (eigen) und `downloads/kinderkino-freunde-<Version>.apk` ablegen (alte Datei löschen, `APK_VERSION` in `js/native.js` anpassen),
dann liefert der Server sie mit aus. Updates lassen sich nur mit
**demselben** Schlüssel über eine installierte App spielen.

## Kanäle hinzufügen: mit oder ohne YouTube-API-Schlüssel

| | Ohne Schlüssel | Mit (kostenlosem) API-Schlüssel |
|---|---|---|
| Einzelvideo- und Playlist-Links | ✅ | ✅ |
| Kanal mit ID (`/channel/UC…`) | ✅ | ✅ |
| Kanal mit `@Name` | ❌ (Kanal-ID nötig) | ✅ |
| Videotitel | meist (über noembed.com) | immer |

## Tests

Automatische Tests liegen in `tests/` und laufen bei jedem Push als GitHub Action („Tests“).
Sie starten die App, einen frischen PocketBase-Server mit unseren Hooks und Migrationen sowie einen
Google-Drive-Nachbau und prüfen: alle Spiele starten, Elternbereich passt aufs Handy, sanftes Ende,
Aufnahme-Ecke (mit simulierter Kamera), Familienrechte, Datensicherung und Google-Drive-Ablauf.

```bash
cd tests && npm install && npx playwright install chromium
npm test                      # lädt PocketBase beim ersten Mal nach tests/.cache
PB_BIN=/pfad/zu/pocketbase npm test   # oder vorhandenes PocketBase verwenden
```

## Dateien

- `index.html`, `styles.css`: Bildschirme und Gestaltung
- `js/core.js`: Einstellungen, Zeitkonto, Sterne/Sticker, Navigation, PIN
- `js/youtube.js`: YouTube-Links, Data API, Playlists ohne Schlüssel auslesen
- `js/kid.js`: Startseite, Player, Uhr, Aufgaben, Sticker-Album
- `js/sync.js`: Elternkonto und Abgleich mit PocketBase (inkl. Echtzeit)
- `js/suggestions.js`: Liste und Filter für die Kanal-Vorschläge
- `js/parent.js`: Elternbereich, Anmeldung, App-Start
- `js/native.js`: Brücke zur Android-App, Fernbedienung (TV)
- `js/live.js`: Live-Ansicht, Verlauf, Kamera und Sprechen (WebRTC)
- `assets/`: Spielgrafiken, Geräusche, Musik (Quellen in `assets/CREDITS.md`); `vendor/pixi-legacy.min.js`: PixiJS für Bruno
- `games.css`, `js/games/`: Spiele (kit.js = Grundgerüst mit Levelauswahl, Sprachausgabe, Tönen, Fortschritt; je eine Datei pro Spiel)
- `android/`: Android-/Fire-TV-App (WebView, Werbefilter, Sperrmodus)
- `tools/bruno_sfx.py`: erzeugt die weichen Geräusche für Bruno
- `downloads/kinderkino-1.5.apk`, `downloads/kinderkino-freunde-1.5.apk`: fertige App zum Herunterladen
- `config.js`: optionale feste Server-Adresse
- `server/pb_migrations/`: Datenbank-Schema und Zugriffsregeln
- `server/pb_hooks/`: Begrenzung der Registrierung, YouTube-Proxy, Verbindungsserver und Aufräumen
- `Dockerfile`, `docker-compose.yml`, `server/entrypoint.sh`: Server und App in einem Container
- `vendor/pocketbase.umd.js`: PocketBase-JS-SDK 0.29.0 (MIT-Lizenz)
- `sw.js`, `manifest.webmanifest`, `icons/`: Offline-Start und Installierbarkeit
