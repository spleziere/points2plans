# points2plans

Statische Website für einen Scan-to-Plan / Scan-to-BIM-Service: Punktwolke (.ply, .obj) hochladen, IFC, DWG oder PDF herunterladen.

Kein Build-Schritt, keine Abhängigkeiten. Reines HTML, CSS und JavaScript.

```
index.html        Startseite mit Punktwolken-Viewer, Upload-Formular, Preisen
i18n.js           Übersetzungen Englisch und Spanisch
impressum.html    Impressum / Aviso legal, DE/EN/ES (Platzhalter ausfüllen!)
datenschutz.html  Datenschutzerklärung DE/EN/ES (Platzhalter ausfüllen!)
legal.css         Styles der Rechtsseiten
legal.js          Sprachwahl der Rechtsseiten
upload-worker/    Cloudflare-Worker für große Uploads (R2-Speicher in der EU)
favicon.svg       Icon
.nojekyll         sagt GitHub Pages, die Dateien unverändert auszuliefern
```

## Auf GitHub Pages veröffentlichen

1. Auf github.com ein neues Repository anlegen, z. B. `points2plans`.
2. Alle Dateien aus diesem Ordner hochladen (inklusive `.nojekyll`).
   Im Browser: „Add file → Upload files“. Oder im Terminal:
   ```bash
   git init && git add . && git commit -m "Erste Version" && git branch -M main
   git remote add origin https://github.com/DEIN-NAME/points2plans.git
   git push -u origin main
   ```
3. Im Repository: **Settings → Pages → Source: Deploy from a branch → main / (root)** → Save.
4. Nach ca. 1 Minute ist die Seite unter `https://DEIN-NAME.github.io/points2plans/` erreichbar.

### Eigene Domain: points2plans.com (gekauft bei INWX)

Die Datei `CNAME` mit `points2plans.com` liegt schon im Ordner.

1. Domain bei einem Registrar kaufen (z. B. INWX, Namecheap, Cloudflare).
2. DNS beim Registrar einstellen:
   - für `www.points2plans.eu`: CNAME auf `DEIN-NAME.github.io`
   - für `points2plans.eu` ohne www: A-Records auf
     `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
3. In **Settings → Pages → Custom domain** die Domain eintragen (GitHub legt dann eine `CNAME`-Datei an) und **Enforce HTTPS** aktivieren.

## Sprachen (DE / EN / ES)

Die Seite ist in `index.html` auf Deutsch geschrieben. `i18n.js` enthält zu jedem deutschen Text die englische und spanische Fassung.

- Die Sprache wird so gewählt: `?lang=en` in der Adresse, sonst die zuletzt gewählte Sprache, sonst die Browsersprache, sonst Deutsch.
- Direkte Links: `…/?lang=en`, `…/?lang=es`. Deutsch ist die Adresse ohne Zusatz.
- **Text ändern:** in `index.html` den deutschen Text ändern und in `i18n.js` den Schlüssel (links) genauso anpassen. Fehlt ein Eintrag, bleibt die Stelle deutsch.
- **Weitere Sprache:** Kürzel in `langs` ergänzen, in jedem Eintrag unter `text` eine Zeile hinzufügen, einen Block unter `dyn` und `meta` anlegen und in `index.html` einen Button im Bereich `class="lang"` ergänzen.
- Impressum und Datenschutz enthalten alle drei Sprachen in einer Datei und zeigen die zuletzt gewählte Sprache.
- Für Google: Weil die Übersetzung im Browser passiert, indexiert Google meist nur die deutsche Fassung. Wenn englische und spanische Suchtreffer wichtig werden, später je Sprache eine eigene Seite erzeugen (`/en/`, `/es/`).


## Versionen: 2D jetzt, 3D später

- **`main`** (live): nur 2D-Pläne als DWG und PDF, IFC/BIM erscheint als Kachel „Demnächst“.
- **`version-mit-bim`** (Branch auf GitHub): die vollständige Version mit IFC, LOD-Auswahl und 3D-Ansicht im Viewer. Nicht löschen.

**3D später wieder einschalten:** Am einfachsten auf GitHub einen Pull Request von `version-mit-bim` nach `main` öffnen und die Texte prüfen. Oder in `index.html` von `main` von Hand:
1. Den auskommentierten BIM-Button im Viewer wieder einkommentieren (`<!-- 3D später … -->`).
2. `const order = ['cloud','plan']` auf `['cloud','plan','bim']` ändern.
3. Upload-Formular, Preistabelle und Formate aus `version-mit-bim` übernehmen.

## Anfrage-Postfach

Besucher schreiben über das Postfach eine Anfrage. Sie landet als E-Mail in Ihrem Postfach, mit Name, E-Mail-Adresse, Nachricht, Auswahl (Formate, Umfang, Maßstab, Fläche, Preis), Download-Links zu den hochgeladenen Dateien oder einem fremden Link (WeTransfer usw.).

- **Text der Anfrage:** über **FormSubmit** (formsubmit.co), kostenlos, ohne Konto. Die Seite wartet auf die Antwort von FormSubmit und zeigt nur bei echtem Erfolg „Anfrage ist angekommen“, sonst eine Fehlermeldung.
- **Dateien:** über den eigenen **Cloudflare-Worker** (`upload-worker/`) in einen R2-Speicher in der EU, bis 20 GB je Datei, in 50-MB-Teilen mit Fortschrittsanzeige und automatischer Wiederholung. Die Mail enthält pro Datei einen geheimen Download-Link. Dateien werden nach 180 Tagen automatisch gelöscht.
- Pflicht-Checkbox Datenschutz (nicht vorausgewählt) vor dem Senden.
- Ist `uploadEndpoint` in `index.html` leer, gilt der alte Weg: Anhänge bis 10 MB direkt über FormSubmit. **Achtung:** FormSubmit speichert Anhänge nicht. Kommt die Mail nicht an, ist die Datei verloren.

**FormSubmit einrichten (einmalig, schon erledigt):** Eine erste Anfrage an `https://formsubmit.co/IHRE-ADRESSE` senden, in der Aktivierungs-Mail auf **Activate Form** klicken und die Zeichenfolge als `formEndpoint` eintragen.

**Verlorene Anfrage wiederfinden:** `https://formsubmit.co/api/get-apikey/IHRE-ADRESSE` öffnen, der Schlüssel kommt per Mail. Dann `https://formsubmit.co/api/get-submissions/SCHLÜSSEL` öffnen: alle Anfragen der letzten 30 Tage (ohne Dateien, höchstens 5 Abrufe pro Tag).

## Große Dateien: Cloudflare R2 einrichten

Einmalig, etwa 15 Minuten, ohne Terminal. Kostenlos bis 10 GB Speicher.

1. Konto anlegen auf https://dash.cloudflare.com/sign-up und E-Mail bestätigen. Eine Domain muss nicht zu Cloudflare umziehen.
2. **R2 aktivieren:** links **R2 Object Storage** → *Purchase R2 / Get started*. Cloudflare fragt nach einer Zahlungsart, berechnet aber nichts, solange der Gratis-Rahmen reicht (10 GB, 1 Mio. Schreibvorgänge im Monat).
3. **Bucket anlegen:** *Create bucket* → Name `points2plans-scans` → *Location*: **Specify jurisdiction → European Union (EU)** → *Create bucket*.
4. **Automatisch löschen:** im Bucket → *Settings* → *Object lifecycle rules* → *Add rule* → Name `nach-6-monaten`, für alle Objekte, **Delete objects after 180 days** und *Abort incomplete multipart uploads after 1 day* → speichern.
5. **Worker anlegen:** links **Compute (Workers) → Workers & Pages** → *Create* → *Start with Hello World* → Name `points2plans-upload` → *Deploy*. Dann *Edit code*, den gesamten Inhalt durch `upload-worker/worker.js` ersetzen → *Deploy*.
6. **Worker verbinden:** im Worker → *Settings* → *Bindings* → *Add* → *R2 bucket* → Variablenname `SCANS`, Bucket `points2plans-scans` (EU) → speichern.
7. **Variablen:** *Settings* → *Variables and Secrets* → *Add*:
   - Typ *Text*, Name `ALLOWED_ORIGINS`, Wert `https://points2plans.com,https://www.points2plans.com`
   - Typ *Secret*, Name `LINK_SECRET`, Wert: ein langer Zufallstext (z. B. 40 Zeichen aus einem Passwort-Generator). Nicht weitergeben, er schützt die Download-Links.
   → *Deploy*.
8. **Adresse eintragen:** Die Worker-Adresse steht oben im Worker, z. B. `https://points2plans-upload.DEIN-NAME.workers.dev`. Öffnet man sie, steht dort „points2plans upload: ok“. In `index.html` eintragen: `uploadEndpoint: "https://points2plans-upload.DEIN-NAME.workers.dev"`.
9. Testen: auf der Website eine kleine .ply hochladen, die Mail abwarten, den Link anklicken.

Die hochgeladenen Dateien siehst du auch direkt im Dashboard unter R2 → `points2plans-scans`, sortiert nach Datum.

Wer lieber das Terminal nutzt: im Ordner `upload-worker/` `npx wrangler deploy` und `npx wrangler secret put LINK_SECRET` (Einstellungen stehen in `wrangler.toml`).

## Was bis zum echten Betrieb fehlt

### Muss vor dem Livegang erledigt sein
- **Impressum (Aviso legal) und Datenschutz ausfüllen.** Pflicht nach spanischem LSSI und DSGVO: Name, Anschrift, NIF, E-Mail. Alle blau markierten `[…]`-Stellen ersetzen.
- **Schriften selbst hosten.** Google Fonts direkt einzubinden wurde in Deutschland bereits abgemahnt (LG München, 2022). Die drei Schriften (Archivo, Inter Tight, JetBrains Mono) über https://gwfh.mranftl.com herunterladen, in einen Ordner `fonts/` legen und die `<link … fonts.googleapis.com>`-Zeilen durch `@font-face`-Regeln ersetzen.
- **Inhalte prüfen.** Preise, Lieferzeiten, „±30 mm“, und „Ende-zu-Ende verschlüsselt“ (nur noch in i18n.js) sind Platzhalter aus dem Mockup. Nur stehen lassen, was wirklich stimmt.

### Für echte Aufträge (Backend)
- **Upload großer Dateien:** erledigt über Cloudflare R2 (siehe oben). Später denkbar: Fortsetzen nach Neuladen der Seite.
- **Kleiner API-Server** (z. B. Node, Python oder Supabase / Firebase-Funktionen): legt Aufträge an, gibt Upload-URLs aus, speichert den Status.
- **Bezahlung:** z. B. Stripe Checkout (Karte, SEPA, Rechnung für Firmen).
- **E-Mails:** Auftragsbestätigung, Rückfragen bei Lücken im Scan, „Ihre Dateien sind fertig“ (z. B. Postmark, Brevo).
- **Kundenbereich:** Login per E-Mail-Link, Liste der Aufträge, Downloads per zeitlich begrenzten Links.
- **Interner Bereich** für die Bearbeitung: Aufträge sehen, Dateien abholen, Ergebnisse hochladen, Status setzen.

### Rechtliches für Geschäftskunden
- **AGB** mit Leistungsbeschreibung, Genauigkeit, Haftung und Nachbesserung.
- **Auftragsverarbeitungsvertrag (AVV)**, denn Scans von Wohnungen und Büros sind oft personenbezogen.
- **Widerrufsbelehrung**, falls auch Privatpersonen bestellen dürfen.

### Die eigentliche Leistung
- Wer modelliert? Ein eigenes Team, Freelancer oder eine Software (z. B. teilautomatische Wanderkennung). Daraus ergeben sich die Lieferzeiten und Preise auf der Seite.
- Beispieldateien zum Download (eine echte IFC, DWG und PDF) schaffen viel Vertrauen.

### Sinnvoll, aber nicht dringend
- Professionelles Gegenlesen der englischen und spanischen Texte, vor allem der Fachbegriffe.
- Vorschaubild für Social Media (`og:image`, 1200 × 630 px).
- Datenschutzfreundliche Statistik ohne Cookies (z. B. Plausible, Simple Analytics).
