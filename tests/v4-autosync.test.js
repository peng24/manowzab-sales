import test from "node:test";
import assert from "node:assert/strict";
import {
  V4_AUTOSYNC_ENABLED_KEY,
  V4_AUTOSYNC_LAST_AT_KEY,
  onSalesMutated,
  emitSalesMutated,
  createV4AutoSyncController,
} from "../src/utils/v4AutoSyncUtils.js";
import { buildV4SalesStatsPlan } from "../src/utils/phase3SyncUtils.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function createFakeTimers() {
  let nextId = 1;
  const scheduled = new Map();
  return {
    setTimer(fn, ms) {
      const id = nextId++;
      scheduled.set(id, { fn, ms });
      return id;
    },
    clearTimer(id) {
      scheduled.delete(id);
    },
    pendingCount() {
      return scheduled.size;
    },
    flushAll() {
      const items = Array.from(scheduled.entries());
      scheduled.clear();
      for (const [, { fn }] of items) fn();
    },
  };
}

test("emitSalesMutated isolates subscriber failures so sale writes never throw", () => {
  const received = [];
  const offBad = onSalesMutated(() => {
    throw new Error("boom");
  });
  const offGood = onSalesMutated((reason) => received.push(reason));
  try {
    assert.doesNotThrow(() => emitSalesMutated("create_sale"));
    assert.deepEqual(received, ["create_sale"]);
  } finally {
    offBad();
    offGood();
  }
});

test("createV4AutoSyncController coalesces rapid mutations into a single debounced sync", async () => {
  const timers = createFakeTimers();
  const storage = createMemoryStorage();
  let runs = 0;
  let clock = 1_700_000_000_000;

  const ctrl = createV4AutoSyncController({
    debounceMs: 4000,
    startupCooldownMs: 600_000,
    storage,
    now: () => clock,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    onRun: async () => {
      runs++;
      return { updatedCount: 3, alreadyUpToDateCount: 10 };
    },
  });

  // Pre-seed recent sync so setAuthenticated(true) won't trigger startup catch-up
  storage.setItem(V4_AUTOSYNC_LAST_AT_KEY, String(clock));
  ctrl.dispose();

  const ctrl2 = createV4AutoSyncController({
    debounceMs: 4000,
    startupCooldownMs: 600_000,
    storage,
    now: () => clock,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    onRun: async () => {
      runs++;
      return { updatedCount: 3, alreadyUpToDateCount: 10 };
    },
  });

  ctrl2.setAuthenticated(true);
  assert.equal(timers.pendingCount(), 0);

  // Rapidly schedule 4 sale mutations -> should coalesce into 1 timer
  ctrl2.schedule("create_sale");
  ctrl2.schedule("create_sale");
  ctrl2.schedule("update_sale");
  ctrl2.schedule("import_cod");
  assert.equal(timers.pendingCount(), 1);

  timers.flushAll();
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(runs, 1);
  assert.equal(ctrl2.getState().lastUpdatedCount, 3);
  assert.equal(ctrl2.getState().lastSyncAt, clock);
  assert.equal(ctrl2.getState().pending, false);
  ctrl2.dispose();
});

test("createV4AutoSyncController queues mutations arriving while syncing and runs one follow-up pass", async () => {
  const timers = createFakeTimers();
  const storage = createMemoryStorage({ [V4_AUTOSYNC_LAST_AT_KEY]: "1000000" });
  let resolveFirst;
  let runCount = 0;

  const ctrl = createV4AutoSyncController({
    debounceMs: 4000,
    startupCooldownMs: 600_000,
    storage,
    now: () => 1000500,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    onRun: async () => {
      runCount++;
      if (runCount === 1) {
        await new Promise((r) => {
          resolveFirst = r;
        });
      }
      return { updatedCount: runCount, alreadyUpToDateCount: 5 };
    },
  });

  ctrl.setAuthenticated(true);
  const firstPromise = ctrl.runNow("create_sale");
  assert.equal(ctrl.getState().syncing, true);

  // Another mutation arrives mid-flight
  ctrl.schedule("delete_sale");
  assert.equal(ctrl.getState().pending, true);

  resolveFirst();
  await firstPromise;

  // Follow-up timer should be scheduled automatically
  assert.equal(timers.pendingCount(), 1);
  timers.flushAll();
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(runCount, 2);
  assert.equal(ctrl.getState().pending, false);
  ctrl.dispose();
});

test("createV4AutoSyncController retries pending sync when back online and honors enabled toggle", async () => {
  const timers = createFakeTimers();
  const storage = createMemoryStorage({ [V4_AUTOSYNC_LAST_AT_KEY]: "1000000" });
  let online = false;
  let runs = 0;

  const ctrl = createV4AutoSyncController({
    debounceMs: 4000,
    startupCooldownMs: 600_000,
    storage,
    now: () => 1000100,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    isOnline: () => online,
    onRun: async () => {
      runs++;
      return { updatedCount: 1, alreadyUpToDateCount: 2 };
    },
  });

  ctrl.setAuthenticated(true);
  ctrl.schedule("create_sale");
  assert.equal(timers.pendingCount(), 0);
  assert.equal(ctrl.getState().pending, true);

  // Network returns -> handleReconnectOrResume schedules sync
  online = true;
  assert.equal(ctrl.handleReconnectOrResume(), true);
  assert.equal(timers.pendingCount(), 1);
  timers.flushAll();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(runs, 1);

  // Disable Auto-Sync -> persisted and skips scheduled mutations
  ctrl.setEnabled(false);
  assert.equal(storage.getItem(V4_AUTOSYNC_ENABLED_KEY), "false");
  assert.equal(ctrl.schedule("create_sale"), false);
  assert.equal(timers.pendingCount(), 0);
  ctrl.dispose();
});

test("buildV4SalesStatsPlan resets stale salesStats to 0 when customer bills are deleted or merged away", () => {
  const salesList = [
    { customerName: "พี่กุ้ง", amount: 5000, type: "Transfer", dateTime: "2026-06-01T10:00:00+07:00" },
  ];
  const addressBook = {
    พี่กุ้ง: { name: "พี่กุ้ง" },
    พี่เดิมที่โดนลบ: {
      name: "พี่เดิมที่โดนลบ",
      salesStats: {
        totalSpent: 1500,
        yearSpent: 1500,
        year: 2026,
        orderCount: 2,
        spendRank: 3,
        vipTier: "silver",
      },
    },
    ลูกค้าใหม่ไม่เคยมีstats: {
      name: "ลูกค้าใหม่ไม่เคยมีstats",
    },
  };

  const plan = buildV4SalesStatsPlan({ salesList, addressBook, currentYear: 2026 });
  assert.equal(plan.updates.length, 2);
  const reset = plan.updates.find((u) => u.bookKey === "พี่เดิมที่โดนลบ");
  assert.ok(reset);
  assert.equal(reset.nextStats.totalSpent, 0);
  assert.equal(reset.nextStats.orderCount, 0);
  assert.equal(reset.nextStats.spendRank, 0);
  assert.equal(reset.nextStats.vipTier, "");
});
