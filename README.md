# RoNova

RoNova rozwija lokalną bibliotekę gier oraz prywatną przestrzeń roboczą z synchronizacją Pro. Stan projektu i blokady opisuje [PROGRESS.md](PROGRESS.md).

## Backend lokalny

Wymagany Node.js 24 lub nowszy.

```sh
npm test
npm run demo
```

Proces demo słucha pod adresem `127.0.0.1:3000` i wypisuje tymczasowy token oraz jednorazowy kod. Zapisz je lokalnie jako `RONOVA_DEMO_TOKEN` i `RONOVA_DEMO_CODE`. Po restarcie procesu zacznij od nowych wartości.

```sh
curl --fail-with-body http://127.0.0.1:3000/v1/billing/link \
  -H "Authorization: Bearer ${RONOVA_DEMO_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d "{\"code\":\"${RONOVA_DEMO_CODE}\"}"

curl --fail-with-body http://127.0.0.1:3000/v1/workspace/sync \
  -H "Authorization: Bearer ${RONOVA_DEMO_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{"baseVersion":0,"notes":"My first workspace note"}'
```

Wpłata i połączenie z Patronite są symulowane. Dane demo znikają po zatrzymaniu procesu. [Projekt integracji Patronite](docs/patronite.md) opisuje warunki wdrożenia.

## Rozszerzenie Chromium

W przeglądarce obsługującej rozszerzenia rozpakowane otwórz `chrome://extensions`, włącz tryb deweloperski i uruchom `npm run build:extension` i wybierz katalog `apps/extension/.output/chrome-mv3`. Z menu rozszerzenia otwórz bibliotekę. Możesz samodzielnie zapisywać, edytować, wyszukiwać i usuwać gry oraz pobrać kopię biblioteki w JSON. Rozszerzenie przechowuje zapisy lokalnie i działa bez konta.

## Panel webowy

Zbuduj panel poleceniem `npm run build:web`. W osobnym terminalu uruchom `npm run demo`, a następnie `RONOVA_WEB_DEMO=1 npm run start:web`. Otwórz `http://localhost:3001` i użyj tokenu oraz kodu z procesu demo. Tryb lokalny wymaga dokładnie hosta `localhost:3001`. Dostęp do backendu odbywa się przez serwerową trasę panelu.

`npm run test:web` uruchamia oba procesy po wcześniejszym zbudowaniu panelu i sprawdza sesję, aktywację Pro, zapis, konflikt oraz unieważnienie sesji. Zatrzymaj własne procesy demo przed testem, aby zwolnić porty 3000 i 3001.

## PostgreSQL

API ma też adapter PostgreSQL. Na osobnej lokalnej bazie zastosuj kolejno migracje z `apps/api/migrations` przez właściciela schematu. Migracja tworzy rolę `ronova_runtime` bez możliwości logowania. Nadaj członkostwo w tej roli osobnemu kontu aplikacji bez uprawnień właściciela i bez `BYPASSRLS`. Następnie ustaw `RONOVA_POSTGRES_URL` z adresem tej lokalnej bazy i uruchom `npm run demo:postgres`. Launcher używa symulowanego adaptera płatności i przy kontrolowanym zakończeniu usuwa utworzone przez siebie konto demo.

Testy wykorzystują lokalny silnik PostgreSQL przez PGlite i wykonują zapytania jako rola aplikacji. Nie potrzeba uruchamiać cudzej bazy ani płatnej usługi.

`npm run test:browser` uruchamia test interfejsu webowego w zainstalowanym Chromium. Domyślna ścieżka to `/usr/bin/chromium`, a inną można podać przez `RONOVA_CHROMIUM`. Tak jak test HTTP wymaga wcześniejszego buildu panelu i wolnych portów 3000 oraz 3001.

Po `npm run build:extension` polecenie `npm run test:extension-ui` sprawdza ekran rozszerzenia w zwykłej karcie Chromium ze stubem magazynu. Test nie zastępuje instalacji Manifest V3 i testu alarmów w profilu, który dopuszcza rozszerzenia rozpakowane.

## Logowanie OIDC w konfiguracji HTTPS

Backend z PostgreSQL uruchamia `npm run start:api`. Proces wymaga `RONOVA_POSTGRES_URL` z migracjami i `RONOVA_IDENTITY_EXCHANGE_KEY` z 32 losowych bajtów w formacie base64url. API pozostaje na pętli zwrotnej i panel łączy się z nim po stronie serwera. Konto aplikacji PostgreSQL ma należeć do roli `ronova_runtime`.

Panel wymaga `RONOVA_WEB_ORIGIN` z dokładnym adresem HTTPS usługi, `RONOVA_OIDC_ISSUER`, `RONOVA_OIDC_CLIENT_ID`, `RONOVA_OIDC_CLIENT_SECRET` oraz tej samej wartości `RONOVA_IDENTITY_EXCHANGE_KEY`. Zarejestruj u dostawcy wyłącznie powrót na ścieżkę `/api/identity/callback` w tym originie. Host przekazywany przez HTTPS proxy musi odpowiadać skonfigurowanemu originowi. Tryb z tokenami demo nie działa w konfiguracji HTTPS.

Po buildzie `npm run test:oidc` sprawdza przepływ z lokalnym testowym dostawcą, TLS i Chromium. Wymaga OpenSSL. Konfiguracja zmiennych i przydzielenie praw do rzeczywistego dostawcy to osobny etap. Płatności w tym trybie pozostają wyłączone.

## Synchronizacja biblioteki rozszerzenia

Opcjonalny build z `VITE_RONOVA_SYNC_ORIGIN` zawiera możliwość połączenia z jednym wskazanym hostem. Do pracy lokalnej użyj `VITE_RONOVA_SYNC_ORIGIN=http://localhost:3001 npm run build:extension`. Serwer webowy może dopuszczać origin rozszerzenia przez `RONOVA_EXTENSION_ID` ustawiony na identyfikator paczki Chromium. Po aktywacji Pro utwórz token w panelu konta i wprowadź go w Nova Shield. Zakres tokenu pozwala synchronizować wyłącznie bibliotekę i wygasa po 30 dniach. Odłączenie usuwa token z urządzenia. Panel konta umożliwia unieważnienie wszystkich połączeń rozszerzenia.

Przy zmianach na obu urządzeniach RoNova pokazuje konflikt i czeka na wybór kopii. Test zbudowanego panelu uruchom przez `npm run test:extension-sync` po buildzie Next.js i buildzie rozszerzenia dla adresu demo. Test symuluje magazyn i uprawnienia rozszerzenia, korzystając z rzeczywistego lokalnego API.

## Pełna weryfikacja lokalna

`npm run verify` sprawdza typy, testy automatyczne, build panelu i rozszerzenia oraz scenariusze HTTP, Chromium, OIDC i synchronizacji. Wymaga Chromium, OpenSSL i wolnych portów 3000/3001. Kończy standardowym buildem rozszerzenia bez skonfigurowanego hosta sync.

## Lokalny obraz kontenera

`npm run build:container` buduje obraz `ronova:local` bez wysyłania go do rejestru. W sieci z firmowym urzędem certyfikacji można zbudować go poleceniem `docker build --secret id=npm-ca,src=/ścieżka/do/zaufanego-ca.pem -t ronova:local .`. Certyfikat jest dostępny wyłącznie w kroku pobierania zależności, przy włączonej weryfikacji TLS.

Obraz uruchamia panel i prywatne API na jednym hoście. API jest dostępne tylko na pętli zwrotnej kontenera, a panel na porcie 3001. W testach mapuj port panelu na pętlę zwrotną hosta. W konfiguracji HTTPS przekazuj panelowi oryginalny nagłówek Host. Parametry PostgreSQL i OIDC podaj przy uruchamianiu. Obraz nie zawiera danych, sekretów ani rzeczywistej integracji płatności.

`npm run package:extension` tworzy lokalne archiwum `apps/extension/.output/ronova-0.1.0-chrome.zip`. Build ze wskazanym hostem synchronizacji tworzy osobny plik z przyrostkiem `configured-sync`. Polecenie nie podpisuje pakietu i nie wysyła go do sklepu.
