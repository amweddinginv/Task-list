# Aboud's Tasks

A one-list to-do app in the Microsoft To Do style. It's an installable web app (PWA) that runs from the iPhone home screen. Data lives in Supabase (project **Tracker**), and the site is hosted on Vercel.

- **App:** Vite + vanilla JS (`index.html`, `src/main.js`, `src/style.css`)
- **Data:** Supabase table `public.tasks`, with files in the private Storage bucket `task-files`. Realtime is on, so changes show up live on every device.
- **Login:** email and password (Supabase Auth), so it works inside the home screen app and with the default Supabase emails (no SMTP needed). The first account to sign in becomes the owner, and later sign-ups are refused. Row level security limits every row to its owner.
- **Reminders:** Web Push. The Edge Function `send-reminders` (`supabase/functions/send-reminders`) is run every minute by pg_cron. It sends:
  - a push when a task's `reminder_at` time arrives
  - a 9 am push for tasks due that day that have no reminder time

  The VAPID keys and the cron secret are kept in Supabase Vault.

## Morning weather

The sun button in the Tasks header turns on a daily forecast notification (default 7 am, changeable to 5–10 am).

- **Location:** the app saves your location, rounded to about 1 km, in `public.user_settings`. It refreshes the location each time the app is opened, if location access is allowed.
- **Place name:** comes from BigDataCloud's free reverse-geocoding service.
- **Forecast:** comes from Open-Meteo (free, no key).
- **Sending:** the `send-reminders` function sends the notification during the chosen hour, in your time zone, once a day.

## Mood tracker

The **Mood** tab logs one mood per day in `public.mood_entries`, with these columns:

| column | meaning |
|---|---|
| `day` | The date. One row per day. |
| `mood` | 5 = Great, 4 = Good, 3 = Okay, 2 = Bad, 1 = Awful |
| `note` | Optional note. |

- **Daily check-in:** at 9 pm local time (changeable in the tab, or off), a "How was your day?" notification is sent, but only if today isn't logged yet. Tapping it opens the mood picker. The settings live in `user_settings.mood_reminder_enabled` and `user_settings.mood_hour`.
- **Logging with SQL:**
  ```sql
  insert into public.mood_entries (day, mood, note) values (current_date, 4, '')
  on conflict (user_id, day) do update set mood = excluded.mood, note = excluded.note;
  ```

## Horoscope

The top of the **Mood** tab shows the Capricorn horoscope from Astrology.com.

- **Periods:** Yesterday, Today, Tomorrow, This week and Next week, with a link to the original page.
- **Fetching:** the Edge Function `horoscope` reads the pages and caches each one for 2 hours in `public.horoscope_cache`.
- **Other signs:** pass a different sign in the request body: `{"sign":"leo"}`.
- **Scope:** for personal use only.

## Workout level

The level button at the top right of the Tasks header turns workouts into a Black Ops-style rank. It reads `public.workout_sets` (one row per set) and updates live.

| column | meaning |
|---|---|
| `performed_on` | The workout date. |
| `exercise`, `muscle` | Muscle is one of Shoulders, Back, Chest, Arms, Legs, Core. |
| `weight_lb`, `implements` | Weight per implement; `implements` is 2 for a pair of dumbbells. |
| `side` | `left` or `right` for single-arm work, one row per side. |
| `set_no`, `reps`, `note` | Drop sets share a `set_no`. |

- **XP:** weight × implements × reps ÷ 10 per set, 100 per workout day, 50 per exercise record per day.
- **Levels:** 1 to 55 (level n to n+1 costs 300 + 20(n−1) XP), then Prestige 1 to 10, then Prestige Master up to level 1,000 at 1,000 XP a level.
- **Weeks (Monday to Sunday, from Dec 7, 2026):** 4 or more workout days add one week to the kill streak and give 250 XP × the streak, up to 5. Fewer uses a pass if you have one, so the week costs nothing. Without a pass, the streak resets and you lose two levels per missed workout, never below level 1 of the current prestige. A week is judged once Sunday is over.
- **Passes:** you earn one for every 4 weeks in a row of the kill streak, and one for each prestige reached. You can hold at most 2.
- **Multiplier:** a week's set XP is multiplied by the streak snowball times the week bonus.
  - **Snowball:** goes up by 0.1 for each week already in the kill streak, up to x2.5 at 15 weeks. A missed week resets it to x1.
  - **Week bonus:** x1.25 at 4 workout days, x1.4 at 5, and x1.5 at 6 or 7.
  - **Example:** an 8-week streak with 5 workout days gives x1.8 × x1.5 = x2.7.
- **Extra days:** a 5th workout day in a week gives +250 XP, a 6th +150 and a 7th +50, as soon as each one happens. The rewards shrink because each extra training day adds less muscle than the one before.
- **Bonuses:** `public.recovery_logs` gives +50 XP for training at Movati, +25 XP for a sauna and +25 XP for a cold shower, once each per day. These don't count toward the 4 workouts.
- **Camos (per muscle, like weapon camos):**
  - **Woodland, Desert and Urban** unlock at 25, 100 and 250 sets for that muscle.
  - **Gold** needs a strength target: overhead press 95×8, 8 pull-ups, incline dumbbell 50s×10, curl 70×8, squat 175×5, or 10 hanging leg raises.
  - **Diamond** unlocks once every muscle is Gold. It needs overhead press 135×5, 15 pull-ups, incline 70s×10, curl 100×8 plus 20 dips, squat 260×5, or 15 toes-to-bar plus a 3-minute plank.
  - **Dark Matter** needs every muscle on Diamond plus a marathon, logged in `recovery_logs` with kind `marathon` for +5000 XP. It makes the badge glow purple.
  - **Logging:** bodyweight moves log weight 0, and timed holds log seconds as reps.
- **Loot fund:** `public.loot` holds real money for guilt-free spending. You earn $5 per workout day, $25 per pass earned, $100 per prestige and $50 per Gold camo, and `spend` rows are subtracted. `wish` rows are items locked until a milestone: a best streak in weeks, a prestige, or a number of Gold camos. A wish whose name matches a spend row counts as bought and is hidden.
- **Bodyweight moves:** pull-ups and dips set `bodyweight = true`. Their load is bodyweight (173 lb in `BODYWEIGHT_LB`) minus `assist_lb` plus any added weight, so more machine assistance earns less XP. Assisted sets never count toward camo challenges.
- The logic lives in `src/level.js`.

## Routines (scheduled notifications)

`public.routines` holds fixed-time notifications on chosen weekdays. When one is tapped, `open_url` opens, for example Apple Maps directions.

| column | meaning |
|---|---|
| `title`, `body` | The notification text. |
| `days` | Weekdays: 0 = Sunday … 6 = Saturday. |
| `at_time` | Local time, such as `'08:30'`. |
| `open_url` | The link opened when the notification is tapped. |
| `enabled` | `false` turns the routine off. |

The routine is sent once a day, within 15 minutes of `at_time`.

```sql
-- Pause / resume the McMaster commute reminder
update public.routines set enabled = false where title like '%McMaster%';

-- Add Friday too
update public.routines set days = '{1,2,3,4,5}' where title like '%McMaster%';
```

Apple Maps links: `https://maps.apple.com/?daddr=<address>&dirflg=d`. `dirflg` is `d` for driving, `w` for walking or `r` for transit.

## Users and layouts

There are two accounts. Each one sees only its own rows: every table has row level security on `user_id = auth.uid()`, and the app sends the signed-in user's `user_id` on every insert.

| user | layout | what they see |
|---|---|---|
| Aboud | `board` | Tasks (To Do list, projects, Trello-style Overview), Calendar and Mood tabs |
| Maram | `notes` | An iPhone Notes-style checklist app: a list of lists, and each list opens like a note |

- **Layout setting:** `user_settings.layout` (`'board'` or `'notes'`). The app reads it right after sign-in.
- **Notes layout storage:** each list is a row in `projects`, and each checklist item is a row in `tasks` (`title`, `done`, `order`, `project_id`).
- **Sign-ups:** closed, except for emails in `public.signup_allowlist`.
- **Passwords:** each person can change theirs (Maram: ⋯ → Change Password).
- **SQL from a Claude chat:** inserts without a login default to Aboud's account (the oldest active user). To add something for Maram, set `user_id` to her id explicitly, for example:
  ```sql
  insert into public.tasks (title, project_id, user_id)
  select 'Milk', p.id, p.user_id from public.projects p
  where p.name = 'Groceries' and p.user_id = (select id from auth.users where email = 'maram_farman@hotmail.com');
  ```

## Run locally

```
npm install
npm run dev
```

`src/config.js` holds the public Supabase URL, the publishable key and the VAPID public key. The Vercel environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_VAPID_PUBLIC_KEY` override them if set. Nothing secret is in this repo.

## Editing tasks with SQL (for another Claude chat)

Any Claude chat with the Supabase connector can manage the list directly. Run SQL on project **Tracker** (`qoizudddelbifkibcize`) against `public.tasks`. The app updates live.

### Columns

| column | type | meaning |
|---|---|---|
| `id` | text | Unique id. Leave it out on insert and one is generated. |
| `user_id` | uuid | Owner. Leave it out: it defaults to the only account. |
| `title` | text | The task text. |
| `important` | boolean | `true` = starred (red). |
| `priority` | text | `'normal'` or `'low'` (green "Low priority" tag). A starred task counts as high. |
| `done` | boolean | `true` = ticked off, shown under Completed. |
| `completed_at` | bigint | When it was ticked off, in milliseconds since 1970. Set automatically when `done` becomes true. Cleared when it is un-ticked. |
| `created` | bigint | When it was created, in milliseconds since 1970. Has a default. |
| `"order"` | double precision | Position in the list. **A smaller number is higher in the list.** Leave it out on insert to put the task at the bottom. Put it in double quotes, because `order` is a SQL keyword. |
| `due` | date | Due date, such as `'2026-11-20'`. Shown blue when it is today and red when it is overdue. |
| `repeat` | text | `null`, `'daily'`, `'weekdays'`, `'weekly'`, `'monthly'` or `'yearly'`. Needs a `due` date. Ticking it off **in the app** creates the next one. |
| `reminder_at` | timestamptz | The **due time**: the task's due date plus a time, such as `'2026-11-20 15:30 America/Toronto'`. A push notification is sent at this moment. In the app it shows as "Due Fri, Nov 20, 3:30 PM". Keep it on the same day as `due`. `null` means no time: the task gets the 9 am "due today" push instead. |
| `reminded_at` | timestamptz | Set when the reminder push was sent. Reset automatically when `reminder_at` changes. |
| `due_notified` | date | The day the 9 am "due today" push was sent. Internal. |
| `notes` | text | Free-text notes. |
| `steps` | jsonb | Subtasks: `[{"id":"s1","title":"…","done":false}]` |
| `links` | jsonb | `[{"url":"https://…","label":"…"}]` |
| `files` | jsonb | Attachments in Storage bucket `task-files`: `[{"id":"<path>","name":"…","type":"image/png","size":1234}]`. Add files in the app, not with SQL. |
| `updated_at` | timestamptz | Set automatically. |

### How order works

The open tasks are sorted by `"order"`, smallest first. Imported tasks use steps of 1000 (1000, 2000, …), so there is room between them.

- **Put a task between two others:** use a number between theirs. For example, between 2000 and 3000, use 2500.
- **Move a task to the top:** use something smaller than the current smallest. For example: `update tasks set "order" = (select min("order") - 1000 from tasks where not done) where id = '…';`
- **Add a task at the bottom:** leave `"order"` out.

### Examples

```sql
-- See the open list in order
select id, title, due, important from public.tasks where not done order by "order";

-- Add a task (goes to the bottom)
insert into public.tasks (title, notes) values ('Book the car service', 'Ask about winter tires');

-- Add a starred task at the top, due Friday at 9:30 (notification at 9:30)
insert into public.tasks (title, important, due, reminder_at, "order")
values ('Call the venue', true, '2026-11-20', '2026-11-20 09:30 America/Toronto',
        (select coalesce(min("order"), 1000) - 1000 from public.tasks where not done));

-- Add a task with steps
insert into public.tasks (title, steps) values ('Clean the garage',
  '[{"id":"s1","title":"Sort shelves","done":false},{"id":"s2","title":"Sweep","done":false}]');

-- Edit
update public.tasks set title = 'Return the drill to Canadian Tire', due = current_date + 1 where id = 't11canadiantire';

-- Tick off (completed_at is filled in automatically)
update public.tasks set done = true where id = 't09car';

-- Un-tick
update public.tasks set done = false where id = 't09car';

-- Tick one step inside a task (step 0 = the first step)
update public.tasks set steps = jsonb_set(steps, '{0,done}', 'true') where id = 't09car';

-- Delete
delete from public.tasks where id = '…';
```

Notes:
- A repeating task ticked off with SQL does not create the next one. Only the app does that. To keep it repeating, move its `due` (and `reminder_at`) forward instead of setting `done`.
- Times without a time zone are read as UTC. Add `America/Toronto` (or your zone) to reminder times.

## Database objects

These live in Supabase. The schema was applied as migration `tasks_schema`.

- **Tables:** `tasks` and `push_subscriptions`, both with RLS by `auth.uid()`
- **Triggers:**
  - `tasks_before_write` sets the default order, `completed_at` and the reminder resets
  - `single_owner_guard` closes sign-ups after the first account
  - `claim_orphan_tasks` gives unowned rows to the owner
- **Function:** `get_push_config()` reads the Vault secrets. Only the service role can call it.
- **Cron job:** `send-reminders` runs every minute and posts to the Edge Function with the `x-cron-secret` header.

## Projects

Projects appear as cards at the top of the Tasks tab, each with a progress bar and a status. Tapping a card filters the list to that project. The **Overview** card shows a Trello-style board: one list per project (add cards inline, drag cards between lists on desktop), with the General list (tasks without a project) underneath.

The projects live in `public.projects`:

| column | meaning |
|---|---|
| `name` | The project name. |
| `color` | Hex colour, such as `#00a86b`. |
| `status` | `not_started`, `working`, `stuck` or `done`. |
| `order` | Position of the card. Smaller is further left. |
| `archived` | `true` = finished card. It leaves the board and shows under **Archived**, where it can be restored. |

**On the board:** drag tasks up and down inside a card, into another card, or to and from the General list (mouse: just drag; phone: press and hold, then drag). Drag a card's header, or its tile in the top strip, left or right to reorder cards. When every task in a card is done, a **Finish card** button appears; finishing sets `status = 'done'` and `archived = true` (also in each card's ⋯ menu). The zoom is locked on phones.

```sql
-- Finish (archive) a card, or bring it back
update public.projects set status = 'done', archived = true where name = 'Current Outing';
update public.projects set archived = false, status = 'working' where name = 'Current Outing';
```

**Card percentages show today only** (America/Toronto day):
- They count tasks due today or overdue, plus any task completed today.
- The percentage is the done ones out of that set.
- Future and undated tasks only count if they were completed today.
- With nothing in the set, no percentage is shown.
- It updates on every tick and resets at midnight.

A task belongs to a project through `tasks.project_id`. `null` means no project; those tasks make up the **Later Problem** list at the bottom of the Overview.

**Later Problem** has tag filters and two sort orders:
- `tasks.tag`: `avenjineers`, `1p13`, `life`, `other`, or `null`.
- `tasks.pending`: `true` = waiting on an update (shown as "Pending update").
- **Priority** sort: Important first, then Normal, then Low.
- **Pending** sort: pending tasks on top, then by priority.

```sql
-- Add a later problem tagged 1P13, waiting on an update
insert into public.tasks (title, tag, pending) values ('Ask about lab room booking', '1p13', true);
```

```sql
-- Add a task to the Lending Library project
insert into public.tasks (title, project_id)
values ('Print library cards', (select id from public.projects where name = 'Lending Library'));

-- Move a task into a project
update public.tasks set project_id = (select id from public.projects where name = 'Live') where id = '…';

-- New project / set status
insert into public.projects (name, color, "order") values ('Garage', '#a25ddc', 4000);
update public.projects set status = 'stuck' where name = 'Live';

-- Progress per project
select p.name, count(t.*) filter (where t.done) as done, count(t.*) as total
from public.projects p left join public.tasks t on t.project_id = p.id group by p.name, p."order" order by p."order";
```

## Calendar (Outlook sync) — for another Claude chat

The **Calendar** tab shows `public.calendar_events`. The Edge Function `outlook-sync` keeps that table in two-way sync with the owner's Outlook (Microsoft 365) calendar about every minute. Changes made here reach Outlook within seconds: a database trigger starts a sync as soon as a row changes. Outlook sends the meeting invites, updates and cancellations from the owner's account.

**To add, change or delete events, just change rows with SQL** on project **Tracker** (`qoizudddelbifkibcize`). Don't set `sync_state`, `outlook_id` or `remote` yourself; the triggers handle them.

### Columns you can set

| column | meaning |
|---|---|
| `subject` | Title. |
| `start_at`, `end_at` | `timestamptz`. Always give the zone, such as `'2026-11-20 13:00 America/Toronto'`. |
| `is_all_day` | `true` for all-day events. Then use local midnights: start = the day at 00:00 and end = the next day at 00:00 (in America/Toronto). |
| `location` | Free text, such as `'Joey''s, 25 Main St'`. |
| `attendees` | Invitees. Outlook emails them an invite. `[{"email":"sam@example.com","name":"Sam","type":"required"}]`. `type` is `required` or `optional`. `response` is filled in by sync (`accepted`, `declined`, `tentativelyAccepted`, `none`). |
| `is_online_meeting` | `true` = add a Teams meeting link. The link appears in `online_url` after sync. |
| `notes` | Plain-text description. |
| `reminder_minutes` | Minutes before the start for the reminder. `null` = none. The app also sends a phone push at this time. |
| `show_as` | `free`, `tentative`, `busy`, `oof` (away) or `workingElsewhere`. |
| `categories` | Such as `'["Blue category"]'`. Presets: Red, Orange, Yellow, Green, Blue, Purple category. |
| `sensitivity` | `normal` or `private`. |
| `recurrence` | Repeating events, in the Microsoft Graph format: `{"pattern":{"type":"weekly","interval":1,"daysOfWeek":["tuesday"]},"range":{"type":"noEnd"}}`. Types: `daily`, `weekly` (with `daysOfWeek`), `absoluteMonthly` (with `dayOfMonth`), `absoluteYearly` (with `dayOfMonth` and `month`). For an end, use `"range":{"type":"endDate","endDate":"2027-03-01"}`. The range start date is taken from `start_at`. |

### Columns filled in by sync (read only)

| column | meaning |
|---|---|
| `outlook_id` | The event's ID in Outlook. |
| `event_type` | `singleInstance`, `occurrence` (one date of a series), `exception` (a changed date of a series) or `seriesMaster` (the rule; hidden in the app). |
| `series_master_id` | For an occurrence: the `outlook_id` of its series master. |
| `organizer`, `is_organizer`, `response_status` | Who organized the event. For invites you received, `is_organizer = false`. |
| `web_link` | The event's link in Outlook. |
| `sync_state` | `synced`, `pending_create`, `pending_update`, `pending_delete` or `error`. |
| `sync_error` | The error message if `sync_state = 'error'`. |

### Examples

```sql
-- What's on this week
select id, subject, start_at at time zone 'America/Toronto' as starts, location, sync_state
from public.calendar_events
where event_type <> 'seriesMaster' and start_at >= date_trunc('week', now()) and start_at < date_trunc('week', now()) + interval '7 days'
order by start_at;

-- Lunch Friday 1-2 pm at Joey's, invite Sam
insert into public.calendar_events (subject, start_at, end_at, location, attendees)
values ('Lunch with Sam', '2026-11-20 13:00 America/Toronto', '2026-11-20 14:00 America/Toronto', 'Joey''s',
        '[{"email":"sam@example.com","name":"Sam","type":"required"}]');

-- Teams meeting every Tuesday 10:00-10:30 until March
insert into public.calendar_events (subject, start_at, end_at, is_online_meeting, attendees, recurrence)
values ('Weekly sync', '2026-11-24 10:00 America/Toronto', '2026-11-24 10:30 America/Toronto', true,
        '[{"email":"team@example.com","type":"required"}]',
        '{"pattern":{"type":"weekly","interval":1,"daysOfWeek":["tuesday"]},"range":{"type":"endDate","endDate":"2027-03-31"}}');

-- All-day event
insert into public.calendar_events (subject, start_at, end_at, is_all_day, show_as)
values ('Day off', '2026-11-27 00:00 America/Toronto', '2026-11-28 00:00 America/Toronto', true, 'oof');

-- Move an event (attendees get an update)
update public.calendar_events set start_at = start_at + interval '1 hour', end_at = end_at + interval '1 hour' where id = '…';

-- Add a person to an existing meeting
update public.calendar_events set attendees = attendees || '[{"email":"alex@example.com","type":"required"}]'::jsonb where id = '…';

-- Cancel / delete an event (attendees get a cancellation). Use this UPDATE: it needs no delete confirmation.
update public.calendar_events set sync_state = 'pending_delete' where id = '…';

-- Delete a whole repeating series: mark its series master
update public.calendar_events set sync_state = 'pending_delete'
where outlook_id = (select series_master_id from public.calendar_events where id = '…');

-- Change the whole series (time, title, attendees…): update the row with event_type = 'seriesMaster'
-- Change only one date of a series: update that occurrence row
```

Notes:
- Answering an invite (accept, tentative or decline) is done in the app's event view, or through the function: `POST outlook-sync {"action":"respond","id":"<row id>","response":"accept"}`.
- The sync window is 90 days back to 400 days ahead.
- If `sync_state = 'error'`, read `sync_error`. Fix the row, or set `sync_state = 'pending_retry'` to try again.
- Times: the owner is in `America/Toronto`.
