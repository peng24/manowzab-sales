// src/utils/v4AutoSyncUtils.js
// Pure event bus & debounced background Auto-Sync controller for pushing
// SalesPilot real spend stats -> manowzab-v4 `address_book/{key}/salesStats`.

export const V4_AUTOSYNC_ENABLED_KEY = "salespilot_v4_autosync_enabled";
export const V4_AUTOSYNC_LAST_AT_KEY = "salespilot_v4_autosync_last_at";

const mutationListeners = new Set();

/**
 * Subscribe to SalesPilot sale mutation events (create / update / delete / import / merge).
 * @param {(reason: string) => void} listener
 * @returns {() => void} unsubscribe
 */
export function onSalesMutated(listener) {
  if (typeof listener !== "function") return () => {};
  mutationListeners.add(listener);
  return () => {
    mutationListeners.delete(listener);
  };
}

/**
 * Notify subscribers that sales data changed in Firestore.
 * Crash-isolated so a subscriber error can NEVER interfere with saving a sale.
 * @param {string} reason
 */
export function emitSalesMutated(reason = "sale_mutation") {
  for (const listener of mutationListeners) {
    try {
      listener(reason);
    } catch {
      // Never propagate background auto-sync errors to sale write callers
    }
  }
}

function readStoredEnabled(storage) {
  if (!storage) return true;
  try {
    const raw = storage.getItem(V4_AUTOSYNC_ENABLED_KEY);
    if (raw === "false" || raw === "0") return false;
    return true; // Default ON
  } catch {
    return true;
  }
}

function readStoredLastAt(storage) {
  if (!storage) return 0;
  try {
    const num = Number(storage.getItem(V4_AUTOSYNC_LAST_AT_KEY));
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

/**
 * Create a debounced, re-entrancy-safe, crash-isolated auto-sync controller.
 */
export function createV4AutoSyncController({
  debounceMs = 4000,
  startupCooldownMs = 10 * 60 * 1000,
  storage = null,
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  isOnline = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false),
  onRun,
  onStateChange = null,
} = {}) {
  const state = {
    enabled: readStoredEnabled(storage),
    v4Authenticated: false,
    syncing: false,
    pending: false,
    lastSyncAt: readStoredLastAt(storage),
    lastUpdatedCount: 0,
    lastUpToDateCount: 0,
    lastError: "",
    lastReason: "",
  };

  let timerId = null;
  let dirtyWhileRunning = false;
  let pendingReason = "";
  let inFlightPromise = null;

  function emitState() {
    onStateChange?.({ ...state });
  }

  function clearScheduledTimer() {
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
  }

  function persistLastAt(ts) {
    if (!storage) return;
    try {
      storage.setItem(V4_AUTOSYNC_LAST_AT_KEY, String(ts));
    } catch {
      // Ignore storage quota errors
    }
  }

  async function runNow(reason = "manual", { force = false } = {}) {
    if (typeof onRun !== "function") return { skipped: true, reason: "no_runner" };
    if (!force && !state.enabled) return { skipped: true, reason: "disabled" };
    if (!state.v4Authenticated) {
      if (reason !== "startup") {
        state.pending = true;
        pendingReason = reason;
        emitState();
      }
      return { skipped: true, reason: "unauthenticated" };
    }
    if (!isOnline()) {
      state.pending = true;
      pendingReason = reason;
      emitState();
      return { skipped: true, reason: "offline" };
    }

    clearScheduledTimer();

    if (state.syncing) {
      dirtyWhileRunning = true;
      pendingReason = reason;
      state.pending = true;
      emitState();
      return inFlightPromise || { skipped: true, reason: "in_flight" };
    }

    state.syncing = true;
    state.pending = false;
    state.lastError = "";
    state.lastReason = reason;
    dirtyWhileRunning = false;
    emitState();

    const exec = (async () => {
      try {
        const res = (await onRun(reason)) || {};
        const finishedAt = now();
        state.lastSyncAt = finishedAt;
        state.lastUpdatedCount = Number(res.updatedCount) || 0;
        state.lastUpToDateCount = Number(res.alreadyUpToDateCount) || 0;
        state.lastError = "";
        persistLastAt(finishedAt);
        return {
          skipped: false,
          updatedCount: state.lastUpdatedCount,
          alreadyUpToDateCount: state.lastUpToDateCount,
        };
      } catch (err) {
        state.lastError = err?.message || String(err || "Auto-Sync failed");
        // Mark pending so online/visibility recovery can retry cleanly
        state.pending = true;
        pendingReason = reason;
        return { skipped: false, error: state.lastError };
      } finally {
        state.syncing = false;
        inFlightPromise = null;
        emitState();

        if (dirtyWhileRunning && state.enabled && state.v4Authenticated) {
          const nextReason = pendingReason || "follow_up";
          dirtyWhileRunning = false;
          schedule(nextReason, Math.min(debounceMs, 1500));
        }
      }
    })();

    inFlightPromise = exec;
    return exec;
  }

  function schedule(reason = "sale_mutation", delayOverrideMs = null) {
    if (!state.enabled) return false;
    pendingReason = reason;
    state.pending = true;
    emitState();

    if (!state.v4Authenticated || !isOnline()) {
      // Keep pending=true so auth-ready or online event triggers automatically
      return false;
    }

    if (state.syncing) {
      dirtyWhileRunning = true;
      return true;
    }

    clearScheduledTimer();
    const waitMs = delayOverrideMs !== null ? Math.max(0, delayOverrideMs) : debounceMs;
    timerId = setTimer(() => {
      timerId = null;
      void runNow(pendingReason || reason);
    }, waitMs);
    return true;
  }

  function setAuthenticated(isAuth) {
    const authed = Boolean(isAuth);
    state.v4Authenticated = authed;
    if (!authed) {
      clearScheduledTimer();
      emitState();
      return;
    }
    emitState();

    if (!state.enabled) return;

    if (state.pending) {
      schedule(pendingReason || "auth_ready", Math.min(debounceMs, 1000));
      return;
    }

    const elapsed = now() - (state.lastSyncAt || 0);
    if (!state.lastSyncAt || elapsed >= startupCooldownMs) {
      schedule("startup", Math.min(debounceMs, 1500));
    }
  }

  function setEnabled(nextEnabled) {
    const enabled = Boolean(nextEnabled);
    state.enabled = enabled;
    if (storage) {
      try {
        storage.setItem(V4_AUTOSYNC_ENABLED_KEY, enabled ? "true" : "false");
      } catch {
        // Ignore storage errors
      }
    }
    if (!enabled) {
      clearScheduledTimer();
      dirtyWhileRunning = false;
      state.pending = false;
    } else if (state.v4Authenticated) {
      schedule("re_enabled", 500);
    }
    emitState();
  }

  function handleReconnectOrResume() {
    if (!state.enabled || !state.v4Authenticated || !isOnline()) return false;
    if (state.pending) {
      return schedule(pendingReason || "reconnect", 1000);
    }
    return false;
  }

  function dispose() {
    clearScheduledTimer();
    dirtyWhileRunning = false;
  }

  emitState();

  return {
    getState: () => ({ ...state }),
    schedule,
    runNow,
    setAuthenticated,
    setEnabled,
    handleReconnectOrResume,
    dispose,
  };
}
