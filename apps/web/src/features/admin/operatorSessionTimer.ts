import { useCallback, useEffect, useRef, useState } from 'react';

export const DEFAULT_OPERATOR_SESSION_MINUTES = 30;
const OPERATOR_SESSION_STORAGE_KEY = 'career-nav:operator-session-expires-at';

interface StoredOperatorSessionDeadline {
  userId: string;
  expiresAt: number;
}

function parseServerExpiresAtSeconds(sessionExpiresAt: string | null | undefined): number | null {
  if (!sessionExpiresAt) return null;
  const parsedMs = Date.parse(sessionExpiresAt);
  if (!Number.isFinite(parsedMs)) return null;
  return Math.max(0, Math.round((parsedMs - Date.now()) / 1000));
}

export function readStoredOperatorRemainingSeconds(userId: string | undefined): number | null {
  if (!userId) return null;
  try {
    const raw = window.sessionStorage.getItem(OPERATOR_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('userId' in parsed) ||
      !('expiresAt' in parsed)
    ) {
      return null;
    }
    const { userId: storedUserId, expiresAt } = parsed as StoredOperatorSessionDeadline;
    if (storedUserId !== userId || typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) {
      return null;
    }
    return Math.max(0, Math.round((expiresAt - Date.now()) / 1000));
  } catch {
    return null;
  }
}

export function writeStoredOperatorRemainingSeconds(
  userId: string | undefined,
  remainingSeconds: number,
): void {
  if (!userId) return;
  try {
    const payload: StoredOperatorSessionDeadline = {
      userId,
      expiresAt: Date.now() + Math.max(0, Math.floor(remainingSeconds)) * 1000,
    };
    window.sessionStorage.setItem(OPERATOR_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage unavailability (private browsing or sandboxed contexts)
  }
}

export function writeStoredOperatorExpiresAt(
  userId: string | undefined,
  expiresAtIso: string,
): void {
  if (!userId) return;
  const parsedMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(parsedMs)) return;
  try {
    const payload: StoredOperatorSessionDeadline = {
      userId,
      expiresAt: parsedMs,
    };
    window.sessionStorage.setItem(OPERATOR_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage unavailability
  }
}

export function clearOperatorSessionDeadline(): void {
  try {
    window.sessionStorage.removeItem(OPERATOR_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage unavailability
  }
}

export function useOperatorSessionCountdown({
  userId,
  ttlMinutes,
  sessionExpiresAt,
  enabled = true,
}: {
  userId: string | undefined;
  ttlMinutes: number | undefined;
  sessionExpiresAt?: string | null;
  enabled?: boolean;
}) {
  const effectiveTtlMinutes = ttlMinutes ?? DEFAULT_OPERATOR_SESSION_MINUTES;
  const fallbackSeconds = effectiveTtlMinutes * 60;

  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    const fromServer = parseServerExpiresAtSeconds(sessionExpiresAt);
    if (fromServer !== null) return fromServer;
    const stored = readStoredOperatorRemainingSeconds(userId);
    return stored ?? fallbackSeconds;
  });

  const syncedFromDashboardRef = useRef(
    parseServerExpiresAtSeconds(sessionExpiresAt) !== null ||
      readStoredOperatorRemainingSeconds(userId) !== null,
  );
  const lastUserIdRef = useRef(userId);
  const lastServerExpiresAtRef = useRef<string | null | undefined>(sessionExpiresAt);

  useEffect(() => {
    if (!enabled) return;

    if (sessionExpiresAt && sessionExpiresAt !== lastServerExpiresAtRef.current) {
      lastServerExpiresAtRef.current = sessionExpiresAt;
      const fromServer = parseServerExpiresAtSeconds(sessionExpiresAt);
      if (fromServer !== null) {
        syncedFromDashboardRef.current = true;
        setRemainingSeconds(fromServer);
        writeStoredOperatorExpiresAt(userId, sessionExpiresAt);
        return;
      }
    } else if (!sessionExpiresAt) {
      lastServerExpiresAtRef.current = sessionExpiresAt;
    }

    if (lastUserIdRef.current !== userId) {
      lastUserIdRef.current = userId;
      const fromServer = parseServerExpiresAtSeconds(sessionExpiresAt);
      if (fromServer !== null && sessionExpiresAt) {
        syncedFromDashboardRef.current = true;
        setRemainingSeconds(fromServer);
        writeStoredOperatorExpiresAt(userId, sessionExpiresAt);
        return;
      }
      const stored = readStoredOperatorRemainingSeconds(userId);
      if (stored !== null) {
        syncedFromDashboardRef.current = true;
        setRemainingSeconds(stored);
      } else {
        syncedFromDashboardRef.current = false;
        setRemainingSeconds(fallbackSeconds);
        writeStoredOperatorRemainingSeconds(userId, fallbackSeconds);
      }
      return;
    }

    if (ttlMinutes === undefined || syncedFromDashboardRef.current) return;
    syncedFromDashboardRef.current = true;
    const initialSeconds = ttlMinutes * 60;
    setRemainingSeconds(initialSeconds);
    writeStoredOperatorRemainingSeconds(userId, initialSeconds);
  }, [enabled, fallbackSeconds, sessionExpiresAt, ttlMinutes, userId]);

  useEffect(() => {
    if (!enabled) return undefined;
    let lastTickWallMs = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const wallElapsedMs = now - lastTickWallMs;
      let stepSeconds = 1;
      if (wallElapsedMs >= 1000) {
        stepSeconds = Math.floor(wallElapsedMs / 1000);
        lastTickWallMs += stepSeconds * 1000;
      } else {
        lastTickWallMs = now;
      }
      setRemainingSeconds((prev) => {
        const next = Math.max(0, prev - stepSeconds);
        writeStoredOperatorRemainingSeconds(userId, next);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, userId]);

  const resetCountdown = useCallback(
    (minutes: number, expiresAtIso?: string | null) => {
      const fromServer = parseServerExpiresAtSeconds(expiresAtIso);
      const nextSeconds = fromServer !== null ? fromServer : Math.max(0, Math.round(minutes * 60));
      syncedFromDashboardRef.current = true;
      if (expiresAtIso) {
        lastServerExpiresAtRef.current = expiresAtIso;
        writeStoredOperatorExpiresAt(userId, expiresAtIso);
      } else {
        writeStoredOperatorRemainingSeconds(userId, nextSeconds);
      }
      setRemainingSeconds(nextSeconds);
    },
    [userId],
  );

  return {
    remainingSeconds,
    sessionTtlMinutes: effectiveTtlMinutes,
    resetCountdown,
  };
}
