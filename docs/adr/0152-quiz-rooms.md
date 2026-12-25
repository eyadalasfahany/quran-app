# 0152 — Quiz rooms: playing «اختبر معلوماتك» together, live over WebSocket

Date: 2026-12-24 · Status: **accepted** (developer, 24 Dec 2026)
Amends ADR 0140 (its plan §3 said «no timer, no leaderboard»: that still holds for the solo climb), ADR 0027 (a room sends an icon, an optional
name and answers to the server while it lives) and ADR 0065 (two more programs in the API container). Plan: `docs/plans/quiz-rooms.md`.

Amended by ADR 0155: questions from two banks, three or four options, fifteen categories.

## Context

The developer wants people to play the quiz together: one person creates a room, others join with its password, and they play in one of two
modes. The change must ship as an EAS Update, so it cannot add a native package.

## Decision

1. **Rooms of 2 to 10 members, private or public** (developer, 24 Dec 2026). A private room has one 6-digit code made by the server, and the code is the
   password. A public room has no code and is listed for everyone until it starts or fills. The creator chooses when making the room.
2. **No account.** Each member has one of ten icons, unique in the room, and may add a name. Without one, the icon's name is shown («الهلال»).
   A public room shows icon names only, so strangers never see typed text.
3. **Two modes.** «الأسرع»: the first right answer takes the point and ends the question; a wrong answer locks that member out of it.
   «ضد الوقت»: everyone has the same seconds (10 unless changed) and each right answer is a point.
4. **The creator chooses** the mode, member limit, seconds, number of questions, categories, difficulty and teams, presses «ابدأ», and everyone sees
   the same countdown. It can start only when every other member has pressed «أنا جاهز». The creator can remove anyone (developer, 24 Dec 2026).
5. **Teams, rematch and «تحدَّ صديقك» are in the first release** (developer, 24 Dec 2026).
6. **WebSocket, with Laravel Reverb** (developer, 24 Dec 2026), as a program in the API container, on the API's own address. The server sends events
   over the socket; the app sends actions as normal API requests, so validation, limits and the OpenAPI contract stay as they are.
7. **The app's WebSocket client is our own small file** on React Native's built-in `WebSocket`. `pusher-js` is not used: its React Native build
   requires `@react-native-community/netinfo`, a native package, which would need a store build.
8. **The server runs the game.** It picks the questions, keeps the time and decides who was first by the order answers reach it. A question is
   sent without saying which option is right; that is sent when the question closes.
9. **One dedicated process keeps the time** (`quiz:run-rooms`), not the queue. Horizon has two workers shared with pack builds, so a delayed job
   could be minutes late.
10. **A room lives in Redis only.** It stays open for more games and is deleted once one person has been alone in it for more than 10 minutes, when its
    creator closes it, or when everyone leaves. Nothing about it is written to MySQL or logged. A «تحدَّ صديقك» challenge is not a room: it is
    kept for 7 days, then deleted.
11. **Room answers never count** toward medals, the climb or the knowledge level. The player's own right ones are saved in «إجاباتي السابقة» (developer, 24 Dec 2026).
12. **The winner sees a congratulations, a dua and the full ranking** (developer, 24 Dec 2026). Nobody new can join while a game is being played. The dua is a whole ayah from the app's own Quran text, never
    written or shortened by us. It is Ta-Ha 114 (developer, 24 Dec 2026).
13. **A room can be shared as a link** (developer, 24 Dec 2026): `taybah-app.com/room#<key>`. The page shows the room's details and opens the app, which joins at once. The key
    is random and dies with the room; it is not the 6-digit code, which another room may get later.
14. **After the first play test** (developer, 24 Dec 2026): a member who leaves the app is offline at once and the game cannot start without them; the last five seconds and the
    winner's page have sounds of our own; everyone's answers are shown in each reveal and, in full, after the game; the game has a highlighted card on Home and a row in the menu.

## Not chosen

- **Polling every second**, as the fiqh assistant does. Suggested first; the developer chose WebSocket, which is quicker and lighter on the server.
- **Cloudflare Durable Objects.** Fits rooms well, but adds a second backend, and the app calls only our API (non-negotiable 2).
- **Universal links for invites, for now.** They need a store build, so they wait for the next one. Until then the invite opens our web page, which opens the app.

## Consequences

- New server dependency: `laravel/reverb` (1.15.0, 8 Dec 2026). No new app dependency.
- The API container runs five programs instead of three. Memory must be watched after the first deploy.
- A deploy drops every socket. The room is in Redis, so members reconnect and the game goes on from where it was.
- Rooms need a connection. The solo quiz still works offline.
- The privacy page and both stores' privacy answers must be updated before release.
