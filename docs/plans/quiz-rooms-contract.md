# Quiz rooms: the contract between the server, the app and the invite page

Date: 24 Dec 2026 · ADR 0152 · Plan: `docs/plans/quiz-rooms.md`. Where the two differ, this file is newer: it replaces the plan's event list
with whole-room snapshots, and its separate invite endpoints with one `preview` and one `join`.

## 1. Rules that shape it

- **The app never merges small changes.** Every change of a room sends the whole room (`room` event) with a rising `seq`. The app keeps the one with the
  highest `seq`. A lost or late message can therefore never leave a wrong screen. The one small event, `answered`, repeats the full list of who answered.
- **The right answer leaves the server only in `reveal`.** It is in no other response, event or log. The one exception is a player's own final answer in `fastest` (§3, `correct`).
- **The server's clock decides.** Every room carries `server_time_ms`.
- All times are Unix milliseconds. All JSON keys are snake_case.

## 2. The room (`QuizRoom`)

```jsonc
{
  "id": "01JFXW…",                // ULID, lower case
  "seq": 12,                      // rises by one with every change
  "server_time_ms": 1798131478596,
  "visibility": "private",        // private | public
  "code": "482916",               // null in a public room
  "invite_key": "…",              // 32 hex characters
  "channel": "presence-quiz-room.01jfxw….1", // the last number rises on every removal
  "status": "lobby",              // lobby | question | reveal | finished
  "options": {
    "mode": "timed",              // timed («ضد الوقت») | fastest («الأسرع»)
    "teams": false,
    "seconds": 10,                // 10 | 15 | 20 | 30
    "question_count": 10,         // 5 | 10 | 20
    "member_limit": 10,           // 2 to 10
    "categories": [],             // slugs; empty means all
    "difficulty": "mixed"         // mixed | easy | medium | hard
  },
  "host_seat": 1,                 // who can start, change options and remove now
  "members": [
    { "seat": 1, "icon": "crescent", "name": "عمر", "team": null, "ready": false, "online": true, "score": 0, "answer_ms": 0 }
  ],
  "game": null,                   // GameState while status is question, reveal or finished
  "results": null                 // Results while status is finished
}
```

- `icon`: `crescent`, `star`, `lantern`, `palm`, `compass`, `sun`, `minaret`, `pen`, `mountain`, `wave`. One of each at most.
- `name`: null when none was typed, and always null in a public room. The app shows the icon's name then.
- `team`: `green` | `gold`, null when `teams` is false. `members` is ordered by `seat`. A seat is never given again in the same room.

**GameState**

```jsonc
{
  "number": 1,                    // 1 for the first game, then 2 …
  "question_index": 0,            // from 0
  "question_count": 10,
  "starts_at_ms": 0, "closes_at_ms": 0,
  "next_at_ms": null,             // in reveal: when the next question or the results come
  "question": { "key": "…", "category_slug": "seerah", "category_name": "…", "difficulty": 2, "text": "…",
                "options": [ { "position": 0, "text": "…" } ] },
  "answered_seats": [1, 3],
  "reveal": null                  // Reveal only while status is reveal or finished
}
```

**Reveal:** `{ "right_position": 2, "answers": [ { "seat": 1, "position": 2, "correct": true, "scored": true, "answer_ms": 2310 } ] }`. One row for every player of
this game; `position` and `answer_ms` are null when there was no answer. In `fastest`, only the first right answer has `scored: true`.

**Results:** `{ "ranking": [ { "rank": 1, "seat": 1, "icon": "crescent", "name": "عمر", "team": null, "score": 7, "answer_ms": 52000 } ], "winner_seats": [1], "winning_team": null, "team_scores": null }`.
`team_scores` with teams: `{ "green": { "points": 9, "percent": 45 }, "gold": { … } }`. `ranking` keeps a player who left, with the icon and name they had.

## 3. Endpoints (`/api/v1`)

The member's secret travels in the header `Quiz-Member-Token`. `phone_id` is a random UUID the app makes for rooms only.

| Request | Body | Answer |
|---|---|---|
| `GET /quiz/rooms` | — | `{ "data": [ RoomPreview ] }`, public rooms that can be joined now, newest first, 30 at most |
| `POST /quiz/rooms` | `{ visibility, options, icon?, name?, phone_id }` | 201 `Joined` |
| `POST /quiz/rooms/preview` | exactly one of `{ code }`, `{ room_id }`, `{ invite_key }`, and optional `phone_id` | `{ "kind": "room", "room": RoomPreview, "challenge": null }` or `{ "kind": "challenge", "room": null, "challenge": ChallengePreview }` |
| `POST /quiz/rooms/join` | one of the three, and `{ icon?, name?, phone_id }` | `Joined` |
| `GET /quiz/rooms/{id}` | — | `QuizRoomView`. With `?peek=1` it does not mark the member online (the «مكانك محفوظ» cards) |
| `PATCH /quiz/rooms/{id}` | `{ options }` (the whole object) | `QuizRoomView` · host, in lobby or finished |
| `PATCH /quiz/rooms/{id}/me` | any of `{ icon, name, team, ready }` | `QuizRoomView` · in lobby or finished |
| `POST /quiz/rooms/{id}/start` | — | `QuizRoomView` · host |
| `POST /quiz/rooms/{id}/rematch` | — | `QuizRoomView` · host, from finished back to lobby |
| `POST /quiz/rooms/{id}/answers` | `{ game_number, question_index, position }` | `{ "accepted": true, "position": 1, "correct": null }` |
| `GET /quiz/rooms/{id}/answers` | — | `{ "game_number", "questions": [ { "question_index", "question", "reveal" } ] }`, the finished game's questions in order. Only in `finished`; else `quiz_room_wrong_state` |
| `POST /quiz/rooms/{id}/away` | — | 204. The app went to the background: in the lobby and the results the member is offline at once, until their next request. During a game it changes nothing |
| `POST /quiz/rooms/{id}/leave` | — | 204 |
| `DELETE /quiz/rooms/{id}/members/{seat}` | — | `QuizRoomView` · host |
| `DELETE /quiz/rooms/{id}` | — | 204 · host |
| `POST /quiz/rooms/{id}/socket-auth` | `{ socket_id, channel_name }` | `{ "auth": "…", "channel_data": "{\"user_id\":\"1\"}" }` |

- **`QuizRoomView`** = `{ "room": QuizRoom, "me": { "seat": 1, "answer_position": null, "answer_correct": null }, "socket_key": "…" }`. `socket_key` is the socket server's public key (never the secret), so the app holds none. `answer_position` is my answer to the current question.
- **`correct` / `answer_correct`**: in `fastest`, true or false for my own final answer at once (a wrong one is out of this question). In `timed` always null until the reveal. Nobody else sees it before the reveal.
- **`Joined`** = `QuizRoomView` and `"token": "…"`.
- **`RoomPreview`** = `{ "id", "visibility", "host": { "icon", "name" }, "member_count", "member_limit", "taken_icons": [], "state": "open" | "full" | "playing", "options" }`.
- **Joining twice:** the same `phone_id` gets its own seat back with a new token (the old one stops working), in any status. So a repeated request is safe.
- **A taken icon** is not an error: a free one is given. **An answer** sent twice returns the first one, unchanged.
- `GET /quiz/rooms/{id}`, an answer and `socket-auth` mark the member online. A member who goes offline keeps `ready`, but `start` is refused (`quiz_room_not_ready`) until every member is ready **and** online.

**Error codes** (problem details): `quiz_room_not_found` 404 (wrong code, closed room, unknown key: one answer), `quiz_room_full` 409, `quiz_room_playing` 409,
`quiz_room_removed` 403 (this phone was removed), `quiz_room_member_required` 401 (missing or old token), `quiz_room_host_only` 403, `quiz_room_not_ready` 409,
`quiz_room_wrong_state` 409, `quiz_answer_closed` 409, `quiz_rooms_busy` 503 (too many open rooms). Too many tries: 429 `too_many_requests`.

## 4. Socket events (channel `room.channel`, signed)

| Event | Data | When |
|---|---|---|
| `room` | `QuizRoom` | After every change |
| `answered` | `{ "game_number", "question_index", "seats": [1, 3] }` | Someone answered and the question goes on |
| `moved` | `{}` | On the old channel after a removal: ask for the room again. The removed phone gets `quiz_room_removed` |
| `closed` | `{ "reason": "host" \| "idle" \| "empty" }` | The room is deleted |

## 5. The flow of a game

1. `start`: status `question`, index 0, `starts_at_ms` = now + 3,500. The app shows ٣، ٢، ١ until then and has the question ready.
2. An answer counts from `starts_at_ms` − 300 (small clock differences; its time is then 0) until `closes_at_ms` + 500.
3. The question closes at `closes_at_ms` + 500, or when every online player has answered; in `fastest` also at the first right answer. Status `reveal`, `next_at_ms` = now + 4,000.
4. Next question: `starts_at_ms` = now + 700. After the last one: `finished`.
5. **App's safety net:** with no `room` event 2 seconds after `closes_at_ms` + 500 or `next_at_ms`, or after any reconnect, ask `GET /quiz/rooms/{id}`.
   In the lobby and the results it asks every 5 seconds while its channel is not live, and subscribes again after a refused subscription.
6. **An early tap** (after the question shows and before `starts_at_ms`) is kept by the app and sent at `starts_at_ms`.

## 6. The challenge («تحدَّ صديقك»)

| Request | Body | Answer |
|---|---|---|
| `POST /quiz/challenges` | `{ icon?, name?, phone_id }` | 201 `ChallengeAttemptView` (the creator starts at once) |
| `POST /quiz/challenges/join` | one of `{ code }`, `{ invite_key }`, and `{ icon?, name?, phone_id }` | `ChallengeAttemptView` |
| `GET /quiz/challenges/{id}` | — | `ChallengeAttemptView` |
| `POST /quiz/challenges/{id}/next` | — | `ChallengeAttemptView` with the next question started |
| `POST /quiz/challenges/{id}/answers` | `{ question_index, position }` (`position` null when time ran out) | `ChallengeAttemptView` with `reveal` |

- 10 questions, mixed difficulty, 10 seconds each. The header token works as in rooms. A repeated `next` returns the question already started, with its first times.
- **`ChallengeAttemptView`** = `{ "token": "…" | null, "server_time_ms", "challenge": { "id", "code", "invite_key", "host": {icon,name}, "player_count", "player_limit": 10, "question_count", "seconds", "expires_at_ms" }, "attempt": { "seat", "status": "ready" | "question" | "reveal" | "finished", "score", "answer_ms", "question_index", "starts_at_ms", "closes_at_ms", "question": Question | null, "reveal": { "right_position", "position", "correct" } | null }, "ranking": [ … ] | null }`.
  `token` only from create and join. A `finished` attempt still carries its last `question` and `reveal`. `seat` is the caller's, so the app can mark their row. `ranking` (as in Results) only once this attempt is finished; it holds finished players.
- **`ChallengePreview`** = `{ "id", "host": {icon,name}, "player_count", "player_limit", "question_count", "seconds", "state": "open" | "full" }`.
- A challenge code and a room code never clash: the same code box and the same `preview` serve both. Kept 7 days. While `ready`, `question_index`, `starts_at_ms` and `closes_at_ms` are 0. Errors: `quiz_challenge_not_found` 404, `quiz_challenge_full` 409,
  `quiz_room_member_required` 401, `quiz_answer_closed` 409.

## 7. Links

`https://taybah-app.com/room#<invite_key>` → the page asks `POST /quiz/rooms/preview` → opens `taybah://quiz/rooms/join?key=<invite_key>`. The same link serves a challenge; the app
asks `preview` and goes to the room or the challenge.
