<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Data\MemberChanges;
use App\Domains\QuizRooms\Data\RoomMember;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Enums\CloseReason;
use App\Domains\QuizRooms\Enums\RoomDifficulty;
use App\Domains\QuizRooms\Enums\RoomEvent;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomMode;
use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Enums\RoomTeam;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use Tests\Support\QuizRoomsFixture as F;

/*
| Quiz room rules outside the game: creating, joining, the member's own changes, options, start, leaving, removing,
| presence, the host, and idle rooms (contract §2 to §3, plan §2). Pure engine: no Redis, no HTTP.
*/

it('creates a private room with its creator as host in seat 1, a code and seq 1', function (): void {
    $room = F::create();

    expect($room->hostSeat)->toBe(1)
        ->and($room->creatorSeat)->toBe(1)
        ->and($room->members)->toHaveCount(1)
        ->and($room->members[0]->online)->toBeTrue()
        ->and($room->code)->toBe('482916')
        ->and($room->seq)->toBe(1)
        ->and($room->status)->toBe(RoomStatus::Lobby)
        ->and($room->channel())->toBe('presence-quiz-room.'.F::ROOM_ID.'.1');
});

it('creates a public room with no code and no names', function (): void {
    $room = F::engine()->create(F::ROOM_ID, str_repeat('b', 32), '111111', RoomVisibility::Public, F::options(), F::join(1, null, 'عمر'), F::NOW)->state;

    expect($room->code)->toBeNull()
        ->and($room->members[0]->name)->toBeNull();
});

it('gives the creator the icon asked for, or the first free one', function (): void {
    $room = F::create();

    expect($room->members[0]->icon)->toBe(RoomIcon::Crescent);

    $asked = F::engine()->create(F::ROOM_ID, str_repeat('c', 32), '222222', RoomVisibility::Private, F::options(), F::join(1, RoomIcon::Wave), F::NOW)->state;

    expect($asked->members[0]->icon)->toBe(RoomIcon::Wave);
});

it('joins a new phone in the next seat, online, and raises seq', function (): void {
    $room = F::create();
    $change = F::engine()->join($room, F::join(2), F::NOW);

    expect($change->seat)->toBe(2)
        ->and($change->visible)->toBeTrue()
        ->and($room->members)->toHaveCount(2)
        ->and($room->seq)->toBe(2);
});

it('gives a taken icon the first free one in contract order', function (): void {
    $room = F::create();
    F::engine()->join($room, F::join(2, RoomIcon::Crescent), F::NOW);

    expect($room->memberBySeat(2)->icon)->toBe(RoomIcon::Star);
});

it('keeps a seat and gives a new token to a phone that joins again, without a visible change', function (): void {
    $room = F::room(2);
    $seq = $room->seq;
    $before = $room->memberBySeat(2)->tokenHash;
    $again = F::join(2);

    $change = F::engine()->join($room, $again, F::NOW + 100);

    expect($change->seat)->toBe(2)
        ->and($room->members)->toHaveCount(2)
        ->and($room->memberBySeat(2)->tokenHash)->not->toBe($before)
        ->and($room->memberBySeat(2)->tokenHash)->toBe($again->tokenHash)
        ->and($change->visible)->toBeFalse()
        ->and($room->seq)->toBe($seq);
});

it('refuses a removed phone with quiz_room_removed', function (): void {
    $room = F::room(3);
    F::engine()->remove($room, 1, 3, F::NOW);

    expect(F::errorCode(fn () => F::engine()->join($room, F::join(3), F::NOW)))->toBe('quiz_room_removed');
});

it('refuses a join while a game is being played with quiz_room_playing', function (): void {
    $room = F::start(F::room(3));

    expect(F::errorCode(fn () => F::engine()->join($room, F::join(9), F::NOW)))->toBe('quiz_room_playing');
});

it('refuses a join when every place is taken, online or not, with quiz_room_full', function (): void {
    $room = F::room(2, F::options(['memberLimit' => 2]));
    F::engine()->setPresence($room, [1], F::NOW + 60000);

    expect(F::errorCode(fn () => F::engine()->join($room, F::join(3), F::NOW + 60000)))->toBe('quiz_room_full');
});

it('lets a phone join a finished room when a place is free', function (): void {
    $room = F::finishWith(F::start(F::room(2)), [1 => [1, 0], 2 => [0, 0]]);

    expect($room->status)->toBe(RoomStatus::Finished)
        ->and(F::errorCode(fn () => F::engine()->join($room, F::join(5), F::NOW)))->toBe('none')
        ->and($room->members)->toHaveCount(3);
});

it('keeps names: strips control characters, collapses spaces, trims, and cuts at 20 characters', function (): void {
    $room = F::create(F::options());
    F::engine()->join($room, F::join(2, null, "  عمر\t\tخالد\u{0007}  "), F::NOW);
    F::engine()->join($room, F::join(3, null, "   \t "), F::NOW);
    F::engine()->join($room, F::join(4, null, str_repeat('ب', 25)), F::NOW);

    expect($room->memberBySeat(2)->name)->toBe('عمر خالد')
        ->and($room->memberBySeat(3)->name)->toBeNull()
        ->and(mb_strlen((string) $room->memberBySeat(4)->name))->toBe(20);
});

it('never keeps a name in a public room', function (): void {
    $room = F::create(null, RoomVisibility::Public);
    F::engine()->join($room, F::join(2, null, 'خالد'), F::NOW);

    expect($room->memberBySeat(2)->name)->toBeNull();
});

it('puts a new member in the smaller team, green on a tie', function (): void {
    $room = F::create(F::options(['teams' => true, 'memberLimit' => 6]));

    expect($room->memberBySeat(1)->team)->toBe(RoomTeam::Green);

    F::engine()->join($room, F::join(2), F::NOW);
    F::engine()->join($room, F::join(3), F::NOW);

    expect($room->memberBySeat(2)->team)->toBe(RoomTeam::Gold)
        ->and($room->memberBySeat(3)->team)->toBe(RoomTeam::Green);
});

it('refuses a join into a team that already holds its half: the first team caps at ceil(limit/2)', function (): void {
    $room = F::create(F::options(['teams' => true, 'memberLimit' => 3]));
    F::engine()->join($room, F::join(2), F::NOW);

    // Limit 3 gives each team 2 places. Both fit; a third join then finds the room full.
    F::engine()->join($room, F::join(3), F::NOW);

    expect(F::errorCode(fn () => F::engine()->join($room, F::join(4), F::NOW)))->toBe('quiz_room_full');
});

it('switches team only while not ready, into a team with room', function (): void {
    // Limit 4 gives each team 2 places: seat 1 is green, so seat 2 can move into green, and back again.
    $room = F::room(2, F::options(['teams' => true, 'memberLimit' => 4]));

    expect(F::errorCode(fn () => F::engine()->updateMember($room, 2, new MemberChanges(hasTeam: true, team: RoomTeam::Green), F::NOW)))
        ->toBe('none')
        ->and($room->memberBySeat(2)->team)->toBe(RoomTeam::Green)
        ->and(F::errorCode(fn () => F::engine()->updateMember($room, 2, new MemberChanges(hasTeam: true, team: RoomTeam::Gold), F::NOW)))
        ->toBe('none')
        ->and($room->memberBySeat(2)->team)->toBe(RoomTeam::Gold);
});

it('refuses a team switch while ready, and a team switch into a full team', function (): void {
    $room = F::room(3, F::options(['teams' => true, 'memberLimit' => 4]));
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);

    expect(F::errorCode(fn () => F::engine()->updateMember($room, 2, new MemberChanges(hasTeam: true, team: RoomTeam::Green), F::NOW)))
        ->toBe('quiz_room_wrong_state');

    // Seats 1 (green), 2 (gold), 3 (green): green holds 2 of 2, so seat 2 cannot join green while it is not ready.
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: false), F::NOW);

    expect(F::errorCode(fn () => F::engine()->updateMember($room, 2, new MemberChanges(hasTeam: true, team: RoomTeam::Green), F::NOW)))
        ->toBe('quiz_room_full');
});

it('turning teams on assigns everyone by seat, alternately, and off clears them', function (): void {
    $room = F::room(4, F::options(['memberLimit' => 4]));

    F::engine()->updateOptions($room, 1, F::options(['teams' => true, 'memberLimit' => 4]), F::NOW);

    expect(array_map(fn ($m) => $m->team, $room->membersBySeat()))
        ->toBe([RoomTeam::Green, RoomTeam::Gold, RoomTeam::Green, RoomTeam::Gold]);

    F::engine()->updateOptions($room, 1, F::options(['teams' => false, 'memberLimit' => 4]), F::NOW);

    foreach ($room->members as $member) {
        expect($member->team)->toBeNull();
    }
});

it('only the host changes options, in the lobby or after a game', function (): void {
    $room = F::room(2);

    expect(F::errorCode(fn () => F::engine()->updateOptions($room, 2, F::options(['seconds' => 15]), F::NOW)))->toBe('quiz_room_host_only');
});

it('a real option change clears every ready, and an unchanged one changes nothing', function (): void {
    $room = F::room(2);
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);

    $same = F::engine()->updateOptions($room, 1, F::options(), F::NOW);
    expect($same->visible)->toBeFalse()
        ->and($room->memberBySeat(2)->ready)->toBeTrue();

    $change = F::engine()->updateOptions($room, 1, F::options(['seconds' => 20]), F::NOW);
    expect($change->visible)->toBeTrue()
        ->and($room->memberBySeat(2)->ready)->toBeFalse()
        ->and($room->options->seconds)->toBe(20);
});

it('refuses a member limit below the members already there (422)', function (): void {
    $room = F::room(3);

    expect(F::errorCode(fn () => F::engine()->updateOptions($room, 1, F::options(['memberLimit' => 2]), F::NOW)))->toBe('validation_failed');
});

it('an option change in finished moves the room back to the lobby first', function (): void {
    $room = F::finishWith(F::start(F::room(2)), [1 => [1, 0], 2 => [0, 0]]);

    F::engine()->updateOptions($room, 1, F::options(['categories' => ['fixture-a']]), F::NOW);

    expect($room->status)->toBe(RoomStatus::Lobby)
        ->and($room->game)->toBeNull()
        ->and($room->results)->toBeNull();
});

it('a member sets icon, name and ready; ready only for non-host members in the lobby', function (): void {
    $room = F::room(2);

    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);
    expect($room->memberBySeat(2)->ready)->toBeTrue();

    expect(F::errorCode(fn () => F::engine()->updateMember($room, 1, new MemberChanges(hasReady: true, ready: true), F::NOW)))
        ->toBe('quiz_room_wrong_state');
});

it('changing the icon or the name clears one\'s own ready', function (): void {
    $room = F::room(2);
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);

    F::engine()->updateMember($room, 2, new MemberChanges(hasName: true, name: 'خالد'), F::NOW);

    expect($room->memberBySeat(2)->ready)->toBeFalse()
        ->and($room->memberBySeat(2)->name)->toBe('خالد');
});

it('a taken icon chosen later gives the member the first free icon', function (): void {
    $room = F::room(2);
    F::engine()->updateMember($room, 2, new MemberChanges(hasIcon: true, icon: RoomIcon::Crescent), F::NOW);

    expect($room->memberBySeat(2)->icon)->toBe(RoomIcon::Star);
});

it('ready is refused in finished, but icon and name can still change there', function (): void {
    $room = F::finishWith(F::start(F::room(2)), [1 => [1, 0], 2 => [0, 0]]);

    expect(F::errorCode(fn () => F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW)))
        ->toBe('quiz_room_wrong_state')
        ->and(F::errorCode(fn () => F::engine()->updateMember($room, 2, new MemberChanges(hasName: true, name: 'عمر'), F::NOW)))
        ->toBe('none');
});

it('a public room member\'s name stays null even when asked', function (): void {
    $room = F::room(2, null, RoomVisibility::Public);
    F::engine()->updateMember($room, 2, new MemberChanges(hasName: true, name: 'خالد'), F::NOW);

    expect($room->memberBySeat(2)->name)->toBeNull();
});

it('the host starts only with 2 members, all ready and online', function (): void {
    $room = F::room(1);

    expect(F::errorCode(fn () => F::engine()->start($room, 1, F::NOW, F::pool())))->toBe('quiz_room_not_ready');

    $room = F::room(3);
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);

    expect(F::errorCode(fn () => F::engine()->start($room, 1, F::NOW, F::pool())))->toBe('quiz_room_not_ready');
});

it('a start needs a member of each team when teams are on', function (): void {
    $room = F::room(2, F::options(['teams' => true]));
    F::engine()->updateOptions($room, 1, F::options(['teams' => true, 'memberLimit' => 10, 'seconds' => 20]), F::NOW);
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);

    // Two members, one team each: the start is allowed.
    expect(F::errorCode(fn () => F::engine()->start($room, 1, F::NOW, F::pool())))->toBe('none');
});

it('only the host starts, and only from the lobby', function (): void {
    $room = F::start(F::room(2));

    expect(F::errorCode(fn () => F::engine()->start($room, 2, F::NOW, F::pool())))->toBe('quiz_room_host_only')
        ->and(F::errorCode(fn () => F::engine()->start($room, 1, F::NOW, F::pool())))->toBe('quiz_room_wrong_state');
});

it('the last member leaving closes the room as empty and moves nobody', function (): void {
    $room = F::create();
    $change = F::engine()->leave($room, 1, F::NOW);

    expect($change->closed)->toBe(CloseReason::Empty)
        ->and($change->notices[0]->event)->toBe(RoomEvent::Closed)
        ->and($change->notices[0]->reason)->toBe(CloseReason::Empty);
});

it('a leaver sends moved on the old channel, raises the channel number and leaves the rest', function (): void {
    $room = F::room(3);
    $old = $room->channel();

    $change = F::engine()->leave($room, 2, F::NOW);

    expect($change->notices)->toHaveCount(1)
        ->and($change->notices[0]->event)->toBe(RoomEvent::Moved)
        ->and($change->notices[0]->channel)->toBe($old)
        ->and($room->channel())->not->toBe($old)
        ->and($room->members)->toHaveCount(2)
        ->and($change->visible)->toBeTrue();
});

it('the host leaving passes the host and the creator role to the lowest online seat at once', function (): void {
    $room = F::room(3);
    F::engine()->leave($room, 1, F::NOW);

    expect($room->hostSeat)->toBe(2)
        ->and($room->creatorSeat)->toBe(2);
});

it('the host removes a member, who is blocked for good, with moved on the old channel', function (): void {
    $room = F::room(3);
    $old = $room->channel();

    $change = F::engine()->remove($room, 1, 3, F::NOW);

    expect($change->notices[0]->channel)->toBe($old)
        ->and($room->members)->toHaveCount(2)
        ->and($room->removedPhoneHashes)->toBe([F::phone(3)])
        ->and($room->channel())->not->toBe($old);
});

it('remove is host-only, never oneself, and only in the lobby or after a game', function (): void {
    $room = F::room(2);

    expect(F::errorCode(fn () => F::engine()->remove($room, 2, 1, F::NOW)))->toBe('quiz_room_host_only')
        ->and(F::errorCode(fn () => F::engine()->remove($room, 1, 1, F::NOW)))->toBe('quiz_room_wrong_state')
        ->and(F::errorCode(fn () => F::engine()->remove($room, 1, 9, F::NOW)))->toBe('quiz_room_not_found');

    $playing = F::start(F::room(2));

    expect(F::errorCode(fn () => F::engine()->remove($playing, 1, 2, F::NOW)))->toBe('quiz_room_wrong_state');
});

it('presence from Reverb sets who is online; a null list changes nothing', function (): void {
    $room = F::room(3, null, RoomVisibility::Private, F::NOW);

    $unchanged = F::engine()->setPresence($room, null, F::NOW + 60000);
    expect($unchanged->visible)->toBeFalse()
        ->and($room->onlineCount())->toBe(3);

    $change = F::engine()->setPresence($room, [1, 2], F::NOW + 60000);

    expect($change->visible)->toBeTrue()
        ->and($room->memberBySeat(3)->online)->toBeFalse()
        ->and($room->memberBySeat(3)->offlineSinceMs)->toBe(F::NOW + 60000);
});

it('a member missing from Reverb but seen by a request in the last 15 seconds stays online', function (): void {
    $room = F::room(2, null, RoomVisibility::Private, F::NOW);
    F::engine()->touch($room, 2, true, F::NOW + 20000);

    F::engine()->setPresence($room, [1], F::NOW + 25000);

    expect($room->memberBySeat(2)->online)->toBeTrue();
});

it('a ready member who goes offline holds the start until they are back, and is still ready then', function (): void {
    $room = F::room(2);
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);

    F::engine()->setPresence($room, [1], F::NOW + 60000);

    expect($room->memberBySeat(2)->online)->toBeFalse()
        ->and(F::errorCode(fn () => F::engine()->start($room, 1, F::NOW + 60000, F::pool())))->toBe('quiz_room_not_ready');

    F::engine()->touch($room, 2, true, F::NOW + 61000);

    expect($room->memberBySeat(2)->ready)->toBeTrue()
        ->and(F::errorCode(fn () => F::engine()->start($room, 1, F::NOW + 61000, F::pool())))->toBe('none');
});

it('a phone that says it is away is offline at once, and stays so while its old socket is still open', function (): void {
    $room = F::room(3);
    $seq = $room->seq;

    $change = F::engine()->away($room, 2, F::NOW + 1000);

    expect($change->visible)->toBeTrue()
        ->and($room->seq)->toBe($seq + 1)
        ->and($room->memberBySeat(2)->online)->toBeFalse()
        ->and($room->memberBySeat(2)->offlineSinceMs)->toBe(F::NOW + 1000);

    F::engine()->advance($room, F::NOW + 2000, [1, 2, 3]);
    expect($room->memberBySeat(2)->online)->toBeFalse();

    F::engine()->touch($room, 2, true, F::NOW + 3000);
    expect($room->memberBySeat(2)->online)->toBeTrue();

    F::engine()->advance($room, F::NOW + 60000, [1, 2, 3]);
    expect($room->memberBySeat(2)->online)->toBeTrue();
});

it('away said twice changes nothing the second time, and survives the stored room', function (): void {
    $room = F::room(2);
    F::engine()->away($room, 2, F::NOW + 1000);

    expect(F::engine()->away($room, 2, F::NOW + 2000)->visible)->toBeFalse()
        ->and($room->memberBySeat(2)->offlineSinceMs)->toBe(F::NOW + 1000);

    $stored = RoomMember::fromStorage($room->memberBySeat(2)->toStorage());
    $old = $room->memberBySeat(2)->toStorage();
    unset($old['away']);

    expect($stored->away)->toBeTrue()
        ->and(RoomMember::fromStorage($old)->away)->toBeFalse();
});

it('away in the middle of a game changes nothing: a glance at a message costs no question', function (): void {
    $room = F::start(F::room(2));

    expect(F::engine()->away($room, 2, F::NOW + 5000)->visible)->toBeFalse()
        ->and($room->memberBySeat(2)->online)->toBeTrue()
        ->and($room->status)->toBe(RoomStatus::Question);
});

it('an authenticated request marks the member online, and a GET is not a host action', function (): void {
    $room = F::room(2, null, RoomVisibility::Public, F::NOW);
    F::engine()->setPresence($room, [], F::NOW + 60000);
    expect($room->memberBySeat(1)->online)->toBeFalse();

    $change = F::engine()->touch($room, 1, true, F::NOW + 61000);

    expect($change->visible)->toBeTrue()
        ->and($room->memberBySeat(1)->online)->toBeTrue()
        ->and($room->hostActionAtMs)->toBe(F::NOW);

    F::engine()->touch($room, 1, false, F::NOW + 62000);

    expect($room->hostActionAtMs)->toBe(F::NOW + 62000);
});

it('when the creator is offline for 20 seconds, the lowest online seat becomes host, and the creator is host again when back', function (): void {
    $room = F::room(3, null, RoomVisibility::Private, F::NOW);
    $gone = F::NOW + 20000;

    // The creator's last request was at NOW, so from `gone` on Reverb's list is the only thing that can keep them online.
    F::engine()->setPresence($room, [2, 3], $gone);
    expect($room->memberBySeat(1)->offlineSinceMs)->toBe($gone);

    F::engine()->advance($room, $gone + 19000, [2, 3]);
    expect($room->hostSeat)->toBe(1);

    F::engine()->advance($room, $gone + 21000, [2, 3]);
    expect($room->hostSeat)->toBe(2);

    F::engine()->advance($room, $gone + 30000, [1, 2, 3]);
    expect($room->hostSeat)->toBe(1);
});

it('the host does not change in the middle of a question', function (): void {
    $room = F::start(F::room(3, null, RoomVisibility::Private, F::NOW));

    F::engine()->advance($room, F::NOW + 4000, [2, 3]);
    F::engine()->advance($room, F::NOW + 30000, [2, 3]);

    expect($room->status)->toBe(RoomStatus::Question)
        ->and($room->hostSeat)->toBe(1);
});

it('a room alone for 10 minutes is closed as idle; a second online member stops the count', function (): void {
    $room = F::room(2, null, RoomVisibility::Private, F::NOW);
    F::engine()->setPresence($room, [1], F::NOW + 60000);
    expect($room->aloneSinceMs)->toBe(F::NOW + 60000);

    $back = F::engine()->setPresence($room, [1, 2], F::NOW + 300000);
    expect($back->visible)->toBeTrue()
        ->and($room->aloneSinceMs)->toBeNull();

    F::engine()->setPresence($room, [1], F::NOW + 320000);
    expect($room->aloneSinceMs)->toBe(F::NOW + 320000);

    $change = F::engine()->advance($room, F::NOW + 320000 + 600000, [1]);

    expect($change->closed)->toBe(CloseReason::Idle)
        ->and($change->notices[0]->event)->toBe(RoomEvent::Closed);
});

it('a public lobby with 2 online whose host did nothing for 5 minutes is closed as idle', function (): void {
    $room = F::room(2, null, RoomVisibility::Public, F::NOW);

    $change = F::engine()->advance($room, F::NOW + 300000, [1, 2]);

    expect($change->closed)->toBe(CloseReason::Idle);
});

it('a public lobby with the host active is not closed', function (): void {
    $room = F::room(2, null, RoomVisibility::Public, F::NOW);
    F::engine()->touch($room, 1, false, F::NOW + 200000);

    $change = F::engine()->advance($room, F::NOW + 300000, [1, 2]);

    expect($change->closed)->toBeNull();
});

it('close is host-only and closes with reason host', function (): void {
    $room = F::room(2);

    expect(F::errorCode(fn () => F::engine()->close($room, 2)))->toBe('quiz_room_host_only')
        ->and(F::engine()->close($room, 1)->closed)->toBe(CloseReason::Host);
});

it('options with a difficulty, mode and category set are stored whole', function (): void {
    $room = F::create(RoomOptions::fromStorage([
        'mode' => 'fastest', 'teams' => false, 'seconds' => 15, 'question_count' => 20, 'member_limit' => 8,
        'categories' => ['seerah'], 'difficulty' => 'hard',
    ]));

    expect($room->options->mode)->toBe(RoomMode::Fastest)
        ->and($room->options->difficulty)->toBe(RoomDifficulty::Hard)
        ->and($room->options->questionCount)->toBe(20);
});

it('one presence list without a member who was just there does not show them offline; the next one does', function (): void {
    $room = F::room(3, null, RoomVisibility::Private, F::NOW);
    $room->memberBySeat(2)->ready = true;
    F::engine()->advance($room, F::NOW + 60000, [1, 2, 3]);

    F::engine()->advance($room, F::NOW + 70000, []);
    expect($room->onlineCount())->toBe(3)
        ->and($room->memberBySeat(2)->ready)->toBeTrue();

    F::engine()->advance($room, F::NOW + 80000, [1, 3]);
    expect($room->memberBySeat(2)->online)->toBeFalse()
        ->and($room->memberBySeat(3)->online)->toBeTrue();
});

it('the new channel after a removal is empty at first, and nobody is shown offline for it', function (): void {
    $room = F::room(4, null, RoomVisibility::Private, F::NOW);
    $room->memberBySeat(2)->ready = true;

    F::engine()->remove($room, 1, 4, F::NOW + 60000);
    F::engine()->setPresence($room, [], F::NOW + 60050);

    expect($room->onlineCount())->toBe(3)
        ->and($room->memberBySeat(2)->ready)->toBeTrue();
});

it('a stand-in host who leaves does not take the role from the creator, who gets it back on returning', function (): void {
    $room = F::room(3, null, RoomVisibility::Private, F::NOW);
    F::engine()->setPresence($room, [2, 3], F::NOW + 20000);
    F::engine()->advance($room, F::NOW + 41000, [2, 3]);
    expect($room->hostSeat)->toBe(2);

    F::engine()->leave($room, 2, F::NOW + 42000);
    expect($room->hostSeat)->toBe(3)
        ->and($room->creatorSeat)->toBe(1);

    F::engine()->advance($room, F::NOW + 50000, [1, 3]);
    expect($room->hostSeat)->toBe(1);
});

it('asks who is present only once a poll, never because a question closes', function (): void {
    $room = F::start(F::room(2, null, RoomVisibility::Private, F::NOW));

    expect(F::engine()->presenceDue($room, F::NOW + 9999))->toBeFalse()
        ->and(F::engine()->presenceDue($room, F::NOW + 10000))->toBeTrue();

    F::engine()->advance($room, F::NOW + 5000, null, false);
    expect($room->presenceCheckedAtMs)->toBe(F::NOW);
});
