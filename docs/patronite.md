# Płatności RoNova Pro przez Patronite

Patronite obsługuje wpłaty. Backend RoNova synchronizuje dostęp do Pro już w becie. Ręczna interwencja służy wyłącznie do obsługi wyjątków.

## Status weryfikacji

Środowisko zwracało HTTP 403 z serwera proxy przy próbie otwarcia domen Patronite. Dostępność oficjalnego API, webhooków, uwierzytelniania patrona, integracji partnerskich, eksportu i środowiska testowego dla profilu RoNova pozostaje niepotwierdzona. Ten dokument opisuje przepływ i wymagane dane, a szczegóły połączenia zależą od potwierdzonego kontraktu Patronite.

| Obszar | Co trzeba potwierdzić w oficjalnej dokumentacji lub z Patronite |
|---|---|
| Powiązanie konta | Czy wspierane logowanie albo integracja partnerska zwraca trwały identyfikator patrona widoczny także w danych autora. Czy dostępna jest inna oficjalna metoda przypisania wpłaty do konta RoNova. |
| Wpłaty | Czy źródło rozróżnia deklarację wsparcia od zaksięgowanej wpłaty oraz zwraca identyfikator profilu, patronatu, progu i opłacony okres lub inne dane pozwalające go jednoznacznie ustalić. |
| Rezygnacje i zwroty | Jak źródło rozróżnia rezygnację z kolejnego odnowienia, wygaśnięcie, zmianę progu, zwrot pełny i częściowy. Czy zwrot można przypisać do konkretnej wpłaty. |
| Webhooki | Jakie zdarzenia obejmują, jak sprawdzić ich autentyczność i czy dostawa jest ponawiana. |
| API odczytu | Jak uzyskać dostęp dla profilu autora i jakie są limity, zasady paginacji, format dat i dostępność historii lub filtra zmian. |
| Inne integracje | Czy oficjalna integracja partnerska lub eksport dostarcza brakujące dane. Ręcznie pobierany eksport może wspierać obsługę wyjątków. |

## Powiązanie i aktywacja

1. Zalogowany użytkownik wybiera połączenie z Patronite w panelu RoNova. Jeśli Patronite oferuje wspierane logowanie, backend wiąże jego wynik z sesją RoNova i ustala identyfikator patrona. Jeśli dostępna jest oficjalna metoda przekazania identyfikatora zamówienia, backend może użyć jednorazowego identyfikatora przypisanego do zalogowanego użytkownika. Sam zadeklarowany e-mail, zrzut ekranu lub powrót z płatności nie potwierdza powiązania.
2. Backend zapisuje zweryfikowane powiązanie. Dla danego profilu RoNova dany patronat może być przypisany najwyżej do jednego konta RoNova. Wymuś to unikalnością w bazie oraz zapisem w transakcji, także przy równoległych zgłoszeniach. Ponowne połączenie z tym samym kontem jest bezpieczne. Konflikt trafia do obsługi wyjątków.
3. Backend pobiera stan z oficjalnego źródła i porównuje identyfikator profilu oraz progu ze skonfigurowanymi wartościami. Aktywuje Pro po potwierdzeniu opłaconego okresu. Gdy wpłata zostanie wykryta przed połączeniem konta, ponowna synchronizacja po połączeniu może przeliczyć dostęp bez udziału administratora.
4. Panel pokazuje stan połączenia i dostępu zgłoszony przez backend. Opóźniona wpłata pozostaje w stanie oczekiwania do kolejnej synchronizacji.

## Synchronizacja i dostęp

- Jeśli Patronite udostępnia weryfikowalne webhooki, użyj ich do szybkiego odświeżenia. Sprawdzaj autentyczność zgodnie z dokumentacją i zapisuj zdarzenia przed potwierdzeniem odbioru. Jeśli dostępny jest odczyt aktualnego stanu przez API, użyj go również do okresowego uzgadniania danych.
- Jeśli webhooki są niedostępne, a oficjalne API udostępnia wymagane dane, uruchom cykliczny odczyt. Dopasuj częstotliwość do limitów i deklarowanego czasu aktywacji w becie. Ponawiaj błędy z rosnącym opóźnieniem. Za pełny odczyt uznaj dopiero pobranie wszystkich stron. Timeout, błąd autoryzacji lub brak rekordu na niepełnej liście nie stanowi potwierdzenia rezygnacji ani zwrotu.
- Zapisuj potwierdzone wpłaty i okresy wraz z identyfikatorami źródłowymi. Ponowny import tej samej wpłaty nie przedłuża dostępu drugi raz. Jeśli kolejność zdarzeń jest niepewna, przelicz uprawnienie na podstawie aktualnego stanu źródłowego albo wiarygodnej wersji rekordu przewidzianej przez integrację.
- Potwierdzone odnowienie aktualizuje opłacony okres. Rezygnacja z odnowienia pozostawia dostęp do jego końca. Zwrot koryguje uprawnienie związane ze zwróconą wpłatą zgodnie z zasadami produktu, z uwzględnieniem innych ważnych okresów. Jeżeli źródło nie dostarcza informacji o zwrotach, automatyzacja tej operacji pozostaje niepotwierdzona.
- Przy każdym chronionym żądaniu serwer pobiera aktualne uprawnienie, sprawdza jego datę końca względem czasu serwera oraz uprawnienia do danego zasobu. Rozszerzenie może wyświetlać stan Pro, lecz jego dane nie mają wpływu na autoryzację. Po dacie końca serwer odmawia dostępu nawet wtedy, gdy zadanie synchronizacji nie działa. Eksport i usuwanie własnych danych są dostępne bez Pro.
- Panel administracyjny pokazuje ostatnią udaną synchronizację i konflikty. Awaryjne ręczne nadanie dostępu wymaga potwierdzenia w oficjalnym źródle, daty końca oraz zapisu powodu i operatora w audycie.

## Scenariusze do zaliczenia w becie

| Scenariusz | Oczekiwany wynik |
|---|---|
| Wpłata oczekująca lub inny próg | Brak aktywacji |
| Opłacony właściwy próg, połączenie przed wpłatą lub po niej | Aktywacja po synchronizacji |
| Równoległe przypisanie do dwóch kont | Maksymalnie jedno powiązanie i jedno uprawnione konto |
| Powtórzone odnowienie lub spóźnione zdarzenie | Ten sam okres końcowy i zachowanie nowszego stanu |
| Rezygnacja przed końcem opłaconego okresu | Dostęp do końca okresu |
| Zwrot | Przeliczenie uprawnień wynikających ze zwróconej wpłaty |
| Awaria synchronizacji | Dostęp zgodny z ostatnim potwierdzonym okresem, wygaśnięcie w terminie i wznowienie odczytu po awarii |
| Podmieniony stan Pro w rozszerzeniu | Chroniony endpoint odmawia dostępu kontu bez uprawnienia |
