# STEPGLOW — библия канала

Свой репозиторий `pomsuq-gif/Stepglow` (перенесён из `YT-Channel-4`). Англоязычные YouTube Shorts:
**короткие 3D-мультфильмы-притчи про работу, успех и привычки** — «работай с умом, а не на износ»,
фокус, маленькие шаги, быстрые провалы, удача и труд. Без голоса: только музыка и текст в кадре.
Производство — тот же конвейер «всё кодом» (Remotion + Three.js). Навык: `.claude/skills/stepglow-shorts/`.

| | |
|---|---|
| Название | **Stepglow** — «step» (маленькие шаги, ступени, лестницы — главный образ канала) + «glow» (огонёк в груди героя) |
| Хэндл | `@Stepglow` (свободен на 2026-11-16 — занять при создании канала) |
| Язык | английский (владелец общается по-русски) |
| Формат | Shorts 9:16, ~30–40 с, 1080×1920, **30 к/с**, без озвучки |
| Категория YouTube | Education (запасной — People & Blogs) |
| Код выпусков | первый — `NC001` (сделан до названия канала); следующие — `SG002`, `SG003`… |

## Ниша и эталон

Эталон — Short канала **SIMPLY ANIMATED** «Work smart over hard» (https://youtube.com/shorts/jL9-mTsGsJE,
33,5 с): белые стикмены на чёрном, 6 сцен-уроков по ~5,5 с, каждая — одна мысль и одна визуальная метафора,
надписи в кадре, между сценами затемнение, один музыкальный трек с дропом посередине.
Разбор с таймингами — `episodes/nc001-work-smart/reference.md`.

Темы, которые ложатся в формат (по одной на выпуск или 5–6 уроков в одном): работа с умом против
работы на износ, фокус против многозадачности, «удача» как невидимая лестница, сложный процент
маленьких усилий, первый шаг и мелкие ступени, провал быстрее = успех быстрее, привычки, дисциплина,
откладывание, сравнение себя с другими, деньги и время.

## Визуальный стиль — **Inner Light** (выбор владельца)

- Мир: ночная тёмно-синяя сцена (`#111b30` → `#020308`), мягкий синий свет за героями, зерно, виньетка,
  bloom. 3D (Three.js в Remotion), свой шейдер (`kit3d.tsx`).
- Герой — **фарфоровый стикмен** (белый → голубая тень, мягкий ободок света). Пропорции `BODIES.core`:
  крупная голова, плотное тело-«пилюля», короткие крепкие руки и ноги. **Стикмен — обязателен**
  (владелец отверг вариант без человечка: камни, фонари, кристаллы, игрушки, хром).
- **Огонёк в груди** — фирменный приём: показывает состояние героя.
  оранжевый и тускнеет = пашет на износ · голубой = спокоен и работает с умом · красная вспышка = провал ·
  зелёный = победа · золото = успех/вершина.
- Акценты: золото `#ffd66b`, голубой `#38e8ff`, красный `#ff5a5a`, зелёный `#7dffa0`.
- Шрифт кадра — **Sora 600** (надписи как у эталона: короткие, по центру, без заглавных капсом).
- Другие стили, которые пробовали (`looks.ts`): Dipped, Gold Joints, Visor, Neon Edge — запасные.

## Звук

Музыка — трек эталона (`studio/public/nc001/music.m4a`; владелец считает его свободным).
Риск Content ID: если YouTube выставит претензию — бесплатный трек из Аудиотеки YouTube
с тем же темпом. Все тайминги сцен — по сетке бита (`anim.ts`: дроп 14,51 с, бит 0,6325 с).
Для нового трека — сначала измерить его сетку (см. навык). Громкость −14 LUFS (`tools/master.sh`).

## Оформление канала (`review/brand-stepglow/`, код — `studio/src/channels/stepglow/Brand.tsx`)

- **Надпись** «step» белым + «glow» золотым свечением, Sora 600, строчные, трекинг −0,03 em.
- **Без слоганов.** «SMALL STEPS · BIG LIGHT» владелец назвал «ИИшным и нейрослопным» — убрали.
- **Аватар** — только текст по центру на ночном фоне (`SG-AvatarA` в две строки «step/glow»,
  `SG-AvatarB` монограмма «sg», `SG-AvatarC` в одну строку). Картинки-аватары (герой на ступенях,
  портрет, ступени) владелец отверг. Окончательный выбор A/B/C — за владельцем.
- **Аватар со стикменом** (по просьбе владельца 2026-11-17, `Avatars.tsx`): `SG-AvatarD` — на золотой ступени с поднятой рукой, `SG-AvatarE` — портрет с огоньком в груди, `SG-AvatarF` — плоская 2D-иконка на трёх ступенях, `SG-AvatarG` — 3D-подъём на три ступени. Превью в круге 400/98 px — `review/brand-stepglow/avatars-stickman-preview.png`.
- **Шапка** 2560×1440 — надпись строго по центру; сбоку герой на светящихся ступенях
  (`SG-BannerA/B/C`); всё важное — в полосе 1546×423 по центру (телефон).
- **Водяной знак** на каждом ролике — `Watermark` в `Brand.tsx`: «stepglow» по центру, y = 1735,
  46 px, приглушённый (белый 27 %, золото 34 %). Уже встроен в композицию выпуска; на готовый ролик
  накладывается без перерендера (команда — в навыке). Надписи сцен держать **выше y ≈ 1680**.

## Публикация

- Поля — `episodes/<ep>/youtube.md` (образец — NC001): название ≤ 100 символов (короткая известная
  фраза + эмодзи), описание 2 строки + `#shorts #motivation …`, теги — максимум ≤ 500 символов
  (с кавычками у многословных), закреплённый комментарий — выбор из двух по первой сцене.
- Настройки: English · Education · не для детей · пометка ИИ не нужна (3D-анимация, без людей и голоса) ·
  сначала Private → «Запланировать».
- Время: вт–чт 12:00–15:00 по Нью-Йорку (20:00–23:00 мск); запасной — вс 9:00–11:00 ET или
  пн 7:00–9:00 ET; через 2–3 недели сверить с YouTube Studio → «Когда ваши зрители на YouTube».

## Выпуски

| Код | Тема | Где | Статус |
|---|---|---|---|
| NC001 | Work smart over hard (6 уроков, эталон SIMPLY ANIMATED) | `episodes/nc001-work-smart/`, `studio/src/episodes/nc001-work-smart/` | готов: `review/nc001/NC001-final-wm.mp4` (33,5 с, 1080×1920, 30 к/с, −14 LUFS, со знаком), поля `youtube.md`, раскадровка `storyboard.md` |
| SG002 | Great things always start small (костёр · гора · доминошки, эталон https://youtube.com/shorts/MYjL0aPNzVA) | `episodes/sg002-start-small/`, `studio/src/episodes/sg002-start-small/` | готов: `review/sg002/SG002-final.mp4` (1080×1920, 60 к/с, 33,5 с, −10 LUFS, со знаком); поля `youtube.md`, раскадровка `storyboard.md` |
| SG003 | Which one are you? — Same bar (пятеро на турнике: Motivation · Ego · Obsession · Discipline · Talent, эталон https://youtube.com/shorts/y5Gvf_sTOfs) | `episodes/sg003-same-bar/`, `studio/src/episodes/sg003-same-bar/` | готов: `review/sg003/SG003-final.mp4` (1080×1920, 60 к/с, 28,9 с, −10 LUFS, со знаком); поля `youtube.md`, раскадровка `storyboard.md`, разбор `reference.md` |
| SG004 | Who lasts longest? — A hurt ego is unbeatable (пятеро в планке: Motivated · Talented · Disciplined · Ego · Obsessed, эталон https://youtube.com/shorts/635IQyyI5Jo) | `episodes/sg004-hurt-ego/`, `studio/src/episodes/sg004-hurt-ego/` | черновик v4: `review/sg004/SG004-v4.mp4` (1080×1920, 60 к/с, 20,06 с, −10 LUFS, со знаком); поля `youtube.md`, раскадровка `storyboard.md`, разбор `reference.md` |
| SG005 | Who reaches the top? — Discipline gets you to the top (шестеро на канатах: Motivation · Ego · Obsession · Discipline · Day 1 · On drugs, эталон https://youtube.com/shorts/IHFYcSgEdEI) | `episodes/sg005-top/`, `studio/src/episodes/sg005-top/` | v2: `review/sg005/SG005-v2.mp4` (1080×1920, 60 к/с, 44,98 с, −10 LUFS, со знаком); поля `youtube.md`, раскадровка `storyboard.md`, разбор `reference.md` |
| SG006 | Who quits first? — Which one carries you? (четверо несут камни по бесконечной лестнице: Motivation · Ego · Obsession · Discipline; идея — подсказка YouTube Studio, без эталона; музыка — трек SG002) | `episodes/sg006-quit/`, `studio/src/episodes/sg006-quit/` | черновик: `review/sg006/` (1080×1920, 60 к/с, 33,5 с); поля `youtube.md`, раскадровка `storyboard.md` |
| SG007 | Ego vs Everyone — армрестлинг (Ego против Motivation · Laziness · Talent · Obsession · Discipline, эталон — ролик владельца «Why Discipline Is Stronger Than Ego»); стиль «игрушечные кубики» в реальном турнирном зале | `episodes/sg007-ego/`, `studio/src/episodes/sg007-ego/` | готов: `review/sg007/SG007-final.mp4` (1080×1920, 60 к/с, 39,9 с, −10 LUFS, со знаком); поля `youtube.md`, разбор `reference.md` |
| SG008 | Never Underestimate a Heartbroken Man — Who runs the longest? (пятеро на беговых дорожках: Motivation · Ego · Talent · Discipline · Heartbroken; своя идея на схеме хитов, разбор — `growth.md`; музыка — трек эталона SG004, 20 своих звуков ElevenLabs) | `episodes/sg008-heartbroken/`, `studio/src/episodes/sg008-heartbroken/` | чистовик: `review/sg008/SG008-final.mp4` (1080×1920, 60 к/с, 24 с, −10 LUFS, со знаком; мультяшная обводка, 23 звука ElevenLabs, хвост музыки после 20 с приглушённый); поля `youtube.md`, раскадровка `storyboard.md`, сведение `tools/sg008_mix.py` |
