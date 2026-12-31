# Gian News

News-Portal, Reels, Vorlesen und Depot als installierbare App: https://gianfeltrin2010-code.github.io/gian-news/

Alles läuft ohne KI-Aufrufe und ohne laufende Kosten. GitHub Actions holt etwa alle 15 Minuten Nachrichten, Videos und Kurse, baut dreimal am Tag ein Briefing mit Tonspur und verschickt Eilmeldungen.

## Installieren
- iPhone: Seite in Safari öffnen, Teilen, «Zum Home-Bildschirm».
- Windows und Android: Seite in Chrome oder Edge öffnen, «App installieren».

## Was wo liegt
- `config/feeds.json`: Nachrichtenquellen, Suchen und Videokanäle
- `config/symbols.json`: Titel, deren Kurse abgefragt werden
- `scripts/`: Abruf, Sortierung, Briefing, Stimme, Mitteilungen
- `site/`: die App
- Branch `data`: letzter Stand der Daten, wird bei jedem Lauf ersetzt

## Privates
Das Repository ist öffentlich. Bestand, Interessen und Gemerktes liegen nur im Speicher des Geräts. Push-Adressen kommen verschlüsselt an; lesen kann sie nur der Lauf mit dem Secret `PUSH_KEYS`.

## Bedienung über Issues
Die App öffnet vorausgefüllte Issues, um ein Gerät anzumelden (`push`) oder einen Titel abzufragen (`symbol: KO`). Nur Issues des Besitzers werden bearbeitet.

Stimme: [Piper](https://github.com/OHF-Voice/piper1-gpl) mit «Thorsten». Schrift: Schibsted Grotesk (SIL OFL). «Heute vor Jahren»: Wikipedia, CC BY-SA 4.0.
