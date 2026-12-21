// src/services/v4AutoSyncService.js
// Singleton background service that automatically syncs SalesPilot real paid spend
// stats (`address_book/{key}/salesStats`) to manowzab-v4 RTDB whenever sales change.
import { reactive } from "vue";
import {
  isV4Configured,
  subscribeV4Auth,
  fetchV4AddressBook,
  pushSalesStatsToV4,
} from "../firebase/manowzabV4.js";
import { getAllSales } from "./salesService.js";
import { buildV4SalesStatsPlan } from "../utils/phase3SyncUtils.js";
import {
  onSalesMutated,
  createV4AutoSyncController,
} from "../utils/v4AutoSyncUtils.js";

export const v4AutoSyncState = reactive({
  configured: isV4Configured(),
  enabled: true,
  v4Authenticated: false,
  v4Email: "",
  syncing: false,
  pending: false,
  lastSyncAt: 0,
  lastUpdatedCount: 0,
  lastUpToDateCount: 0,
  lastError: "",
  lastReason: "",
});

let controller = null;
let initialized = false;
let unsubAuth = null;
let unsubMutation = null;

function syncStateToReactive(next) {
  v4AutoSyncState.enabled = next.enabled;
  v4AutoSyncState.v4Authenticated = next.v4Authenticated;
  v4AutoSyncState.syncing = next.syncing;
  v4AutoSyncState.pending = next.pending;
  v4AutoSyncState.lastSyncAt = next.lastSyncAt;
  v4AutoSyncState.lastUpdatedCount = next.lastUpdatedCount;
  v4AutoSyncState.lastUpToDateCount = next.lastUpToDateCount;
  v4AutoSyncState.lastError = next.lastError;
  v4AutoSyncState.lastReason = next.lastReason;
}

async function executeBackgroundStatsSync() {
  const [salesList, addressBook] = await Promise.all([
    getAllSales({ mode: "all" }),
    fetchV4AddressBook(),
  ]);

  const plan = buildV4SalesStatsPlan({
    salesList,
    addressBook,
    currentYear: new Date().getFullYear(),
  });

  if (!plan.updates.length) {
    return {
      updatedCount: 0,
      alreadyUpToDateCount: plan.alreadyUpToDateCount,
    };
  }

  const res = await pushSalesStatsToV4(plan.updates);
  return {
    updatedCount: res.updatedCount,
    alreadyUpToDateCount: plan.alreadyUpToDateCount,
  };
}

function handleOnlineEvent() {
  controller?.handleReconnectOrResume();
}

function handleVisibilityChange() {
  if (typeof document !== "undefined" && document.visibilityState === "visible") {
    controller?.handleReconnectOrResume();
  }
}

/**
 * Initialize singleton background Auto-Sync (idempotent — safe to call on MainLayout mount).
 */
export function initV4AutoSync() {
  if (initialized) return;
  initialized = true;
  v4AutoSyncState.configured = isV4Configured();

  if (!v4AutoSyncState.configured) return;

  controller = createV4AutoSyncController({
    debounceMs: 4000,
    startupCooldownMs: 10 * 60 * 1000,
    storage: typeof localStorage !== "undefined" ? localStorage : null,
    onRun: executeBackgroundStatsSync,
    onStateChange: syncStateToReactive,
  });

  unsubAuth = subscribeV4Auth((status) => {
    v4AutoSyncState.v4Email = status?.user?.email || "";
    controller?.setAuthenticated(Boolean(status?.authenticated));
  });

  unsubMutation = onSalesMutated((reason) => {
    controller?.schedule(reason);
  });

  if (typeof window !== "undefined") {
    window.addEventListener("online", handleOnlineEvent);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
}

/**
 * Trigger an immediate background sync (e.g. clicking the header status chip).
 */
export async function triggerV4AutoSyncNow(reason = "manual_quick") {
  if (!initialized) initV4AutoSync();
  if (!controller) return { skipped: true, reason: "unconfigured" };
  return controller.runNow(reason, { force: true });
}

/**
 * Enable or disable automatic syncing to manowzab-v4 (persisted in localStorage).
 */
export function setV4AutoSyncEnabled(enabled) {
  if (!initialized) initV4AutoSync();
  controller?.setEnabled(Boolean(enabled));
}

/**
 * Tear down listeners (useful on logout if desired).
 */
export function disposeV4AutoSync() {
  if (!initialized) return;
  initialized = false;
  unsubAuth?.();
  unsubAuth = null;
  unsubMutation?.();
  unsubMutation = null;
  controller?.dispose();
  controller = null;
  if (typeof window !== "undefined") {
    window.removeEventListener("online", handleOnlineEvent);
  }
  if (typeof document !== "undefined") {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  }
}
