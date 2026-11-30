# 🎬 Kinderkino

Eine Web-App (PWA) für Kinder: **nur von Eltern freigegebene YouTube-Kanäle und -Videos**,
mit **Tageslimit** und **Aufgaben, mit denen sich das Kind Bonus-Minuten verdienen kann**.
Läuft auf iPad, Android- und Fire-Tablets im Browser und lässt sich wie eine App auf den
Startbildschirm legen.

## Funktionen

**Für das Kind**
- Große Vorschaubilder, keine Suche, keine YouTube-Empfehlungen, keine Kommentare.
- Kanal-Leiste oben, um zwischen den freigegebenen Kanälen zu wechseln.
- Zeitbalken mit Restzeit. Gezählt wird nur, solange wirklich ein Video läuft.
- Ist die Zeit um, erscheint „Die Video-Zeit ist für heute vorbei“ mit den Aufgaben.
- Aufgabe antippen (z. B. 🪥 Zähne putzen), Mama oder Papa bestätigen per PIN, und es gibt Bonus-Minuten 🎉.
- Am Videoende zeigt die App eigene Vorschläge aus denselben Kanälen statt der YouTube-Vorschläge.
- Eine Schutzschicht über dem Player verhindert Klicks auf YouTube-Links, das Logo oder Werbung.

**Für Eltern (hinter einer 4-stelligen PIN, Schloss-Symbol 🔒)**
- Kanäle, Playlists oder einzelne Videos per Link freigeben. Einzelne Videos eines Kanals lassen sich ausblenden.
- Minuten pro Tag, getrennt für Mo–Fr und Sa/So.
- Höchstzahl an Bonus-Minuten pro Tag.
- Optional ein Zeitfenster (z. B. 7–19 Uhr), außerhalb dessen „Schlafenszeit“ angezeigt wird.
- Aufgaben frei anlegen: Emoji, Name, Minuten und wie oft pro Tag.
- Schnellaktionen: +5/+15/+30 Minuten, „für heute sperren“, Tag zurücksetzen, Tagesprotokoll.
- YouTube-Shorts ausblenden (Standard: an).
- Einstellungen per Kopieren und Einfügen auf weitere Tablets übertragen.

## Werbung – ehrlich gesagt

Die App nutzt den offiziellen eingebetteten YouTube-Player im datensparsamen Modus
(`youtube-nocookie.com`). Eingebettete Videos zeigen meist deutlich weniger Werbung als die
YouTube-App, und bei Kinderinhalten gibt es keine personalisierte Werbung. **Ganz ausschließen
lässt sich Werbung damit aber nicht.** Wirklich werbefrei wird es nur mit **YouTube Premium**:
Ist das Tablet im Browser mit einem Premium-Konto bei YouTube angemeldet, laufen auch die
eingebetteten Videos ohne Werbung. Werbeblocker oder inoffizielle YouTube-Nachbauten habe ich
bewusst nicht eingebaut. Sie verstoßen gegen die YouTube-Nutzungsbedingungen und gehen häufig kaputt.

## Installation

Die App besteht nur aus statischen Dateien (kein Server, kein Build-Schritt). Du musst sie
einmal über **HTTPS** veröffentlichen, z. B. kostenlos bei:

- **Netlify Drop** (app.netlify.com/drop): Ordner per Drag & Drop hochladen, fertig.
- **Cloudflare Pages** oder **GitHub Pages** (bei privaten Repos ist GitHub Pages kostenpflichtig).

Danach auf dem jeweiligen Gerät die Adresse öffnen und:

| Gerät | So wird es zur App |
|---|---|
| iPad (Safari) | Teilen-Symbol → „Zum Home-Bildschirm“ |
| Android (Chrome) | Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“ |
| Fire-Tablet (Silk) | Menü → „Zum Startbildschirm hinzufügen“ (oder Chrome per APK nutzen) |

Beim ersten Start legst du die Eltern-PIN fest und fügst Kanäle hinzu.

Zum lokalen Ausprobieren: `python3 -m http.server 8000` und dann `http://localhost:8000` öffnen.

### Kind „in der App halten“

Eine Web-App kann das Gerät nicht selbst sperren. Die Betriebssysteme haben dafür eingebaute Funktionen:
- **iPad:** *Geführter Zugriff* (Einstellungen → Bedienungshilfen → Geführter Zugriff), App dreimal mit der Seitentaste sperren.
- **Android:** *App-Fixierung* (Einstellungen → Sicherheit → App anpinnen).
- **Fire-Tablet:** im *Amazon Kids*-Profil nur Silk oder die installierte App erlauben, oder App-Fixierung nutzen.

## Kanäle hinzufügen: mit oder ohne API-Schlüssel

| | Ohne Schlüssel | Mit (kostenlosem) YouTube-API-Schlüssel |
|---|---|---|
| Einzelvideo-Links | ✅ | ✅ |
| Playlist-Links | ✅ | ✅ |
| Kanal mit ID (`/channel/UC…`) | ✅ | ✅ |
| Kanal mit `@Name` | ❌ (Kanal-ID nötig) | ✅ |
| Videotitel | meist (über noembed.com) | immer |

Die Kanal-ID findest du am Computer auf der Kanalseite: „…mehr“ → „Kanal teilen“ → „Kanal-ID kopieren“.
Eine Anleitung für den API-Schlüssel steht im Elternbereich unter „Optionen“.

## Datenschutz

Alle Einstellungen und Zeiten liegen nur lokal auf dem jeweiligen Gerät (`localStorage`).
Es gibt kein Konto und keinen eigenen Server. Externe Anfragen gehen nur an YouTube
(Player, Vorschaubilder, optional die Data API) und an noembed.com (Videotitel ohne API-Schlüssel).

## Später: echte Android-App

Die PWA lässt sich ohne Code-Änderung als Android-App verpacken, z. B. mit
[PWABuilder](https://www.pwabuilder.com) oder Bubblewrap (Trusted Web Activity).
Die APK kann man auf Android- und Fire-Tablets installieren.

## Dateien

- `index.html`: Bildschirme (Start, Player, Aufgaben, Schlafenszeit, Elternbereich, PIN)
- `app.js`: gesamte Logik (Zeitkonto, PIN, Quellen, Player, Elternbereich)
- `styles.css`: Gestaltung
- `sw.js`, `manifest.webmanifest`, `icons/`: Offline-Start und Installierbarkeit
