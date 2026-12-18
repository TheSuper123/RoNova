# Zadania RoNova według Masterplanu

Status aktualizujemy po testach. Funkcje lokalne obejmują dane podane ręcznie. Zadania zależne od zewnętrznego udostępnienia danych mają osobne warunki.

| Obszar | Zadania do wykonania lub uzupełnienia |
|---|---|
| A. Nova Core | Panel modułów i ustawień, szybki zapis z popupu, skróty oficjalne i własne, ostatnie zapisy, skróty klawiaturowe, wyłączniki modułów i tryb bezpieczny, wersjonowane kopie ustawień i danych, informacje o wersji i wsparcie. Kolizje z innymi rozszerzeniami sprawdzić przed ewentualną integracją z witryną. |
| B. Discover | Filtry i porównania własnych danych, preferencje i uzasadnienie dopasowania, listy Dzisiaj/Do sprawdzenia/Ulubione, zapisywanie zestawów filtrów i porównań w Pro. Zewnętrzną wyszukiwarkę podłączyć wyłącznie po ocenie źródła i pól. |
| C. Game Radar | Ocena licencji, dostępu i retencji. Lokalny import danych twórcy, walidacja próbek, zmiany i jakość danych, przedziały 24h/7d/30d/90d i wykresy. Monitoring, alerty i wskaźnik wzrostu dopiero z zatwierdzonymi danymi i zgodą na powiadomienia. |
| D. Passport i Library | Statusy i oceny, cele, kolekcje, pinowanie, archiwum, plany sesji, dziennik i timer z pauzą, przypomnienia lokalne, podsumowania, kopie i odzyskiwanie. Obecny prototyp ma edycję, tagi, notatki, wyszukiwanie i eksport. |
| E. Lens | Lokalny podgląd odnośnika i identyfikatora oraz źródła i czasu informacji. Panele na stronie, otwieranie Passport i porównania kart dopiero po ocenie wymagań Roblox i uprawnień MV3. |
| F. Appearance | System/światło/ciemność, akcent, skala, kontrast, gęstość, skupienie, kolejność i widoczność paneli, grupy skrótów, import i eksport motywów, profile i synchronizacja Pro. |
| G. Server | Zapisywanie własnych bezpiecznych linków i przejście do oficjalnego mechanizmu. Sortowanie, zapełnienie i metryki dopiero po potwierdzeniu źródła, dozwolonego dostępu i jakości pomiaru. |
| H. Market | Lokalna lista, ręczne ceny, budżet Robux, kalkulator i oficjalna karta przedmiotu. Alert cenowy i historia zależą od zatwierdzonego źródła i retencji. |
| I. Creator | Prywatne projekty, plany aktualizacji, checklisty, kalendarz, porównanie własnych testów, import/eksport i izolacja danych. Open Cloud po zatwierdzeniu aplikacji i minimalnych zakresów. Współpraca stanowi późniejszy zakres. |
| J. Shield | Panel faktycznych uprawnień, lokalna klasyfikacja linków, ustawienia synchronizacji, lokalny eksport/usunięcie, raport usunięcia konta, unieważnienie sesji, odzyskiwanie konta, kanał zgłoszeń i niezależny przegląd. |
| K. Pro Workspace | Typowana synchronizacja biblioteki, ustawień i szablonów, wykrywanie konfliktów, tryb offline, historia, wyszukiwanie, przywracanie, zapisy porównań oraz reguły organizowania. Panel webowy i własne przypomnienia. Zachować kontrolę uprawnień i izolację kont. |
| Platforma | Monorepo, WXT lub Plasmo z React, Next.js z React, współdzielone UI/walidacja/i18n, wersje EN/PL, migracje PostgreSQL i RLS, zaufane logowanie i rotacja sesji, limity, metryki, retencja, tajemnice i procedura przywracania. |
| Patronite | Zweryfikować oficjalne źródło, tożsamość patrona, checkout, webhooki lub odczyt, stany zwrotów i anulowania. Test sandbox i operacje awaryjne. Aktualna warstwa jest symulowana. |
| Jakość | Unit, integracja API, Playwright MV3 i web, migracje, bezpieczeństwo dostępu, analizy zależności/CSP, przejście na FREE, dostępność, benchmark p95 panelu, awarie backendu, Chromium/Firefox. Safari i urządzenia mobilne po studium wykonalności. |
| Produkt i wydanie | Badania z użytkownikami i audyt konkurencji, weryfikacja nazwy, prywatności, zasad sklepów, płatności i obsługi niepełnoletnich. Strona, demo, tutoriale, opisy sklepu, zgłoszenia i changelog. Alpha, zamknięta beta i decyzja o cenie na podstawie testów. Publikacja, wydatki i płatności wymagają zgody właściciela. |

## Stan funkcji i bramki wydania

| Obszar | Zweryfikowany zakres | Pozostało |
|---|---|---|
| Core, Discover, Passport | Paczka Chromium MV3, panel z nawigacją i modułami, szybki zapis, biblioteka, dziennik, timer, obsługa lokalnych przypomnień, porównania, preferencje i filtry. Podstawowe działanie bez konta. | Rzeczywista instalacja i service worker w profilu bez blokady. Pełne EN/PL wszystkich tekstów. Test czytników ekranu i klawiatury na sprzęcie docelowym. |
| Lens, Server, Radar | Lokalne narzędzia do podanych linków, prywatne zakładki i porównania obserwacji z dozwolonego pliku. | Sprawdzić politykę Roblox i warunki każdego źródła przed panelami na stronie, sortowaniem serwerów i automatycznymi obserwacjami. |
| Market i Creator | Lokalny budżet, edycja i sortowanie ręcznych cen, ręczne przypomnienie. Prywatne projekty, daty, checklisty, wyniki testów i import/eksport. | Historia cen i alerty ze źródła oraz Open Cloud zależą od udokumentowanych praw i zatwierdzenia aplikacji. |
| Appearance i Shield | Personalizacja, ustawienia danych i zgód, tryb bezpieczny, kopie lokalne i eksport lub usunięcie konta. Profile Pro zapisują się w workspace i mają interoperacyjny eksport JSON. | Automatyczne przenoszenie wyglądu między rozszerzeniami, polskie komunikaty szczegółowe i wyznaczenie kanału odpowiedzialnego zgłaszania na podstawie ustaleń właściciela. |
| Workspace Pro | Synchroniczna wersja workspace na użytkownika, historia, przywracanie, szablony, reguły, porównania i filtry. Biblioteka synchronizuje się przez ograniczone tokeny urządzeń i wykrywa konflikt. | Pełny test alarmów, host permissions i synchronizacji w zainstalowanym MV3. Zewnętrzna weryfikacja dostawcy tożsamości i jego polityki odzyskiwania. |
| Bezpieczeństwo i infrastruktura | PostgreSQL, RLS, test po TCP z równoległymi zapisami, kontrole uprawnień, limity, telemetryka zbiorcza, OIDC sprawdzony z lokalnym testowym dostawcą, buildy i automatyczne scenariusze Chromium. | Zarządzany PostgreSQL i HTTPS w środowisku testowym, scentralizowany limit nadużyć, kopie i plan odtwarzania, adekwatna retencja kopii oraz niezależny przegląd. Brak zgody na uruchomienie kosztownego hostingu. |
| Płatności | Symulacje uprawnień i pełnego cyklu wpłat. Tryb HTTPS nie przyjmuje płatności. | Dostęp do oficjalnych materiałów Patronite, kontrakt źródła, sprawdzenie uprawnień konta, sandbox jeśli istnieje i zgodność rozliczeń. Nikomu nie wysłano próśb o dostęp i nie przeprowadzono prawdziwej transakcji. |
| Wydanie | Lokalne About, Privacy i interaktywny przykład. Próba budowy Firefox MV2 przeszła, z ostrzeżeniami o identyfikatorze i deklaracji danych. | Audyt źródeł i zasad, weryfikacja nazwy, użytkownicy i beta, ocena prawna, refund i anulowanie w realnym operatorze, test Firefox po Chromium oraz zgoda właściciela na publikację. |
