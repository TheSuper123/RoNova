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

## Lokalna biblioteka Chromium

- Dodano prototyp Manifest V3 bez uprawnień do stron, z popupem i osobnym panelem biblioteki. Obsługuje ręczne dodawanie, edycję, usuwanie, tagi, prywatne notatki, wyszukiwanie i eksport JSON. Adres zapisu zachowuje identyfikator gry i usuwa parametry śledzenia.
- Prototyp wykorzystuje natywne API Chromium oraz JavaScript. Wybór WXT lub Plasmo i React jest kolejnym etapem przewidzianym w Masterplanie. Biblioteka lokalna nie jest jeszcze połączona z backendem.
- Siedem testów automatycznych przechodzi. Osobna próba HTTP potwierdziła połączenie z symulowanym patronatem, aktywację Pro i zapis rewizji przez lokalny proces demo.
- Chromium w tym środowisku blokuje ładowanie rozszerzeń rozpakowanych polityką administratora. Test modelu biblioteki i składni przeszedł, a etap testowania interfejsu w przeglądarce wymaga dozwolonego profilu Chromium.

## Game Passport

- Przegląd wszystkich modułów i bramek zapisano w [backlogu](docs/backlog.md).
- Game Passport obsługuje status, ocenę, cel, kolekcję, gatunek, język i tryb gry oraz ulubione, przypięcie i archiwizację. Starsze wpisy nadal są widoczne i edytowalne.
- Osiem testów i kontrola składni modułu interfejsu przeszły.

## Nova Discover

- Porównanie 2–4 własnych gier, pola brakujące jako Unknown, lokalne preferencje i opt-in do rankingu z konkretnymi kryteriami. Bez zapytań do Roblox.
- Dziesięć testów przeszło, w tym ranking i porównania.

## Appearance i Shield

- Nawigacja do sekcji panelu, motyw systemowy/jasny/ciemny, dwie większe skale tekstu, gęstość, kontrast, skupienie i przełącznik Discover. Import i eksport ustawień używa walidowanego JSON.
- Shield odczytuje przyznane uprawnienia rozszerzenia i klasyfikuje linki bez otwierania adresu. Dwanaście testów automatycznych przeszło.

## Synchronizacja Pro

- Dodano strukturę workspace z kolekcją przy wpisie, prywatnymi notatkami i szablonami. Backend waliduje rozmiary, postać adresów i unikalne identyfikatory. Zachowano zapis starszego klienta z samym polem notes.
- Endpoint odczytu bieżącej wersji i przywracanie do nowej rewizji, z kontrolą wersji i uprawnienia. Dodano unieważnienie wszystkich sesji danego konta.
- Trzynaście testów przeszło, w tym odtworzenie wersji, konflikt i izolacja sesji.

## Panel webowy

- Dodano panel Next.js/React z widokiem konta, notatką Pro i historią rewizji, odtwarzaniem, eksportem i usuwaniem konta. Diagnostyka trybu demo jasno oznacza symulowane wpłaty.
- Tryb demo ograniczono do pętli zwrotnej i jawnego włączenia. Trasy panelu weryfikują pochodzenie operacji zapisu, zapisują token sesji w ciasteczku HttpOnly/SameSite Strict i kierują wyłącznie do wskazanych tras API.
- Build Next.js, sprawdzanie typów i `npm run test:web` przeszły. Test objął nieprawidłowe pochodzenie, sesję, aktywację Pro, zapis, konflikt i unieważnienie sesji. Logowanie produkcyjne pozostaje osobnym zadaniem.

## Pakiet rozszerzenia

- Rozszerzenie buduje się przez WXT jako Manifest V3. Popup React/TypeScript umożliwia szybki ręczny zapis do tej samej biblioteki. Nie wymaga uprawnień do kart ani dostępu do stron. Panel opcji zachowuje dotychczasowe moduły.
- Przeszły sprawdzanie typów, build WXT i kontrola manifestu/CSP. Start paczki w zarządzanym Chromium pozostaje zablokowany przez politykę administratora.

## Session Planner i dziennik

- Lokalny timer z pauzą, celem i zapisaniem w dzienniku oraz ręczne wpisy bez deklarowanego czasu gry. Po ponownym otwarciu liczy z zapisanych znaczników czasu. Osiągnięcie celu zgłaszane jest w otwartym panelu.
- Przeszło piętnaście testów, build WXT i kontrola paczki. Systemowe powiadomienia i przypomnienia na konkretne daty pozostają w backlogu.

## Kopie biblioteki

- Zweryfikowany import kopii v1 odtwarza starsze i obecne wpisy Passport. Nieprawidłowe linki lub duplikaty odrzucają całą kopię przed zapisem. Przywracanie oraz wyczyszczenie biblioteki wymagają świadomego potwierdzenia w interfejsie.
- Siedemnaście testów, pakowanie WXT i kontrola manifestu przeszły.

## Lokalny Market planner

- Własna lista z etykietami, kosztami wpisanymi ręcznie, budżetem i odnośnikami do oficjalnych kart. Brak ceny jest oddzielony od zera i widoczny przy kalkulacji. Moduł nie wykonuje transakcji ani nie pobiera cen.
- Dziewiętnaście testów, build WXT i kontrola manifestu przeszły. Alerty cenowe pozostają zależne od autoryzacji źródła.

## PostgreSQL

- Migracje tworzą konta, sesje, patronaty i rewizje, z RLS oraz osobną rolą aplikacji. Transakcje ustawiają tożsamość z uwierzytelnionej sesji. Zapis rewizji blokuje wiersz konta przed sprawdzeniem wersji.
- HTTP obsługuje adapter SQLite i PostgreSQL. Dodano lokalny launcher z klientem pg i symulacją płatności, testy migracji i RLS w rzeczywistym silniku PostgreSQL uruchomionym przez PGlite. Nie testowano połączenia do osobnego serwera TCP ani wdrożenia zarządzanego.
- Dwadzieścia testów, typy API i test HTTP panelu przeszły. Uwierzytelnianie produkcyjne, harmonogram chmurowy i konfiguracja infrastruktury pozostają osobnymi zadaniami.

## Test przeglądarkowy panelu

- Playwright z lokalnym Chromium potwierdził panel w wąskim widoku, logowanie, powiązanie patronatu, zapis i przywrócenie rewizji, pobranie danych, unieważnienie sesji i brak błędów JavaScript. Wpis zawierający znaki HTML pozostał zwykłym tekstem.
- Test HTTP i Chromium przeszły. Test nie wymagał instalacji rozszerzenia w zarządzanym Chromium.

## Game Radar na własnych danych

- Import lokalnych obserwacji udostępnionych przez użytkownika, okresy 24h/7d/30d/90d, ostatni pomiar, zmiana bezwzględna i procent, pokrycie okresu, sygnalizacja luk i wykres ostatnich próbek. Ranking wzrostu wymaga co najmniej trzech pomiarów.
- Przeszło 21 testów i build rozszerzenia. Brak automatycznego źródła, retencji chmurowej i alertów o cudzych grach. Dane nie wychodzą poza lokalny magazyn.

## Nova Creator

- Prywatne lokalne projekty, notatki, daty planowanej premiery, edycja i odhaczanie list oraz eksport. Integracja Open Cloud nadal wymaga zatwierdzenia aplikacji, zakresów i źródła.
- Przeszły 22 testy, build i weryfikacja rozszerzenia.

## Przenoszenie bibliotek między urządzeniami

- Panel Pro importuje kopię biblioteki rozszerzenia jako nową rewizję i eksportuje ją do tego samego formatu. Użytkownik może wyszukiwać zapisy w panelu. Transfer zachowuje dane Passport i nadal wymaga uprawnienia serwerowego. To transfer plikowy z udziałem użytkownika. Automatyczny sync rozszerzenia pozostaje otwarty.
- Przeszły 23 testy, build panelu i testy HTTP i Chromium. Chromium potwierdził import biblioteki, jej zapis i pobranie kopii.

## Limity i retencja

- Zapis workspace jest ograniczony transakcyjnie do 12 rewizji na minutę na konto. Każdy zapis zachowuje ostatnie 50 rewizji. Proxy HTTP ma dodatkowy limit w obrębie procesu i ograniczoną pamięć liczników. Dla wdrożenia wieloinstancyjnego nadal potrzebny jest wspólny limit na brzegu sieci.
- Przeszło 25 testów, w tym retencja, odtworzenie po przekroczeniu limitu i migracje PostgreSQL. `npm audit` nie zgłosił podatności w aktualnie zainstalowanych zależnościach.

## Lens i prywatne zakładki serwerów

- Lens pokazuje publiczny identyfikator gry lub przedmiotu na podstawie wpisanego adresu. Można skopiować oczyszczony publiczny link. Linki do serwerów są osobnymi zakładkami lokalnymi, bez eksportu do Pro i bez automatycznego dołączania czy odpytywania graczy.
- Przeszło 27 testów, budowanie i kontrola manifestu. Integracja z DOM Roblox, sortowanie serwerów i metryki należą do zadań zależnych od zatwierdzenia źródła i zasad.

## Przypomnienia lokalne

- Dodano terminy z lokalną datą, status po upływie terminu i przywracanie alarmów przy starcie rozszerzenia. Użytkownik może przyznać i odebrać opcjonalne uprawnienie do powiadomień. Shield pokazuje bieżący stan dostępu. Dane przypomnień nie opuszczają urządzenia.
- Przeszło 28 testów i kontrola Manifest V3 z alarmami i opcjonalnymi powiadomieniami. Faktyczna dostawa powiadomień systemowych czeka na test w Chromium dopuszczającym ładowanie paczki.

## Nawigacja i testy panelu rozszerzenia

- Panel ma osobne widoki z adresowaniem fragmentem URL, bieżącą pozycją nawigacji i obsługą ukrycia Discover. Układ dostosowuje się do wąskiego okna.
- Build, 29 testów i Playwright na zbudowanym panelu potwierdziły zapis i odczyt biblioteki, porównania, preferencje, wygląd, Shield i timer. Test używa zwykłej karty z symulacją magazynu. Polityka Chromium nadal blokuje test właściwej instalacji i service workera.

## Tożsamość w konfiguracji HTTPS

- OIDC Authorization Code z PKCE, parametrami state i nonce oraz weryfikacją podpisu ID tokenu. Panel przekazuje backendowi krótkotrwałe podpisane potwierdzenie. PostgreSQL rejestruje jego jednokrotne użycie w tej samej transakcji co wystawienie sesji. Zwykłe wylogowanie unieważnia wybraną sesję.
- Przeszło 31 testów, typy API, build Next.js, test HTTP, Chromium oraz lokalny test OIDC z TLS, odrzuceniem zmienionego state i ważnością ciasteczka. Osobna próba przez TCP z PostgreSQL 17 potwierdziła migracje, RLS, odrzucenie ponownego użycia potwierdzenia, konflikt równoległych zapisów i unieważnienie sesji.
- Nie wykonano integracji z rzeczywistym dostawcą tożsamości i nie uruchomiono konfiguracji publicznej. Brak oficjalnego kontraktu Patronite nadal blokuje płatności.

## Synchronizacja rozszerzenia

- Dodano limitowane połączenia urządzeń oraz synchronizację biblioteki po świadomym włączeniu. Token z odrębnym zakresem nie otwiera operacji konta i nie może czytać ani pisać prywatnych notatek i szablonów workspace poza danymi gier. Użycie tokenu i zapis ponownie sprawdzają Pro, a web może unieważnić połączenia.
- Rozszerzenie odkłada zapis po zmianach, sprawdza aktualizacje w tle i lokalnie zachowuje pracę przy braku sieci. Konflikty wymagają wyboru kopii. Build domyślny bez hosta, build synchronizacji z jednym opcjonalnym hostem i osobnym sprawdzaniem originu.
- Przeszły 33 testy, typy API i rozszerzenia, build Next.js i WXT, kontrola manifestu sync oraz Playwright dla parowania, wysyłania, sytuacji konfliktu, pobrania i unieważnienia. Faktyczna praca service workera i uprawnienia sieciowe czekają na środowisko pozwalające zainstalować MV3.

## Szablony Workspace Pro

- Panel tworzy, edytuje i usuwa prywatne szablony w ramach wersjonowanego workspace. Użycie szablonu dopisuje treść do edytowanej notatki bez automatycznego zapisu. Backend sprawdza uprawnienie i wersję.
- Build i test Chromium przeszły. Test dodatkowo zapisał szablon i użył go w notatce.

## Język rozszerzenia

- Panel rozszerzenia pozwala przełączać EN/PL i zapamiętuje wybór. Przetłumaczono nawigację, formularze i główne widoki z obsługą atrybutu lang. Wpisy użytkownika zachowują oryginalną treść.
- Przeszły 34 testy i próba przełączenia języka w Chromium. Tłumaczenie wszystkich komunikatów szczegółowych, popupu i panelu webowego pozostaje otwarte.

## Strona produktu i przejrzystość danych

- Dodano lokalne widoki About i Privacy. Strona pozwala porównać fikcyjne gry, pokazuje zakres Free/Pro, prowadzi przez pierwszy zapis i jasno oznacza niedostępność płatności.
- Privacy opisuje uprawnienia, dane lokalne i synchronizowane oraz ścieżki eksportu/usunięcia. To opis aktualnego działania produktu. Zatwierdzona polityka prawna przed wydaniem pozostaje do przygotowania.
- Build i test Chromium objęły interaktywny przykład oraz przejście do opisu prywatności.

## Filtry Discover

- Dodano lokalne filtrowanie po tekście, gatunku, języku, trybie i kompletności własnych informacji. Zmiana filtra nie usuwa kart z już otwartego porównania.
- Przeszło 35 testów, build WXT i test panelu z symulacją magazynu.

## Gotowość API i weryfikacja lokalna

- Endpoint gotowości sprawdza dostęp do schematu bazy. Launcher PostgreSQL wypisuje zbiorcze statusy i rozkład czasu odpowiedzi bez adresów, danych wejściowych i identyfikatorów kont. Panel dodaje nagłówki ochrony przed osadzaniem i węższą politykę uprawnień przeglądarki.
- `npm run verify` przeszedł cały cykl. Obejmuje 37 testów, sprawdzanie typów, build produkcyjny Next.js, dwa warianty WXT, HTTP i Playwright, test OIDC oraz scenariusze panelu rozszerzenia i synchronizacji z symulacją magazynu.

## Skróty i pomoc

- Dodano oficjalne skróty Roblox, własne odnośniki HTTPS z walidacją i konfigurowalną komendę otwarcia panelu bez wymuszania skrótu przeglądarki. Widok pomocy pokazuje wersję i eksportuje diagnostykę złożoną tylko z wersji, języka i uprawnień.
- Przeszło 39 testów, build WXT i test Chromium z zapisaniem własnego skrótu oraz pobraniem diagnostyki. Uruchomienie komendy MV3 czeka na środowisko testowe z instalacją rozszerzenia.

## Kolejność modułów i tryb bezpieczny

- Użytkownik może zmieniać kolejność i widoczność opcjonalnych modułów. Tryb bezpieczny ukrywa narzędzia pracujące z zewnętrznymi linkami lub danymi i wstrzymuje synchronizację. Podstawowe ustawienia i Shield są zawsze dostępne.
- Przeszło 40 testów, oba warianty budowy oraz scenariusze Chromium panelu i synchronizacji z symulacją magazynu. Shield aktualizuje listę uprawnień po przyznaniu lub cofnięciu.

## Profile wyglądu Pro

- Ustawienia wyglądu mają wspólną walidację po stronie rozszerzenia i backendu. Panel Pro zapisuje nazwane profile, udostępnia je w wersjach workspace i importuje/eksportuje taki sam plik jak rozszerzenie. Automatyczna synchronizacja urządzenia nadal obejmuje bibliotekę.
- Przeszło 41 testów, build obu aplikacji i test Chromium zapisania i pobrania profilu.

## Automatyczna dostępność

- Dodano skan axe-core dla kryteriów WCAG 2.0 i 2.1 poziomu A/AA na ekranie logowania, panelu Pro, stronie prywatności oraz w bibliotece i jasnym panelu wyglądu rozszerzenia.
- Oba scenariusze Chromium przeszły bez wykrytych naruszeń. Automatyczny skan nie zastępuje testu z czytnikiem ani oznaczenia zgodności.

## Zapisane porównania i reguły kolekcji

- Pro przechowuje nazwane zestawy od dwóch do czterech gier i reguły przypisywania do kolekcji według dokładnego tagu. Reguła pokazuje liczbę zmian i działa po ręcznym zastosowaniu. Reguły omijają archiwum, a zmiany tworzą rewizję workspace.
- Przeszły 42 testy, build panelu i scenariusz Chromium zapisujący porównanie i stosujący regułę.

## Eksport i usunięcie danych lokalnych

- Shield eksportuje dane lokalnych modułów bez tokenu synchronizacji. Prywatne linki serwerów są wyłączone domyślnie. Potwierdzone czyszczenie usuwa dane lokalne i odłącza synchronizację, bez zmian danych chmurowych.
- Przeszły 43 testy, build WXT i scenariusz Chromium pobierający pełny eksport lokalny oraz sprawdzający usunięcie biblioteki i planera.

## Wydajność dużej biblioteki

- Biblioteka i Discover pokazują wyniki partiami po 50. Ukryty Discover nie tworzy wyników przy starcie biblioteki. Wyszukiwanie nadal obejmuje całą lokalną listę.
- Benchmark w Chromium z 1000 sztucznych wpisów, 12 przejściami i symulowanym magazynem dał p95 240,9 ms do widoczności pierwszych 50 kart. Przeszły też paginacja i wyszukiwanie odległego wpisu. Wynik nie mierzy uruchomienia faktycznie zainstalowanego rozszerzenia, pracy na stronie Roblox ani sprzętu referencyjnego.

## Zapisane filtry Pro

- W bibliotece webowej można zapisać zestaw zapytania, kolekcji, trybu i uwzględniania archiwum jako nazwany filtr. Zestawy podlegają walidacji serwera i są przenoszone z rewizją workspace. Użytkownik może je ponownie zastosować lub usunąć.
- Przeszły 44 testy, build panelu i scenariusz Chromium zapisujący oraz ponownie stosujący filtr.

## Edycja Market planner

- Wpisy rynku można aktualizować i sortować według ceny. Nieznane ceny pozostają po znanych. Skrót z wpisu wstępnie wypełnia ręczne przypomnienie i zostawia wybór terminu użytkownikowi. Nie pobiera cen ani nie wysyła ich do Roblox.
- Przeszło 45 testów oraz scenariusz Chromium zmieniający cenę i otwierający ręczne przypomnienie.

## Testy własnych projektów Creator

- Projekty przechowują własne wyniki testów i porównują pomiary obejmujące ten sam zestaw przypadków. Dodano walidowany import kopii projektów wraz z checklistami i historią testów. Dane pozostają lokalne.
- Przeszło 46 testów, pakowanie WXT i Chromium, w tym zapis dwóch przebiegów i obliczenie różnicy. Wstępną próbę Chromium zatrzymał selektor pola projektu w teście. Poprawiona próba przeszła.

## Pakowanie i końcowa weryfikacja

- `npm run verify` przeszedł na stanie z 46 testami, buildami Next.js i WXT, HTTP i Playwright, testem dostępności, lokalnym dostawcą OIDC oraz synchronizacją na zbudowanym panelu z symulacją magazynu. Audyt npm nie zgłosił podatności w zainstalowanych zależnościach.
- Zbudowano lokalne archiwum Chromium `ronova-0.1.0-chrome.zip`, bez skonfigurowanego hosta sync. Kontrola archiwum i manifestu przeszły. Próbna paczka Firefox MV2 zbudowała się z ostrzeżeniami dotyczącymi identyfikatora i deklaracji danych. Nie przeprowadzono testu instalacji Firefox.
- Obraz Docker `ronova:local` zbudował się po przekazaniu zaufanego certyfikatu środowiska do kroku npm. Weryfikacja TLS pozostała włączona. Kontener działał bez uprawnień root i odpowiedział na kontrolę gotowości na rzeczywistym lokalnym PostgreSQL 17 oraz na żądanie strony produktu. Nie wypchnięto obrazu ani paczki do rejestru.
- Ponowna próba otwarcia Patronite z tego środowiska zwróciła HTTP 403 od proxy. Testy właściwej instalacji Chromium MV3 pozostają ograniczone przez politykę administratora. Testy rzeczywistego OIDC, płatności, oficjalnych danych Roblox, badania z użytkownikami i decyzje wydawnicze wymagają własnej konfiguracji lub zgód. Szczegóły zawiera [backlog](docs/backlog.md).
