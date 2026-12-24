import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createSocketClient, realtimeOrigin, type SocketClient, type SocketState, useSocketLifecycle } from '@/core/realtime';

import { type ArrivedEvent, median, NO_RECONNECT, nextReconnectTrack, type ReconnectTrack, summarizeEvents } from '../socket-stats';

/** The public channel the developer check listens to. */
export const SOCKET_CHECK_CHANNEL = 'quiz-socket-test';
export const PING_ROUNDS = 10;
/** Events are kept in a ref and put on screen at most this often, so drawing does not disturb the measurement. */
export const SHOW_EVENTS_EVERY_MS = 500;

function toArrived(data: unknown): ArrivedEvent | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const { n, count, sent_at_ms: sentAt } = data as Record<string, unknown>;
  if (typeof n !== 'number' || typeof count !== 'number' || typeof sentAt !== 'number') {
    return null;
  }
  return { n, count, sentAtMs: sentAt, arrivedAtMs: Date.now() };
}

/**
 * The developer connection check (`SocketCheckScreen`). Connects with the app key, listens to the test channel, and
 * runs ten round-trip pings. Nothing here is written to storage or logged.
 */
export function useSocketCheck(appKey: string) {
  const [client, setClient] = useState<SocketClient | null>(null);
  const [socketState, setSocketState] = useState<SocketState>('idle');
  const [events, setEvents] = useState<ArrivedEvent[]>([]);
  const [track, setTrack] = useState<ReconnectTrack>(NO_RECONNECT);
  const [rounds, setRounds] = useState<number[]>([]);
  const [failedRounds, setFailedRounds] = useState(0);
  const [measuring, setMeasuring] = useState(false);
  const current = useRef<SocketClient | null>(null);
  const buffer = useRef<ArrivedEvent[]>([]);
  const showTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useSocketLifecycle(client);

  /** Moves the buffered events onto the screen. */
  const showBuffered = useCallback(() => {
    if (buffer.current.length === 0) {
      return;
    }
    const batch = buffer.current;
    buffer.current = [];
    setEvents((previous) => [...previous, ...batch]);
  }, []);

  const stopShowing = useCallback(() => {
    if (showTimer.current !== null) {
      clearInterval(showTimer.current);
      showTimer.current = null;
    }
    showBuffered();
  }, [showBuffered]);

  useEffect(
    () => () => {
      if (showTimer.current !== null) {
        clearInterval(showTimer.current);
        showTimer.current = null;
      }
      current.current?.close();
      current.current = null;
    },
    [],
  );

  const disconnect = useCallback(() => {
    stopShowing();
    current.current?.close();
    current.current = null;
    setClient(null);
  }, [stopShowing]);

  const connect = useCallback(() => {
    stopShowing();
    current.current?.close();
    buffer.current = [];
    setEvents([]);
    setTrack(NO_RECONNECT);
    setRounds([]);
    setFailedRounds(0);
    let next: SocketClient;
    try {
      next = createSocketClient({ url: realtimeOrigin(), appKey: appKey.trim() });
    } catch {
      setSocketState('failed');
      return;
    }
    next.onState((state) => {
      setSocketState(state);
      setTrack((previous) => nextReconnectTrack(previous, state, Date.now()));
    });
    next.subscribe(SOCKET_CHECK_CHANNEL, (event) => {
      const arrived = toArrived(event.data);
      if (arrived !== null) {
        buffer.current.push(arrived);
      }
    });
    showTimer.current = setInterval(showBuffered, SHOW_EVENTS_EVERY_MS);
    current.current = next;
    setClient(next);
    next.connect();
  }, [appKey, showBuffered, stopShowing]);

  const measure = useCallback(async () => {
    const target = current.current;
    if (target === null || measuring) {
      return;
    }
    setMeasuring(true);
    setRounds([]);
    setFailedRounds(0);
    const answered: number[] = [];
    let failed = 0;
    for (let round = 0; round < PING_ROUNDS; round += 1) {
      try {
        answered.push(await target.measureRoundTrip());
      } catch {
        failed += 1;
      }
    }
    setRounds(answered);
    setFailedRounds(failed);
    setMeasuring(false);
  }, [measuring]);

  const stats = useMemo(() => summarizeEvents(events), [events]);

  return {
    socketState,
    running: socketState === 'connecting' || socketState === 'connected' || socketState === 'waiting',
    stats,
    reconnectMs: track.lastReconnectMs,
    ping: { answered: rounds, failed: failedRounds, total: PING_ROUNDS, medianMs: median(rounds), measuring },
    connect,
    disconnect,
    measure,
  };
}
