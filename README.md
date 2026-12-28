# Zapret Control

**Открытая оболочка для Zapret на macOS, Windows и Linux: подключение, обновление и выбор стратегий DPI-обхода в один клик.**

> Linux-версия уже есть и работает, но пока не дошла до финальной версии: готовых сборок нет, запуск — из исходников (см. [Linux](#linux)).

[![License: MIT](https://img.shields.io/badge/license-MIT-16a34a.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-111827.svg)](#скачать)
[![Electron](https://img.shields.io/badge/Electron-38-47848F.svg?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Source code](https://img.shields.io/badge/source-code%20included-2563eb.svg)](app/)

![Главное окно Zapret Control](docs/screenshot-main.png)

## Что это

Zapret Control — десктопное приложение, которое берёт на себя ручную возню с [Zapret](https://github.com/bol-van/zapret): установку движка, запуск нужной стратегии, обновление и диагностику. Оно не содержит VPN или прокси и не меняет ваш IP — приложение только управляет открытым DPI-обходом на вашем компьютере.

Под капотом:

- **Windows** — [`Flowseal/zapret-discord-youtube`](https://github.com/Flowseal/zapret-discord-youtube) (`winws2` + WinDivert, `.bat`-стратегии);
- **macOS** — [`Flowseal/zapret-mac-discord-youtube`](https://github.com/Flowseal/zapret-mac-discord-youtube) (`utunws`, готовый payload 1.1.4 уже внутри приложения);
- **Linux** — системная служба `zapret.service` и `/opt/zapret` (бэкенд `linux.js`; версия есть и работает, но пока не дошла до финальной версии — официальных сборок нет).

Linux-версия уже работает: приложение управляет системной службой Zapret, показывает версию установленного пакета и умеет обновлять `zapret-git`. До финальной версии ей не хватает готовых релизных сборок и полноценного выбора стратегий через интерфейс — сейчас используется системный `/opt/zapret/config`. Подробности — в разделе [Linux](#linux).

Проект полностью открыт: в репозитории лежит исходный код приложения (включая Linux-бэкенд), macOS-payload, тесты и скрипты сборки. Лицензия — [MIT](LICENSE).

## Возможности

- **Один клик для подключения.** Большая кнопка «Подключить» запускает Zapret в фоне; состояние движка видно в окне, его можно свернуть.
- **Автоустановка и обновление движка.** При первом подключении Zapret скачивается с GitHub автоматически. Кнопка «Обновить Zapret» и фоновая проверка следят за новыми версиями апстрима и сохраняют ваши списки и настройки.
- **Выбор стратегии.** Базовые, ALT/ALT2…ALT12, EXP, FAKE TLS AUTO, SIMPLE FAKE и другие варианты. На свежей установке по умолчанию выбирается **FAKE TLS AUTO ALT3**: `general-fake-tls-auto-alt3` на macOS и `general (FAKE TLS AUTO ALT3).bat` на Windows. Эта стратегия корректно обходит блокировку с фрагментированным TLS ClientHello, из-за которой в том числе ломался YouTube в Safari. В Linux-версии выбор стратегий пока не реализован — используется системный `/opt/zapret/config`.
- **Вкладка «Через Zapret».** Готовые наборы для приложений и сайтов (Spotify, SoundCloud, Rockstar Games Launcher, EA App / Origin, Battle.net, Ubisoft Connect), свои домены и выбор `.exe` в Windows. Домены пишутся в `lists/list-general-user.txt` отдельным управляемым блоком, не затирая ваши строки.
- **Диагностика соединения.** Проверяет интернет, YouTube и Discord, показывает время ответа и подсказывает, что делать при ошибке DNS (`ENOTFOUND`).
- **Глобальная горячая клавиша.** По умолчанию `Ctrl + Alt + Z` в Windows и Linux, `Cmd + Alt + Z` в macOS. По умолчанию выключена — включается переключателем во вкладке «Горячие клавиши».
- **Журнал работы.** Понятные шаги установки, запуска и обновления; журнал можно скопировать одной кнопкой.
- **Без телеметрии.** Никаких аккаунтов, аналитики и отправки статистики.

## Скриншоты

![Вкладка «Через Zapret»](docs/screenshot-traffic.png)

## Скачать

Актуальные сборки публикуются в разделе [Releases](https://github.com/deims882/ZapretControl/releases) (`v1.6.3`):

| Платформа | Версия | Файл | Описание |
| --- | --- | --- | --- |
| macOS 12+, Apple Silicon | 1.6.3 | [`Zapret-Control-1.6.3-mac-arm64.zip`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.6.3-mac-arm64.zip) | Приложение с встроенным payload ZapretMac 1.1.4 |
| macOS 12+, Apple Silicon | 1.6.3 | [`Zapret-Control-1.6.3-install.command`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.6.3-install.command) | Скрипт установки в `/Applications` и снятия quarantine |
| Windows 10/11 x64 | 1.4.3 | [`Zapret-Control-1.4.3-setup.exe`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.4.3-setup.exe) | Установщик |
| Windows 10/11 x64 | 1.4.3 | [`Zapret-Control-1.4.3-win-x64.zip`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.4.3-win-x64.zip) | Распакованная версия |
| Linux | не финальная | [Запуск из исходников](#linux) | Версия есть и работает, но пока не дошла до финальной версии; готовых сборок нет |

> Версии для платформ развиваются независимо: macOS — 1.6.3, Windows — 1.4.3, Linux — версия есть и работает, но пока не дошла до финальной версии. Исходный код в `main` соответствует объединённой кодовой базе 1.6.3 и содержит все три бэкенда (`macos.js`, `windows.js`, `linux.js`).

## Установка и запуск

### macOS

1. Скачайте `Zapret-Control-1.6.3-mac-arm64.zip` и `Zapret-Control-1.6.3-install.command` в одну папку (например, `Downloads`).
2. Запустите установщик:

   ```bash
   chmod +x ~/Downloads/Zapret-Control-1.6.3-install.command
   ~/Downloads/Zapret-Control-1.6.3-install.command
   ```

   Скрипт снимет атрибут quarantine, скопирует `Zapret Control.app` в `/Applications` и откроет приложение.
3. Нажмите «Подключить». При первом подключении macOS попросит пароль администратора — он нужен один раз, чтобы установить системный helper `zapret-control-ctl`, launchd-демон и (при необходимости) resolver для доменов YouTube.

Сборка подписана ad-hoc и не проходит Apple notarization, поэтому при ручном переносе в `/Applications` может понадобиться `xattr -cr "/Applications/Zapret Control.app"`.

### Windows

1. Скачайте и запустите `Zapret-Control-1.4.3-setup.exe` **или** распакуйте `Zapret-Control-1.4.3-win-x64.zip` и запустите `Zapret Control.exe`.
2. Нажмите «Подключить». При первом подключении приложение скачает релиз Flowseal `zapret-discord-youtube` с GitHub, распакует его в `%LOCALAPPDATA%\ZapretControl\zapret` (или в `%ProgramData%\ZapretControl\zapret`, если путь профиля содержит не-ASCII символы или пробелы) и запустит выбранную стратегию. Может появиться запрос UAC.

Установщик не подписан сертификатом Microsoft, поэтому SmartScreen может показать предупреждение — выберите «Подробнее» → «Выполнить в любом случае».

### Linux

Linux-версия **есть и работает, но пока не дошла до финальной версии**. Отдельного релиза и установщика для неё нет — приложение запускается из исходников:

```bash
npm install
npm start
```

Что нужно:

- установленный Zapret в `/opt/zapret` и системная служба `zapret.service` (например, пакет `zapret-git` в Arch Linux: `paru -S zapret-git`);
- `systemctl` для включения и выключения службы (приложение использует `sudo -n`, если настроен passwordless sudo, иначе запрашивает права через `pkexec`);
- `paru` или `yay` — для обновления `zapret-git` прямо из приложения; если их нет, приложение подскажет команду для ручного обновления.

В Linux-версии пока используется системная стратегия из `/opt/zapret/config`, а вкладка «Через Zapret» недоступна. Остальное — подключение, обновление и диагностика — работает.

## Как пользоваться

### Управление

- **Подключить / Отключить** — запуск и остановка Zapret.
- **FAKE TLS AUTO ALT3** — выбор стратегии. Если у вашего провайдера другая картина блокировок, попробуйте ALT-варианты или SIMPLE FAKE.
- **Проверить соединение** — диагностика Google, YouTube и Discord. Если YouTube не находится в DNS (`ENOTFOUND`), приложение подскажет перезапустить Zapret Control или указать DNS `9.9.9.9`.
- **Обновить Zapret** — обновление движка до последнего релиза Flowseal; настройки и пользовательские списки сохраняются.
- **Журнал** — все шаги установки, запуска и обновления.

После смены стратегии или списков «Через Zapret» перезапустите обход, чтобы изменения применились.

### «Через Zapret»

Вкладка добавляет выбранные приложения, сайты и свои домены к обычным спискам обхода. Это не отдельный прокси и не маршрутизация по имени процесса: приложение сопоставляет известные программы с доменами их сервисов и записывает домены в `lists/list-general-user.txt` между служебными маркерами:

```text
# >>> Zapret Control: selected apps and sites >>>
spotify.com
scdn.co
# <<< Zapret Control <<<
```

Строки вне маркеров сохраняются. В Windows кнопка «Выбрать .exe…» распознаёт установленные приложения по имени и пути файла; в macOS доступны готовые пресеты и свои домены.

### Горячие клавиши

Глобальное сочетание переключает подключение, даже когда окно свёрнуто. Оно выключено по умолчанию; включите переключатель и при желании назначьте другое сочетание с обязательным `Ctrl`/`Cmd`.

## Как это работает

| Компонент | Расположение | Назначение |
| --- | --- | --- |
| Интерфейс | `app/renderer/` | HTML/CSS/JS без сетевых запросов (`connect-src 'none'`) |
| Main-процесс | `app/main.js`, `app/preload.js` | Окно, IPC, трей-независимый фон, горячие клавиши, single-instance |
| Бэкенды | `app/backend/` | `macos.js`, `windows.js`, `linux.js`, общая логика в `base.js` |
| Списки обхода | `app/traffic.js` | Пресеты, валидация доменов, управляемый блок списка |
| macOS-payload | `macos/payload/` | ZapretMac 1.1.4: `utunws`, стратегии, `install.sh`, `zapret-control-ctl` |
| Windows-движок | скачивается | Релиз Flowseal `zapret-discord-youtube` (`winws2`, WinDivert, `.bat`) |
| Тесты | `test/core.test.js` | Горячие клавиши, домены, списки, стратегия по умолчанию |

### Где что хранится

| Что | macOS | Windows | Linux |
| --- | --- | --- | --- |
| Настройки приложения | `~/Library/Application Support/Zapret Control/config.json` | `%APPDATA%\Zapret Control\config.json` | `~/.config/Zapret Control/config.json` |
| Состояние движка | `~/Library/Application Support/ZapretMac/` | `%LOCALAPPDATA%\ZapretControl\zapret\` | `/opt/zapret/config`, служба `zapret.service` |
| Системная установка | `/Library/Application Support/ZapretMac`, `/Library/LaunchDaemons/io.github.flowseal.zapretmac.plist`, `/Library/PrivilegedHelperTools/zapret-control-ctl`, `/etc/sudoers.d/zapret-control` | `%LOCALAPPDATA%\ZapretControl\zapret\` или `%ProgramData%\ZapretControl\zapret\` | `/opt/zapret` (устанавливается пакетом `zapret-git`) |

На macOS `install.sh` также настраивает DNS только для доменов YouTube через `/etc/resolver/*` на Quad9 (`9.9.9.9`, `149.112.112.112`), если YouTube не резолвится через DNS провайдера; при неудаче используется DNS текущего сетевого сервиса.

## Сеть и приватность

Zapret Control не отправляет телеметрию, не требует аккаунта и не загружает рекламу. Сетевые запросы бывают только двух видов:

1. **GitHub:** проверка последнего релиза Flowseal (`api.github.com/repos/Flowseal/.../releases/latest`) при запуске и скачивание архива движка при подключении, обновлении или нажатии «Обновить Zapret».
2. **Диагностика по кнопке «Проверить соединение»:** `https://www.google.com/generate_204`, `https://www.youtube.com/`, `https://discord.com/`.

Внешние ссылки из интерфейса открываются в браузере только для домена `github.com`. CSP интерфейса запрещает любые сетевые запросы из renderer-процесса.

## Сборка из исходников

Нужны [Node.js](https://nodejs.org/) 18+ и npm. Для сборки macOS-версии — macOS; Windows-версию можно собрать на Windows или кросс-сборкой. Linux-версия запускается из исходников; готового скрипта сборки релиза для неё пока нет.

```bash
npm install
npm test
npm run check
npm start              # запуск из исходников (macOS, Windows, Linux)
npm run package:mac    # dist/Zapret Control-darwin-arm64
npm run package:win    # dist/Zapret Control-win32-x64
```

- `package:mac` собирает ad-hoc приложение Electron 38.8.6 для Apple Silicon и кладёт `macos/payload` в `Contents/Resources/payload`. Для распространения нужно самостоятельно подписать и нотаризовать сборку.
- `package:win` собирает распакованную версию для Windows x64. Для релиза она упаковывается установщиком NSIS; готовый `setup.exe` в репозитории не собирается.
- `npm start` запускает приложение без установки; на macOS первое подключение установит helper в систему, а на Linux приложение подключится к системной службе `zapret.service`.

### Структура репозитория

```text
.
├── app/
│   ├── main.js              # main-процесс Electron, IPC, горячие клавиши
│   ├── preload.js           # безопасный мост renderer ↔ main
│   ├── hotkey.js            # нормализация и подписи сочетаний
│   ├── traffic.js           # пресеты и управляемый блок списков
│   ├── backend/
│   │   ├── base.js          # общая логика, диагностика, конфиг
│   │   ├── macos.js         # utunws, payload, helper, обновления
│   │   ├── windows.js       # winws2, WinDivert, .bat-стратегии
│   │   ├── linux.js         # systemd + /opt/zapret
│   │   └── util.js          # HTTP, архивы, команды
│   └── renderer/            # интерфейс, стили, шрифты
├── assets/                  # иконки приложения
├── docs/                    # скриншоты для README
├── macos/payload/           # ZapretMac 1.1.4 (MIT, Flowseal/bol-van)
├── scripts/build.mjs        # сборка через @electron/packager
├── test/core.test.js        # unit-тесты Node.js
├── THIRD_PARTY_NOTICES.md   # лицензии и авторы компонентов
├── LICENSE                  # MIT
└── package.json
```

## Обновления движка

Приложение не обновляет само себя: новые версии Zapret Control выходят в [Releases](https://github.com/deims882/ZapretControl/releases). Движок Zapret обновляется отдельно:

- **Windows:** скачивается последний `.zip` из `Flowseal/zapret-discord-youtube`, проверяется структура архива, сохраняются `lists/*user*.txt` и `.service/`, затем папка движка атомарно заменяется.
- **macOS:** при наличии новой версии payload скачивается `ZapretMac-macOS-universal.zip` из `Flowseal/zapret-mac-discord-youtube`, проверяется и устанавливается в пользовательскую копию с последующей синхронизацией helper при подключении.
- **Linux:** версия Zapret определяется по пакету `zapret-git`; при доступном `paru`/`yay` и passwordless sudo приложение обновляет пакет само, иначе предлагает команду для ручного обновления.

## Ограничения и дисклеймер

- Zapret Control — **не VPN и не прокси**: он не скрывает IP-адрес и не шифрует трафик. DPI-обход помогает только против блокировок на основе анализа трафика (DPI).
- Результат зависит от провайдера, региона и оборудования: универсальной стратегии нет, поэтому в интерфейсе доступен выбор ALT-вариантов.
- Приложение не аффилировано с Flowseal, bol-van, YouTube, Discord, Spotify, SoundCloud, Rockstar Games, Electronic Arts, Blizzard Entertainment и Ubisoft.
- Используйте инструмент в соответствии с законодательством вашей страны и правилами провайдера. Ответственность за использование лежит на вас.
- macOS-сборка предназначена для Apple Silicon (arm64) и не нотаризована Apple; Windows-установщик не подписан сертификатом Microsoft.
- Linux-версия есть и работает, но пока не дошла до финальной версии: релизных сборок нет, нужен системный Zapret в `/opt/zapret` (например, `zapret-git` в Arch Linux), а выбор стратегий ограничен системным `/opt/zapret/config`.

## Участие

Issues и pull request'ы приветствуются. При сообщении об ошибке приложите версию ОС, версию Zapret Control и Zapret, выбранную стратегию и фрагмент журнала из приложения.

## Лицензия

Исходный код Zapret Control распространяется под лицензией [MIT](LICENSE). Сторонние компоненты, их авторы и лицензии перечислены в [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
