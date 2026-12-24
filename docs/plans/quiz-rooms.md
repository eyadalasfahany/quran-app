# Quiz rooms («العب مع الآخرين»)

Date: 24 Dec 2026 · Status: **live; all frames approved (developer, 24 Dec 2026)** · ADR: `docs/adr/0152-quiz-rooms.md` (proposed)
Builds on: `docs/plans/quiz.md`

## 1. What the developer decided (24 Dec 2026)

1. A person creates a room with a password, and others join with it.
2. Two modes: first right answer, and a timer of 10 seconds. The creator can change the options, such as members and seconds.
3. WebSocket.
4. Up to 10 members, 10 different icons, and an optional name.
5. The creator presses start and a countdown shows.
6. The later ideas (teams, rematch, beat my score) are built now.
7. The right answer never shows in the app before the question closes.
8. A room stays open after a game so people can play again. It is deleted when only one person has been in it for more than 10 minutes.
9. It ships over the air, with no native package.
10. Everyone who joined presses «أنا جاهز» before the game can start, and the creator can remove anyone.
11. A room is private (joined with the code) or public (joined without one), chosen when creating it.
12. A member without a name has a default one.
13. The winner sees a congratulations, a dua and the full ranking.
14. Nobody can join a room while a game is being played.
15. The creator chooses single players or teams, as an option of the room.
16. Closing the app keeps the member's place in the room.
17. **«كيف نلعب؟»** (developer, 24 Dec 2026): a tutorial that is always there. The app's intro sheet (`TabIntroSheet`: a sheet on phones, a card on wide windows) with three parts: إنشاء غرفة، الدخول، اللعب. It opens by itself the first time someone opens «غرفة جديدة» or «ادخل غرفة», and any time from «؟» on those screens and in the lobby, and from the «العب مع الآخرين» card. Frames `QuizRoomHowTo`, `QuizRoomHowToJoin`, `QuizRoomHowToPlay`.


The exact requests, answers, events and timings are in `docs/plans/quiz-rooms-contract.md`, which is newer than this plan where the two differ.

## 2. The game

### Room options

| Option | Values | Default |
|---|---|---|
| Who can join | خاصة, عامة | خاصة |
| Mode | الأسرع, ضد الوقت | ضد الوقت |
| Members | 2–10 | 10 |
| Seconds per question | 10, 15, 20, 30 | 10 |
| Questions | 5, 10, 20 | 10 |
| Categories | All, or any of the ten | All |
| Difficulty | Mixed (easy to hard), easy, medium, hard | Mixed |
| Who plays against whom | فردي (each player alone), فريقان (two teams) | فردي |

The creator can change them in the lobby until the start. Everyone sees the change at once.

### Single players or teams

- «فردي»: everyone plays alone. «فريقان»: two teams, green and gold. It works with both modes and in private and public rooms.
- A new member goes to the smaller team and can change it until pressing ready. A team holds half of the room's limit, rounded up.
- With teams the game starts only if each team has at least one player who is ready; the button says «في كل فريق لاعب على الأقل» until then.
- The creator can change the choice in the lobby. As with every option, that clears everyone's ready.

### Private and public

| | خاصة | عامة |
|---|---|---|
| Joining | The 6-digit code | From the list in «ادخل غرفة», no code |
| Names | Typed name, or the icon's name | **The icon's name only** |
| Room's name | «غرفة عمر» | «غرفة الهلال» |
| Invite | Link that joins without typing the code | Link to the room |

- The choice cannot change after the room is created: people joined a private room expecting only those with the code.
- The list shows rooms that can be joined now: not full, not started. It refreshes every 5 seconds while it is open, newest first, 30 at most.
- Icon names only, because strangers see each other. Nothing typed is shown to a stranger, so nothing needs moderation. The server ignores a name sent to a
  public room.
- A public room where others are waiting and the creator does nothing for 5 minutes in the lobby is closed, so the list has no dead rooms. A creator waiting
  alone has the usual 10 minutes.
- With few players online the list will often be empty. The empty state offers to create a public room.

### The invite link (frames approved by the developer, 24 Dec 2026)

The creator presses «شارك الرابط» in the lobby and the phone's share sheet opens with `https://taybah-app.com/room#<key>` (developer, 24 Dec 2026). Any member can share it.

- **The page** (`QuizRoomInviteWeb`) shows the room's name, how many joined, single or teams, mode, questions and seconds. «افتح طيبة وادخل» opens
  `taybah://quiz/rooms/join?key=<key>`. The page also tries this by itself when it loads; some browsers allow it only after a tap, so the button is always there.
- **The app joins at once,** with the icon and name the phone remembers, or a free icon and its name. No code and no form (`QuizRoomLobbyInvited`). «اسمك وأيقونتك»
  changes them until the member presses ready. If the remembered icon is taken, a free one is given.
- **The key is not the 6-digit code.** It is a random 128-bit value made with the room and deleted with it. A code can be given to a new room later, so an old link
  holding a code could open a stranger's room. A key also cannot be guessed.
- **After `#`,** so the browser never sends the key to the website's host, and it is in no access log. The page sends it to our API in a `POST` body.
- **The link does not work** when the room is deleted (`QuizRoomInviteWebEnded`), full, or in a game: page and app both say which. A removed phone stays refused.
- **Already in another room:** the app asks to leave it first. The same room: it just opens it.
- **App just installed:** the first-run steps come first, then the room opens. After installing from the store the person opens the link again, because the store does not
  pass it on.
- **App without the update yet:** the page's button opens the app, but it does not know rooms. The page says to close and open the app once and try again.
- **Link preview** in WhatsApp is the same for every room («دعوة إلى اللعب في طيبة»): the preview robot does not see what is after `#`.
- **Public rooms** show icon names only on the page too.

**What ships when.** The page and `taybah://` need no store build: every store build already has the scheme. Opening the app directly, without the page in between
(Universal Links and Android App Links), needs a native entitlement, so it goes into the next store build that is made for any reason: `associatedDomains` and an
`autoVerify` intent filter for `taybah-app.com/room`, and the two files under `website/.well-known/`. The links people already shared keep the same address.

### Ready and start

- Every member except the creator presses «أنا جاهز», and can take it back. Everyone sees who is ready.
- «ابدأ» works only with 2 members or more, all ready. Until then the button names who is missing («بانتظار خالد»). The server checks this too.
- The creator's own «ابدأ» counts as their ready.
- Changing an option clears everyone's ready, so nobody starts a game they did not agree to. A rematch asks for ready again.
- **A member who leaves the app or loses the connection is offline, and the game cannot start without them** (developer, 24 Dec 2026). They show as «غير متصل» at once when the app
  goes to the background, the button names them («بانتظار سارة»), and their «أنا جاهز» stands again when they are back. There is no countdown: the creator waits or removes them.

### Removing a member

- In the lobby and on the results screen, the creator taps a member, then confirms («إخراج خالد من الغرفة؟»).
- The member sees «لم تعد في هذه الغرفة» and cannot return to that room from the same phone. Their icon is free again.
- During the game nobody waits for a missing member, because each question has a time limit.

### A question, step by step

1. The server sends the question with a start time slightly ahead, so every phone shows it at the same moment.
2. A tap is the answer. There is no confirm button as in the solo quiz, because it would cost seconds.
3. The question closes when the time is up or everyone has answered. In «الأسرع» it also closes at the first right answer.
4. The right answer, who got it and the credit to Dorar show for 4 seconds. Then the next question comes by itself.

### Scores

| | الأسرع | ضد الوقت |
|---|---|---|
| Point | The first right answer | Every right answer |
| Wrong answer | Locked out of that question | No point |
| Nobody right | No point | No point |
| Equal points | The lower total answer time ranks first | Same |
| Teams | Sum of the members' points | Share of right answers, so teams of different sizes are fair |

No prizes, and no global leaderboard. The result screen thanks everyone and never marks anyone as last.

### The winner's screen (`QuizRoomWinner`)

- Only the winner sees it, in place of the results screen: their icon in the badge celebration, «مبارك!», their name and score, a dua, then the ranking of every
  player from 1st to last. The buttons are those of the results screen: «جولة أخرى» and «أغلق الغرفة» for the creator, «غادر» for the others. With teams, every
  member of the winning team sees it. Everyone else gets the results screen, with the same ranking.
- **The 1st player has a gold trophy** (developer, 24 Dec 2026): in the celebration, at the top of the results and in place of the number 1 in the ranking. It is our own
  drawing (`design-assets/quiz/trophy.svg`), not the FIFA trophy, whose design is protected.
- An equal score is ordered by the total answer time.
- Nobody sees it when nobody got a point.
- **The dua is Ta-Ha 114** («…وَقُل رَّبِّ زِدْنِى عِلْمًا»), the whole ayah, because it asks for more knowledge. The app reads it from its own Tanzil text and draws it
  with the Quran text component, so it is never typed, cut or changed. The developer chose it (24 Dec 2026); it is
  not among the reviewed rows of `duas_quran_map.php`, and that map does not change.
- Reduce Motion: no rays, sparkles or confetti movement, as with the badges. It reuses `CelebrationBurst` and the Quran dua text component.

### Members

- **Ten icons:** الهلال، النجمة، الشمس، الفانوس، النخلة، المئذنة، القلم، البوصلة، الجبل، الموجة. No faces or people. An icon belongs to one member in the room.
- **Default name:** a member who leaves the name empty is shown by their icon's name everywhere («الهلال»، «النخلة»; in English «Crescent», «Palm»): the lobby,
  the buttons («بانتظار النخلة»), the answers and the results. Icons are unique in a room, so two default names are never the same. Only spaces counts as empty.
- **Name:** optional, 20 characters at most. The phone remembers the icon and name for next time. Only people in the room see it.
- **Closing the app or losing the connection keeps the place:** icon, name, team and points stay. The phone stores the room's id and the member's token, so opening the quiz
  shows «مكانك محفوظ» with «ارجع إلى الغرفة» (`QuizHomeRoomsReturn`), also in the middle of a game. Questions missed count as unanswered. The place still counts
  toward the room's limit, and the others see the member as away.
- **The place is lost** only by «غادر», by the creator removing the member, or when the room is deleted. The phone then forgets the room.
- A phone is in one room at a time: creating or joining another asks to leave the first.
- **The creator leaves:** after 20 seconds without a connection, the longest-present member becomes the creator. If the first creator comes back, they are the creator again.
- **While a game is being played nobody new can join**, from the countdown to the last question, even with the right code (`QuizRoomPlaying`). The server refuses
  it, not only the app. They can join once the game ends, if there is a place. A member who only lost the connection still comes back to the game.

### Rematch and end

«جولة أخرى» returns everyone to the lobby with the same code and new questions, as many times as they like. The room stays open between games and is deleted:

- when only one person has been connected for more than 10 minutes (someone coming back or joining stops the count; a kept place alone does not),
- when the creator closes it, or
- when everyone has left. If everyone only lost the connection, it waits the same 10 minutes.

There is no time limit while two or more people are connected. Each phone keeps showing its results until the member closes them.

### «تحدَّ صديقك» (beat my score)

One person plays 10 timed questions alone and shares a code. Each friend gets the same questions, whenever they like, once per phone, and sees the
ranking after finishing. Up to 10 people. It is deleted after 7 days, because friends play on different days.

## 3. Server

| Part | Design |
|---|---|
| Domain | `apps/api/app/Domains/QuizRooms`, on the `laravel-standards` pattern |
| Sockets | `laravel/reverb` on `127.0.0.1:8081`, a supervisord program. FrankenPHP's Caddy passes `/app/*` to it, so there is one address and no new Railway service. Reverb's `/apps/*` (publishing) is never exposed |
| Clock | `php artisan quiz:run-rooms`, a supervisord program. It reads a Redis sorted set of deadlines about 10 times a second and moves rooms on |
| State | Redis, one key set per room, with an expiry on every key as a second guard. Answers go through one atomic Lua script, so two «first» answers cannot both win |
| Questions | Read from MySQL, sent letter for letter |
| Channel | One presence channel per room, carrying only the member's number in the room, never a name. Each member has a secret token, given on joining; the server keeps only its hash |
| Presence | The room's channel is a presence channel, so Reverb knows who is connected. The clock process asks Reverb inside the container (`/apps/{id}/channels/{channel}/users`) once per room every 10 seconds. No heartbeat request from phones: 900 people would have meant 90 requests a second on the API. A phone that vanishes without closing is noticed within about 2 minutes, when Reverb prunes it |
| Removed phones | On joining, the app sends a random id made for rooms only. A removed id is refused by that room, and is deleted with it |
| Connections | Reverb's default event loop is limited to about 1,024 open files, so 900 people at once (then «try later»). The `uv` PHP extension lifts it; decided from the R3 load test |

**Endpoints** (`/api/v1`, in the OpenAPI contract):

| Request | Use |
|---|---|
| `POST quiz/rooms` | Create |
| `GET quiz/rooms` | Public rooms that can be joined now |
| `POST quiz/rooms/join` | Join with the code, or a public room by its id |
| `GET quiz/rooms/{id}` | The whole room, after a reconnect |
| `PATCH quiz/rooms/{id}` | Options (creator) |
| `POST quiz/room-invites/preview` | What the web page shows, by key. CORS for the website's two origins only, limited by address |
| `POST quiz/room-invites/join` | Join by key: no code, icon and name optional |
| `POST quiz/rooms/{id}/start`, `/rematch` | Creator |
| `POST quiz/rooms/{id}/answers`, `/leave` | Member |
| `PATCH quiz/rooms/{id}/me` | Icon, name, team, ready |
| `DELETE quiz/rooms/{id}/members/{member}` | Remove a member (creator) |
| `DELETE quiz/rooms/{id}` | Close (creator) |
| `POST quiz/rooms/{id}/socket-auth` | Sign the channel subscription |
| `POST quiz/challenges`, `GET quiz/challenges/{code}`, `POST quiz/challenges/{code}/attempts` | «تحدَّ صديقك» |

**Events:** `room.updated`, `game.starting`, `question.opened`, `member.answered` (never says right or wrong), `question.closed`, `game.finished`, `room.closed`.
Each carries a rising number. If the app sees a gap, it asks for the whole room again.

**Limits:** by member token, not by address, because a family shares one Wi-Fi. By address: room creation, and wrong codes (so codes cannot be guessed).
A cap on open rooms protects the server; the number is set after the load test in R3.

## 4. App

- `features/quiz-rooms/` with routes under `app/quiz/rooms/`. Opened from the quiz home, from a highlighted card on Home
  (`HomeV2`, after today's progress) and from the menu, whose row opens the hub (`QuizRoomsHub`: the card, or the way back to a kept room, and the public rooms) (developer, 24 Dec 2026).
  Leaving a room goes back to where it was opened.
- `core/realtime/`: the WebSocket client (connect, subscribe, ping, reconnect with a growing pause). It speaks the Pusher protocol that Reverb uses.
- The room is one pure reducer over server events, so every state is testable without a socket.
- The phone measures its clock's difference from the server's, so a wrong phone clock does not change the timer.
- **Reused:** `QuizOption`, `QuizQuestionCard`, `QuizCredit`, `ReportQuestionRow`, `V2Card`, `V2ListGroup`, `V2ListRow`, `V2Ring`, `SegmentedControl`, `Chip`, `ToggleRow`, `Button`,
  `ConfirmDialog`, `KeyboardAvoider`, `EmptyState`, `ContentColumn`.
- **New:** member icon, member grid, code display, code field, stepper, countdown, results list. Each in its own file with tests.
- **Accessibility:** VoiceOver speaks the seconds at 5 and at the end, not each one. Reduce Motion replaces the countdown animation with plain numbers. Teams have a
  name and a mark, never colour alone.
- **Previous answers** (developer, 24 Dec 2026): the player's own right answers in a room or a challenge are written to `quiz_answers`, so they are in «إجاباتي السابقة» and in its
  counts. Wrong ones are not. They earn no medals and no level: `quizTotals` leaves them out of what the medals count, by their ids (`room:…`, `challenge:…`).
- **Everyone's answers** (developer, 24 Dec 2026): in the reveal every member stands on the option they chose, and «لم يُجب» names the rest. After the last question the results have
  «إجابات الجميع» (`QuizRoomAnswers`): every question, the right answer and what each player chose. It is asked for once, when the game finishes, and goes at the next round.
- **Sounds** (developer, 24 Dec 2026): a tone at 5, 4, 3 and 2 seconds left and a higher one at 1, on the server's clock; and a chime on the winner's page. Our own tones
  (`apps/mobile/assets/quiz/`). They follow the phone's silent switch, mix with other apps, and are silent while our recitation or Azkar plays.

### Look

The redesigned v2 look (developer, 24 Dec 2026; ADR 0149). The arch scene (`IndexHero`) holds the code in the lobby, the number in the countdown, the
winner in the results, the challenge code and the closed state. The create, join, question and answer screens have the short hills band (`SceneBand`).
`QuizHomeRooms` gives the quiz home the same band; the level, climb and medals cards keep their approved content. The solo question screens are not
redrawn here.

### Speed of the socket client

- The file is small, but the socket is React Native's own native `WebSocket`, the same one `pusher-js` would use. Being small does not make it slower.
- Traffic is light: about 12 short messages per question for a full room of 10.
- What people feel is the network and the server, not the client. Start times are announced ahead, so a slow phone still opens the question on time.
- The hard part is the connection, not speed: a phone that sleeps, changes from Wi-Fi to mobile data, or loses a message. Each has its own test.
- **Targets, measured in R1 on real phones:** an event reaches every phone within 300 ms on Wi-Fi and 500 ms on mobile data (95 of 100), and a dropped phone is
  back in the room within 3 seconds of having a connection. If R1 misses them, stop and choose again before any feature code.

### Best practices this follows (checked 24 Dec 2026)

Sources: [Laravel 13 Reverb](https://github.com/laravel/docs/blob/13.x/reverb.md), [OWASP WebSocket Security](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet),
[Pusher protocol](https://pusher.com/docs/pusher_protocol), [Railway limits](https://docs.railway.com/networking/public-networking/specs-and-limits),
[reconnecting](https://websocket.org/guides/reconnection/). «Ours» marks a choice with no source behind the number.

**The connection (R1)**

- At most 900 sockets, under the 1,024 open files of the default event loop: over it the server refuses, it does not fail. 100 messages a minute for each socket
  (OWASP's starting point), 4 KB a message, 5 channels. `minfds` and the `uv` extension wait for the R3 load test.
- Only `wss`. Nothing secret in the URL: the app key in it is public. A room channel needs a signature from the API, which checks the member's token.
- Publishing gives up after 2 seconds, so a stuck socket server cannot hold the API.
- Retries use full jitter (a random wait inside 0.5, 1, 2, 4, 8 s). A deploy closes every socket at once, and people report the same from Railway's edge, so phones must not
  all come back in one instant.
- A ping after 15 quiet seconds and 5 more for the answer (ours): a dead link is found within 20 seconds.
- Reverb needs `reverb:restart` after a code change; here each deploy starts a new container, so it is not needed.

**Rooms (R2)**

- **Removing a member cuts the socket too.** Someone already subscribed keeps receiving a channel after losing the right to it. So the channel's name carries a number that
  rises on every removal: the others are told the new name over the API and sign for it, and the removed phone cannot.
- Every request checks the member's token and what that member may do. Tokens are random (256 bits), stored as a hash, compared in constant time, never logged, and die with the room.
- A 6-digit code can be guessed by trying: 10 wrong codes in 10 minutes for each address, and a slower limit over all addresses together (ours). The answer to a wrong code
  is the same as for a closed room.
- Socket events, connections and refusals are logged without names, tokens, codes or answers.

**The game (R3)**

- The server's clock decides. An answer counts by when the server receives it, with 500 ms of grace after the deadline for the network (ours). In «الأسرع» this favours a faster
  connection a little; the phone's own time is never trusted, because it can be faked.
- Answers are idempotent: a repeated request returns the first result and never changes it.
- If the clock process or the container restarts in the middle of a question, that question starts again with its full time, and nobody loses points.
- An event stays under 10 KB. A question event never holds the right answer, and neither does the whole-room request.
- Pulse records Reverb's connections and messages (`ReverbConnections`, `ReverbMessages`, with `pulse:check` running), so the limits are watched.

**The app (R5)**

- Each event has a rising number. On a gap, and after every reconnect, the app asks for the whole room and replaces what it has.
- **It does not wait for a ping during a game.** It knows when the question closes: with no event 2 seconds after that, it asks for the room at once (ours).
- The clock difference comes from the fastest of several requests, as NTP does, and is measured again after a reconnect.
- On coming back to the foreground or the network it reconnects at once.

### Performance in the app (checked 24 Dec 2026)

Sources: [React Native performance](https://reactnative.dev/docs/performance), [Reanimated performance](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance),
[Expo's animation benchmark](https://expo.dev/blog/the-real-cost-of-react-native-animations-benchmarking-every-approach), [KeepAwake](https://docs.expo.dev/versions/latest/sdk/keep-awake/).
«Ours» marks a choice with no source behind the number.

**The timer**

- **Place and size** (developer, 24 Dec 2026): centred under the question card, between the question and its options, never in the top bar. 104 pt on a phone, 132 on an iPad, 84 under the question in landscape, and 72 when the question is longer than 90 characters or the text size is large, so the options stay on the screen. It keeps its place after answering.
- **Always visible** (developer, 24 Dec 2026): while a question is on screen, its countdown is too, on every device. When any part of the big ring is out of sight (a long question, a small phone, large text, landscape, or scrolling to the options), the same timer shows at 56 pt pinned in the top bar until the ring is back. Exactly one shows at any time. It re-reads the server's clock when the app returns from the background.

- The ring is drawn with Skia from one shared value and one `withTiming` to the server's deadline. React does not render per frame, and no layout runs per frame. Skia is
  already in the app and holds 60 fps for the mushaf (ADR 0090). `V2Ring` stays for rings that do not move.
- The number is a small component of its own that changes once a second. Nothing else on the screen renders with it.
- With Reduce Motion the ring moves once a second.

**Updates from the room**

- The room lives in one zustand store outside React. Each part reads only its own slice: a member's «أجاب» mark renders that member, not the question or the options.
- Events that arrive together are applied in one update. An event that changes nothing causes no render.
- Lists have 10 rows at most, so plain views are enough.

**Tapping an answer**

- The choice shows at once, before the network, with a haptic. The answer is sent in the background and repeated safely if the network drops.
- The next question arrives before its start time, so its text is laid out before the clock starts.

**Drawing**

- The scenery (`SceneBand`, `IndexHero`) stays mounted between questions; only the card inside changes. It is an SVG that has to be parsed, so it is not drawn again for each question.
- The celebration reuses the badge's pieces: about 30 moving views, only transform and opacity, played once, then stopped. Reanimated advises 100 at most on low-end Android.

**Battery, data and start-up**

- No polling in a room. The public list asks every 5 seconds only while it is on screen and the app is in front.
- The socket is open only inside a room. Leaving the room closes it. Outside a room there is no timer, listener or connection.
- The screen stays on from the lobby to the results, because a locked phone drops the socket. `expo-keep-awake` already comes with `expo` and is linked into the app, so this
  should need no store build; R1 confirms it with the fingerprint.
- Nothing of the rooms runs at app start.

**Limits to meet, on a release build** (a debug build is much slower and proves nothing), on an older Android phone and an iPhone (ours, except 60 fps, which is spec §1):

| What | Limit |
|---|---|
| Question screen while members answer and the ring moves | 60 fps, no frame over 33 ms |
| Tap to visible choice | 100 ms |
| Renders of the question card in one question | 3 (open, chosen, closed) |
| Memory after 10 games in a row | Back within 10 MB of the start |
| App cold start | Unchanged |

Render counts and the once-a-second number have unit tests. The rest is measured in R6 on the phones, before release.

## 5. Privacy and stores

- Sent while a room lives: icon, optional name, answers. Not logged, not linked to a device id.
- Before release: `website/privacy.html` (Arabic and English) and «Privacy answers» in `docs/runbooks/store-listing.md`.
- Names are typed by people in private rooms only, so the stores may treat them as user content. There, the creator can remove a member, and a report goes through the
  existing suggestions form. The developer checks the age-rating answers.

## 6. Risks to settle first

| Risk | Checked in |
|---|---|
| Railway and Caddy carry the socket on the API's address | R1, before any feature code |
| Memory of two more PHP programs in the container | R1 |
| The update reaches the current store builds (fingerprint unchanged) | R1 and before release |
| 10 seconds may be short for long questions | R3: measure question lengths; report, and the developer decides |
| Dorar's permission is still missing (ADR 0140 §2) | Rooms are withdrawn with the quiz if Dorar objects |

## 7. Steps

- [x] (24 Dec 2026) **R0. Approval** of the frames and §8.
- [x] (24 Dec 2026) **R0b.** Spec §2, §9, §12 and §13 updated.
- [ ] **R1. Proof of the socket:** Reverb, Caddy route, supervisord, the app's client. One test message from the server to a phone, on the live address.
- [x] (24 Dec 2026) **R1b. Limit sockets per address** before rooms open to everyone: the app key is public, so one computer could hold all 900 places. High enough for a school or mosque on one network; the number is set with the R3 load test.
- [x] (24 Dec 2026) **R2. Rooms:** create, join, options, icons, names, leave, remove, new creator, deletion. Pest tests.
- [x] (24 Dec 2026) **R3. The game:** clock process, both modes, teams, scores, rematch. Tests for two answers at the same instant, late answers, a restart in the middle. Load test: memory and CPU of Reverb and the clock beside normal API traffic; it sets the cap on open rooms.
- [x] (24 Dec 2026) **R4. Challenge** endpoints and tests.
- [x] (24 Dec 2026) **R5. App data:** API, reducer, reconnect, clock difference. Tests with recorded events.
- [ ] **R6. Screens,** compared with the frames on the iPhone 17 simulator, iPad and landscape. Performance limits of §4 measured on a release build.
- [ ] **R7. Invite page** (live on taybah-app.com, checked with a real room 24 Dec 2026; **waiting for the developer's test on real phones**) `website/room.html` (Arabic and English, `noindex`), its preview endpoint's CORS, privacy page, store answers. Tested from WhatsApp, Safari and Chrome on real phones: app installed, not installed, and not yet updated.
- **Known, accepted for now:** an invite link opened on a phone that has just installed the app goes straight into the room; the welcome screens come at the next launch.
- [ ] **R7b. Direct links** (Universal Links, App Links) in the next store build, whenever one is made.
- [ ] **R8. Review, play test with several real phones, API deploy, then `eas update`.** 24 Dec 2026: reviewed; API deployed (`43a703e2`); full games played on production by simulated phones and by the app's own screens in a browser; update published to iOS `1bd9e413…` and Android `c962a9d7…`. Left: the developer's play test on real phones.
- [ ] **R9. First updates after the developer's play test (24 Dec 2026).** A player who leaves the app is offline at once and the game waits; tones on the last five seconds; a chime for the winner; everyone's answers; own right answers saved; the game on Home and in the menu. Built and tested: all API and app tests, and full local games with the app's own screens on the real server. API deployed (`e6241283`), a full game with every update passed on production, and the update is published to iOS and Android. The developer approved the new frames, and the website with the invite page is live and works with a real room. Left: the developer's check on a phone.

## 8. Approved defaults (developer, 24 Dec 2026)

1. One 6-digit code is both the room's number and its password.
2. The room stays open and is deleted after one person has been alone in it for more than 10 minutes.
3. A «تحدَّ صديقك» challenge is kept for 7 days.
4. Room answers give no medals. The right ones are saved in «إجاباتي السابقة».
5. Public rooms show icon names only.
6. The winner's dua is Ta-Ha 114, shown as the whole ayah.
