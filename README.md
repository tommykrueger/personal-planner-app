# Personal Development Planner

## Entwicklung

Voraussetzungen: Node.js und npm.

```sh
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## Bereitstellung mit Apache

Das Build-Verzeichnis `dist` ist das DocumentRoot. Die mitgelieferte
`.htaccess` leitet die Vue-Routen auf `index.html` weiter, damit sie auch beim
Neuladen direkt erreichbar sind. Dafür müssen `mod_rewrite` aktiviert und
`AllowOverride FileInfo` (oder `AllowOverride All`) für `dist` erlaubt sein.
Beim Hinzufügen neuer Routen muss die Regel in `public/.htaccess` ergänzt werden.

## Datensicherung

Unter **Einstellungen → Datenverwaltung** lassen sich alle Pläne einschließlich
Phasen und Zielen, Tracking-Einträge, Tagesnotizen und Einstellungen als
UTF-8-JSON herunterladen. Die Datei enthält persönliche Daten und sollte sicher
aufbewahrt werden. Sie kann über denselben Bereich wieder eingelesen werden.
Der Import zeigt eine Zusammenfassung und ersetzt nach ausdrücklicher
Bestätigung **alle** bestehenden App-Daten. Vorher empfiehlt sich ein eigener
Export des aktuellen Bestands.

Das Backup enthält `metadata` mit Anwendungsname, `formatVersion`,
`storageVersion` und `exportedAt` sowie `data` mit `plans`, `tracking`,
`dayNotes` und `settings`. Format- und Speicherversion müssen jeweils 1 sein;
andere Versionen werden abgelehnt. Dateien dürfen höchstens 10 MiB groß sein.
`exportService` liest ausschließlich über den bestehenden `StorageService`;
`importService` prüft JSON, Metadaten und alle Datensätze mit den vorhandenen
Storage-Validatoren. Unbekannte Felder in Datensätzen bleiben erhalten;
unbekannte Felder auf Backup- oder Metadatenebene werden ignoriert. Ungültige
oder unvollständige Dateien werden nicht geschrieben.

Vor dem Import speichert der Storage-Service den bisherigen Bestand als
Wiederherstellungspunkt im selben LocalStorage. Ist dafür nicht genügend Platz
vorhanden, wird nichts überschrieben. Nach einem Schreibfehler wird die
Wiederherstellung versucht. Schlägt auch sie fehl, bleibt der
Wiederherstellungspunkt erhalten und wird beim nächsten App-Start erneut
angewendet; bis dahin sind weitere Speicherzugriffe gesperrt. LocalStorage
bietet keine Transaktionen über mehrere Schlüssel: Ein gleichzeitiger Zugriff
aus anderen Tabs oder eine anhaltende Speicherstörung kann die Wiederherstellung
verhindern. Daher vor dem Import andere App-Tabs schließen und ein separates
Backup herunterladen. Die Stores werden erst nach erfolgreichem Import
aktualisiert. Es werden keine anderen Browserdaten exportiert oder ersetzt.

## Datenmodell

Die Interfaces liegen in `src/types/`: `DevelopmentPlan`, `DevelopmentPhase`,
`DevelopmentGoal`, `DailyTracking` und `UserSettings`. Kalenderdaten verwenden
`YYYY-MM-DD`, Zeitstempel ISO-8601 mit Zeitzone. IDs sind nicht leere Strings;
neue Datensätze müssen bei ihrer späteren Erstellung eine eindeutige ID erhalten,
beispielsweise mit `crypto.randomUUID()`. Phase und Ziel können zusätzlich
`createdAt` und `updatedAt`, Tracking zusätzlich `createdAt` enthalten. Diese
Metadaten sind optional, damit Daten entsprechend der ursprünglichen Guideline
gültig bleiben. Einstellungen sind ein einzelner Datensatz ohne eigene ID und
können ein `updatedAt` enthalten.

## Persistenz

- `src/services/storage/StorageAdapter.ts` definiert die austauschbare Schnittstelle.
  `get` liefert bei fehlendem Schlüssel `null`; ein gespeichertes JSON-`null` ist
  deshalb nicht zulässig und wird als Fehler behandelt.
- `LocalStorageAdapter.ts` kapselt den einzigen direkten LocalStorage-Zugriff und
  JSON. `StorageError.ts` unterscheidet ungültige Daten bzw. JSON, nicht verfügbaren
  Speicher, Speicherlimit, Serialisierungsfehler und Versionsfehler.
- `storageKeys.ts` definiert die separaten Schlüssel für Version, Pläne, Tracking
  und Einstellungen. `validation.ts` prüft die gespeicherte Struktur, Datumsformate
  und doppelte IDs innerhalb desselben Entitätstyps. Diese Prüfung ersetzt keine
  spätere fachliche Validierung.
- `StorageService.ts` liest und schreibt typisierte Datensätze über den Adapter.
  `index.ts` stellt die Anwendungsinstanz bereit. Fachlogik gehört in separate
  Services, nicht in den Adapter.
- `src/main.ts` initialisiert Speicher und Stores vor dem Start. Bei Fehlern
  erscheint ein Hinweis; die Ursache wird zusätzlich in der Browser-Konsole
  protokolliert.

## State Management

| Store (`src/stores/`) | Service (`src/services/`) | Aktionen |
| --- | --- | --- |
| `planStore` | `planService` | laden, erstellen, bearbeiten, aktivieren, archivieren, duplizieren, löschen; Getter `activePlan`, `planById` |
| `trackingStore` | `trackingService` | laden, `recordGoal` (anlegen oder ändern), `updateEntry`, `saveNote`; Getter `entriesByDate`, `entriesByPhase` |
| `settingsStore` | `settingsService` | laden, `updateSettings`, `setTheme`; Getter `theme` |

- `initializeStores(pinia)` prüft den Speicher und lädt alle Stores synchron, einmal
  pro Pinia-Instanz und vor dem Mounten.
- Services lesen vor jeder Änderung den gespeicherten Stand und schreiben nur bei
  echten Änderungen. Stores übernehmen den State erst nach erfolgreichem Speichern.
  Änderungen aus anderen Browser-Tabs erscheinen erst nach einer eigenen Änderung im
  betreffenden Store oder nach dem Neuladen.
- Änderungen erfolgen ausschließlich über Store-Aktionen; direkte Mutationen des
  States werden nicht gespeichert.
- Fehler werden als `ServiceError` (`not-found`, `validation`) oder `StorageError`
  geworfen und müssen später von der UI angezeigt werden.

### Regeln

- Höchstens ein Plan ist aktiv. Beim Aktivieren wird der bisherige auf `draft` gesetzt.
- Löschen entfernt auch das Tracking des Plans. Die UI muss vorher bestätigen lassen.
- Duplikate erhalten neue IDs, den Status `draft`, keine Termine und kein Tracking.
- Pro Ziel und Datum gibt es höchstens einen Tracking-Eintrag. Notizen gehören zu
  diesem Eintrag.

## Planverwaltung

- `/plans` (`PlansView`): Übersicht, Plan erstellen, bearbeiten, löschen.
- `/plans/:planId` (`PlanDetailView`): Phasen und Ziele verwalten, Phasen starten
  und abschließen.
- Die Logik für Phasen und Ziele liegt in `phaseService`, die Aktionen im `planStore`.
  Formulare und Services verwenden dieselben Prüfungen aus `src/utils/validation.ts`.
- Pro Plan ist höchstens eine Phase aktiv. Beim Start einer Phase wird die bisher
  aktive abgeschlossen und der Plan aktiviert.
- Enddatum = Startdatum + Dauer − 1 Tag (beide Tage zählen mit). Beim vorzeitigen
  Abschließen bleibt das geplante Enddatum stehen.
- Das Löschen einer Phase entfernt auch ihr Tracking.
- Der Planfortschritt ist der Anteil abgeschlossener Phasen.

## Tagesansicht

`/today` (`TodayView`) zeigt für den aktiven Plan die Ziele eines Kalendertags.

- Relevant ist die gestartete Phase, deren Laufzeit das Datum enthält; bei
  Überschneidungen die später gestartete. Die Logik liegt in `dayService`.
- Alle Häufigkeiten erscheinen vorerst täglich.
- Tagesfortschritt = erledigt / (alle Ziele − übersprungene). Offene Ziele und Tage
  ohne Tracking gelten nicht als fehlgeschlagen.
- Zukünftige Tage sind nur lesbar; `trackingService` lehnt Änderungen ab.
- Tagesnotizen (`DayNote`, eine je Plan und Datum) liegen unter
  `personal-development-planner:day-notes` und werden mit dem Plan gelöscht.

## Kalender

`/calendar` (`CalendarView`) zeigt die Monate des aktiven Plans (Wochenbeginn Montag).

- Farben: 100 %, ab 75 %, ab 40 %, darunter; berechnet aus den am Tag anwendbaren
  Zielen wie in der Tagesansicht (übersprungene zählen nicht).
- Grau: nichts dokumentiert, nur „offen“, keine Phase oder alle Ziele übersprungen.
- `useCalendar` liefert das Monatsraster, `calendarService` die Tagesbewertung.
- Ein Klick öffnet `/today?date=JJJJ-MM-TT`.
- Vorzeitig abgeschlossene Phasen gelten nur bis zu `completedAt`. Phasen ohne
  dieses Feld (ältere Daten) gelten bis zum geplanten Enddatum.

## Statistiken

Die Berechnungen liegen in `services/statisticsService.ts`. Das Dashboard zeigt die
Kennzahlen des aktiven Plans, `/statistics` die Auswertung je gestarteter Phase.
Diagramme rendert `components/statistics/BaseChart.vue` (Chart.js, wird nachgeladen).

- Gewertet werden nur dokumentierte Tage (mindestens ein Status außer „offen“) bis heute.
  Andere Tage erscheinen als Lücke, nicht als 0 %.
- Zielerreichung: erledigt / (erledigt + fehlgeschlagen + offen), über alle Ziel-Tage
  summiert. Übersprungene zählen nicht; ohne wertbare Ziele wird „–“ angezeigt.
- Fortschritt der Phase: zeitlich (Tag x von y).
- Erfolgsserie: dokumentierte Tage mit 100 % in Folge, über alle Phasen des Plans.
  Undokumentierte und vollständig übersprungene Tage unterbrechen sie nicht;
  heute bricht sie erst bei einem Fehlschlag ab.
- Phasenauswertung: zeigt zusätzlich die Tagesnotizen aus der Laufzeit der Phase.
- Wochen- (ab Montag) und Monatstrends: über alle gestarteten Phasen des Plans,
  Anzahlen werden summiert statt Tageswerte gemittelt.

### Initialisierung und Schema-Version

Schema-Version 1 speichert die Version separat als JSON-Zahl. Die Initialisierung
prüft Version und **alle** vorhandenen Daten, bevor sie fehlende Datensätze mit
Standards ergänzt. Vorhandene gültige Werte werden dabei nicht neu geschrieben.
Fehlt die Version, werden bereits vorhandene Daten nur bei gültigem Schema 1
übernommen und die Version anschließend ergänzt. Die Version wird zuletzt
geschrieben; nach einem Schreibfehler kann die Initialisierung erneut versucht
werden. LocalStorage bietet keine Transaktion über mehrere Schlüssel.

Ungültige oder unbekannte ältere und neuere Versionen werden nicht automatisch
überschrieben oder zurückgesetzt. Es gibt noch keine ältere veröffentlichte
Schema-Version und daher keine migrationspflichtigen Datenformate. Bei einer
künftigen Änderung muss eine explizite, getestete Migration vor der Erhöhung der
Version ergänzt werden; unbekannte Versionen bleiben bis dahin gesperrt.

Fehler bei Lese-, Schreib- und Löschoperationen werden als `StorageError`
weitergegeben. Insbesondere werden ungültige Daten und Speichermangel nicht
als leere Daten oder erfolgreiche Speicherungen ausgegeben. Der Adapter und
Service lassen sich für Tests oder eine spätere Persistenzlösung austauschen.
