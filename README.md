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
