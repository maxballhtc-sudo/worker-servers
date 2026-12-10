# Центральные уведомления — 10.12.2026

GitHub-события этого проекта передаются в [Telegramm-notifications](https://github.com/maxballhtc-sudo/Telegramm-notifications). Одна тема на репозиторий: MyGit, topic 14. Доставка, оформление, права бота и закрепление релизов выполняются центральными Actions; опроса по таймеру нет.

Общий клиент .github/notifications/emit.mjs и event relay принимают начало/завершение существующих workflow, push, PR, Issues, ветки/теги и опубликованные Releases. В Worker relay сохранён по прежнему пути telegram-notify.yml, в остальных проектах — telegram-events.yml. Сам отправитель и служебные Issues центра исключены из уведомлений.

Secret NOTIFY_INBOX_TOKEN установлен: fine-grained PAT владельца, доступ только к Issues центрального репозитория. Telegram/App keys здесь не требуются. Relay выполняет код доверенной основной ветки и не запускает код PR с ключом очереди.

При новом/переименованном workflow обновить on.workflow_run.workflows, например повторным запуском installer центра. Ручной Forward events to Telegram hub с verify_release=true проверяет именно эту тему и текущие Release links. Успешный sender означает запись в очередь; реальную доставку подтверждает receipt центральных Actions с message_id. Открытые события повторяются при следующем event или ручном запуске центра, без фонового расписания.

Сборка/подпись и публикация файлов остаются здесь. После успешной сборки центр проверяет опубликованный Release этого проекта: APK/Windows получают постоянные ссылки. Telegram не объявляет APK готовым по одному статусу success. Существующие подписи/бинарники сохраняются. Подключение GitHub relay не устанавливает отдельный sender на внешние CI/VPS.

Внедрение и живая приёмка проверяются в центральном [OPERATIONS](https://github.com/maxballhtc-sudo/Telegramm-notifications/blob/main/docs/OPERATIONS.md).
