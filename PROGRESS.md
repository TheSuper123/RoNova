# Postęp RoNova

## Backend i symulacja Patronite

- Dodano wewnętrzny kontrakt adaptera Patronite i lokalny symulator. Jednorazowy kod przypisuje potwierdzenie do konkretnej sesji konta RoNova. Baza wymusza unikalne przypisanie patronatu.
- Backend zapisuje wersjonowane dane patronatu i wyznacza Pro z opłaconych okresów. Rekoncyliacja odrzuca starsze migawki. Rezygnacja pozostawia aktualny okres, zwrot usuwa uprawnienie wynikające z danej wpłaty, a wygaśnięcie działa również bez zadania synchronizacji.
- Pro chroni synchronizację notatek i historię rewizji. Eksport i usunięcie konta działają niezależnie od Pro.
- Weryfikacja obejmuje pięć testów HTTP i bazy SQLite. Użyto Node.js 24 i SQLite z biblioteki standardowej do lokalnego prototypu. Docelową bazą według Masterplanu pozostaje PostgreSQL.

## Blokady i decyzje przed wdrożeniem

- Patronite. Oficjalny kontrakt identyfikacji patrona, odczytu wpłat, rozliczania zwrotów i dostawy zdarzeń pozostaje do weryfikacji. Patrz [projekt integracji](docs/patronite.md). Adapter symulowany nie łączy się z Patronite. W usłudze demo nie ma produkcyjnego checkoutu, webhooka ani awaryjnego panelu administracyjnego.
- Produkcyjne konta. Trzeba podłączyć docelowego dostawcę tożsamości, PostgreSQL, harmonogram, limity, telemetrię awarii oraz politykę retencji rewizji. Obecne tokeny są wystawiane przez lokalny proces demo lub testy.
- Moduły oparte na danych Roblox pozostają za bramką źródłową z Masterplanu. Dalsza praca lokalna może wykorzystywać dane wpisane samodzielnie przez użytkownika.
