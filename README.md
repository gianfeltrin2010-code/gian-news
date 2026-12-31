# Gian News

News, der Film «Dein Tag», kurze Briefings, Planer, Assistent und Depot als installierbare App: https://gianfeltrin2010-code.github.io/gian-news/

Alles läuft ohne KI-Anbieter und ohne laufende Kosten. Übersetzungen und Zusammenfassungen rechnet ein offenes Sprachmodell (Qwen3.5-35B-A3B, Apache 2.0, mit llama.cpp) direkt in GitHub Actions; jede Zahl wird gegen die Quelle geprüft. GitHub Actions holt etwa alle 15 Minuten Nachrichten, Videos und Kurse, baut dreimal am Tag ein Briefing mit Tonspur.

## Installieren
- iPhone: Seite in Safari öffnen, Teilen, «Zum Home-Bildschirm».
- Windows und Android: Seite in Chrome oder Edge öffnen, «App installieren».

## Was wo liegt
- `config/feeds.json`: Nachrichtenquellen, Suchen und Videokanäle
- `config/symbols.json`: Titel, deren Kurse abgefragt werden
- `scripts/`: Abruf, Sortierung, Briefing, Stimme
- `scripts/ki.py`, `scripts/shorts.py`: Übersetzen, Zusammenfassen, eigene Kurzfilme mit Stimme (Ablauf `ki.yml`, Branch `ki`)
- `scripts/film.py`: der Film «Dein Tag», dreimal am Tag: Szenen, Stimme und selbst berechnete Musik. Depot und Termine setzt erst das Gerät ein.
- `site/`: die App
- `site/hub.gs.txt`: das private Google-Script (Kalender, Mails, Abgleich, Mitteilungen)
- Branch `data`: letzter Stand der Daten, wird bei jedem Lauf ersetzt

## Privates
Das Repository ist öffentlich. Bestand, Interessen und Gemerktes liegen nur im Speicher des Geräts und, falls verbunden, im eigenen Google-Script. Dessen Adresse und Schlüssel stehen nie im Repository. Mitteilungen verschickt das Google-Script selbst, verschlüsselt nach RFC 8291. Push-Adressen kommen nie ins Repository.

## Bedienung über Issues
Die App öffnet vorausgefüllte Issues, um einen neuen Titel abzufragen (`symbol: KO`). Nur Issues des Besitzers werden bearbeitet.

Stimme: [Piper](https://github.com/OHF-Voice/piper1-gpl) mit «Thorsten». Schrift: Mona Sans (SIL OFL). QR-Code: qrcode-generator von Kazuhiko Arase (MIT). «Heute vor Jahren»: Wikipedia, CC BY-SA 4.0.

Die Bergfotos in `site/foto/` stammen von Unsplash (Unsplash-Lizenz), die Schrift Mona Sans steht unter der SIL Open Font License.
