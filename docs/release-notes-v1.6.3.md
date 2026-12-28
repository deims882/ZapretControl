**Открытая оболочка для Zapret на macOS, Windows и Linux: подключение, обновление и выбор стратегий DPI-обхода в один клик.** Исходный код, macOS-payload, тесты и скрипты сборки опубликованы в репозитории под лицензией MIT.

Linux-версия уже есть и работает, но пока не дошла до финальной версии: готовых сборок для неё нет, запуск — из исходников.

![Главное окно Zapret Control](https://github.com/deims882/ZapretControl/blob/main/docs/screenshot-main.png?raw=true)

## Что нового

- **FAKE TLS AUTO ALT3 теперь по умолчанию на свежей установке** — и в macOS, и в Windows. Стратегия корректно обрабатывает фрагментированный TLS ClientHello, из-за которого в том числе не работал YouTube в Safari:
  - macOS: `general-fake-tls-auto-alt3` (`general-fake-tls-auto-alt3.conf.in`);
  - Windows: `general (FAKE TLS AUTO ALT3).bat` с откатом на `general.bat`, если такого файла нет в релизе.
- **macOS 1.6.3** — встроенный payload ZapretMac обновлён до **1.1.4** (`utunws`, набор стратегий, скрипты установки и `zapret-control-ctl`). Исправлена работа YouTube в Safari, добавлена обработка `ENOTFOUND` в диагностике.
- **Windows 1.4.3** — движок Flowseal `zapret-discord-youtube` **2.0.0**, ALT3 по умолчанию для чистых профилей и fallback на `general.bat`.
- **Linux** — версия есть и работает, но пока не дошла до финальной версии: бэкенд управляет системной службой `zapret.service` и конфигурацией `/opt/zapret/config`, умеет обновлять `zapret-git`. Готовых сборок пока нет — запуск из исходников (`npm start`), выбор стратегий и вкладка «Через Zapret» в Linux-версии пока недоступны.
- **Открытый исходный код** — в репозитории появились исходники приложения (включая Linux-бэкенд), README, лицензия MIT, тесты и скрипты сборки.

## Скачать

| Платформа | Версия | Файл | Размер |
| --- | --- | --- | --- |
| macOS 12+, Apple Silicon | 1.6.3 | [`Zapret-Control-1.6.3-mac-arm64.zip`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.6.3-mac-arm64.zip) | 104 МБ |
| macOS 12+, Apple Silicon | 1.6.3 | [`Zapret-Control-1.6.3-install.command`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.6.3-install.command) | 1 КБ |
| Windows 10/11 x64 | 1.4.3 | [`Zapret-Control-1.4.3-setup.exe`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.4.3-setup.exe) | 92 МБ |
| Windows 10/11 x64 | 1.4.3 | [`Zapret-Control-1.4.3-win-x64.zip`](https://github.com/deims882/ZapretControl/releases/download/v1.6.3/Zapret-Control-1.4.3-win-x64.zip) | 131 МБ |

> **Linux:** версия есть и работает, но пока не дошла до финальной версии. Готовых сборок для Linux нет — запуск из исходников и требования описаны в [README](https://github.com/deims882/ZapretControl#linux).

### macOS

1. Скачайте `Zapret-Control-1.6.3-mac-arm64.zip` и `Zapret-Control-1.6.3-install.command` в одну папку.
2. Выполните:

   ```bash
   chmod +x ~/Downloads/Zapret-Control-1.6.3-install.command
   ~/Downloads/Zapret-Control-1.6.3-install.command
   ```

   Скрипт снимет quarantine, установит приложение в `/Applications` и запустит его.
3. Нажмите «Подключить». Пароль администратора macOS потребуется один раз — для установки helper'а, launchd-демона и DNS-настроек для доменов YouTube.

Сборка подписана ad-hoc и не нотаризована Apple.

### Windows

1. Запустите `Zapret-Control-1.4.3-setup.exe` или распакуйте `Zapret-Control-1.4.3-win-x64.zip` и откройте `Zapret Control.exe`.
2. Нажмите «Подключить» — при первом запуске приложение скачает движок Flowseal с GitHub и запустит стратегию. Может появиться запрос UAC.

Установщик не подписан сертификатом Microsoft, поэтому SmartScreen может показать предупреждение («Подробнее» → «Выполнить в любом случае»).

## Контрольные суммы SHA-256

```text
153962f517692f381f3d2886d9e0977addc5e62b990c7f7bcf2698a83588720b  Zapret-Control-1.6.3-mac-arm64.zip
ef69dc38e65459fce81f0865f0c9b24f2f0ac753d2b72ef89aba21431d93f5c6  Zapret-Control-1.6.3-install.command
5d2b004c36bcc157c4ceddfa069d392e7825803b592f71da7e0dcef99a963677  Zapret-Control-1.4.3-setup.exe
64f0c8ca083c4b84cb5d513fb151ae7b3670a6a3fb5344aae7ba04a7e62ecd58  Zapret-Control-1.4.3-win-x64.zip
```

## Исходный код и лицензия

- [Репозиторий Zapret Control](https://github.com/deims882/ZapretControl)
- [README: возможности, архитектура и сборка](https://github.com/deims882/ZapretControl/blob/main/README.md)
- [Linux-версия: запуск из исходников](https://github.com/deims882/ZapretControl#linux)
- [Лицензия MIT](https://github.com/deims882/ZapretControl/blob/main/LICENSE)
- [Третьи стороны и их лицензии](https://github.com/deims882/ZapretControl/blob/main/THIRD_PARTY_NOTICES.md)

Zapret Control управляет открытыми движками [Flowseal/zapret-discord-youtube](https://github.com/Flowseal/zapret-discord-youtube) (Windows) и [Flowseal/zapret-mac-discord-youtube](https://github.com/Flowseal/zapret-mac-discord-youtube) (macOS) на основе [bol-van/zapret](https://github.com/bol-van/zapret). Это не VPN и не прокси: приложение не скрывает IP и не шифрует трафик. Используйте инструмент с соблюдением законодательства вашей страны и правил провайдера.
