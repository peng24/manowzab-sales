// src/firebase/manowzabV4.js
// Secondary Firebase App Instance for read-only connection to manowzab-v4 (RTDB)
import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  browserLocalPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { getDatabase, ref as dbRef, get, update } from "firebase/database";

const V4_APP_NAME = "manowzab-v4-bridge";

const v4Config = {
  apiKey: import.meta.env.VITE_V4_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_V4_FIREBASE_AUTH_DOMAIN || "",
  databaseURL: import.meta.env.VITE_V4_FIREBASE_DATABASE_URL || "",
  projectId: import.meta.env.VITE_V4_FIREBASE_PROJECT_ID || "",
};

/**
 * Returns true if manowzab-v4 Firebase config env vars are present.
 */
export function isV4Configured() {
  return Boolean(v4Config.apiKey && v4Config.databaseURL && v4Config.projectId);
}

let _v4App = null;
let _v4Auth = null;
let _v4Db = null;

function ensureV4Instances() {
  if (!isV4Configured()) {
    throw new Error("ยังไม่ได้ตั้งค่าการเชื่อมต่อ manowzab-v4 (VITE_V4_FIREBASE_*)");
  }
  if (!_v4App) {
    const existing = getApps().find((a) => a.name === V4_APP_NAME);
    _v4App = existing || initializeApp(v4Config, V4_APP_NAME);
    _v4Auth = getAuth(_v4App);
    _v4Db = getDatabase(_v4App);
  }
  return { app: _v4App, auth: _v4Auth, db: _v4Db };
}

/**
 * Subscribe to auth state changes on the manowzab-v4 bridge app.
 * Automatically verifies `admin_users/{uid} === true` when a user session exists.
 */
export function subscribeV4Auth(callback) {
  if (!isV4Configured()) {
    callback({ ready: true, authenticated: false, user: null });
    return () => {};
  }
  const { auth, db } = ensureV4Instances();
  let version = 0;
  return onAuthStateChanged(auth, async (user) => {
    const req = ++version;
    if (!user || user.isAnonymous) {
      callback({ ready: true, authenticated: false, user: null });
      return;
    }
    try {
      const grant = await get(dbRef(db, `admin_users/${user.uid}`));
      if (req !== version) return;
      if (grant.val() === true) {
        callback({
          ready: true,
          authenticated: true,
          user: { uid: user.uid, email: user.email || "" },
        });
      } else {
        callback({ ready: true, authenticated: false, user: null });
      }
    } catch {
      if (req !== version) return;
      callback({ ready: true, authenticated: false, user: null });
    }
  });
}

/**
 * Sign in to manowzab-v4 as an authorized admin user.
 */
export async function loginV4Admin(email, password) {
  const { auth, db } = ensureV4Instances();
  await setPersistence(auth, browserLocalPersistence);
  const { user } = await signInWithEmailAndPassword(
    auth,
    String(email || "").trim().toLowerCase(),
    String(password || "")
  );

  const grant = await get(dbRef(db, `admin_users/${user.uid}`));
  if (user.isAnonymous || grant.val() !== true) {
    await signOut(auth);
    throw new Error("บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ (admin_users) ใน manowzab-v4");
  }

  return { uid: user.uid, email: user.email || "" };
}

/**
 * Sign out from the manowzab-v4 bridge session (does NOT affect SalesPilot login).
 */
export async function logoutV4Admin() {
  if (!isV4Configured()) return;
  const { auth } = ensureV4Instances();
  await signOut(auth);
}

/**
 * Read-only fetch of master customer nodes from manowzab-v4 RTDB.
 * Reads: address_book, delivery_customers, nicknames, settings/blacklist.
 */
export async function fetchV4MasterSnapshot() {
  const { auth, db } = ensureV4Instances();
  if (!auth.currentUser) {
    throw new Error("กรุณาเข้าสู่ระบบบัญชีแอดมิน manowzab-v4 ก่อนดึงข้อมูล");
  }

  const [addressBookSnap, deliverySnap, nicknamesSnap, blacklistSnap] = await Promise.all([
    get(dbRef(db, "address_book")),
    get(dbRef(db, "delivery_customers")),
    get(dbRef(db, "nicknames")),
    get(dbRef(db, "settings/blacklist")).catch(() => null),
  ]);

  return {
    fetchedAt: new Date().toISOString(),
    addressBook: addressBookSnap.val() || {},
    deliveryCustomers: deliverySnap.val() || {},
    nicknames: nicknamesSnap.val() || {},
    blacklist: blacklistSnap ? blacklistSnap.val() || {} : {},
  };
}

/**
 * Lightweight read of ONLY `address_book` from manowzab-v4 RTDB for background Auto-Sync.
 */
export async function fetchV4AddressBook() {
  const { auth, db } = ensureV4Instances();
  if (!auth.currentUser) {
    throw new Error("กรุณาเข้าสู่ระบบบัญชีแอดมิน manowzab-v4 ก่อนดึงข้อมูล");
  }
  const snap = await get(dbRef(db, "address_book"));
  return snap.val() || {};
}

const UNSAFE_RTDB_KEY_REGEX = /[\x00-\x1F\x7F.#$[\]/]/;

function assertSafeRtdbKey(key) {
  if (!key || typeof key !== "string" || key === "." || key === ".." || UNSAFE_RTDB_KEY_REGEX.test(key)) {
    throw new Error(`Invalid RTDB key: ${key}`);
  }
}

/**
 * Phase 3: Write SalesPilot real paid spend stats into `address_book/{bookKey}/salesStats`
 * using atomic multi-path update (never overwrites existing address/phone fields).
 *
 * @param {Array<{ bookKey: string, nextStats: Object }>} statsItems
 * @returns {Promise<{ updatedCount: number }>}
 */
export async function pushSalesStatsToV4(statsItems = []) {
  const { auth, db } = ensureV4Instances();
  if (!auth.currentUser) {
    throw new Error("กรุณาเข้าสู่ระบบบัญชีแอดมิน manowzab-v4 ก่อนส่งข้อมูล");
  }
  if (!statsItems.length) return { updatedCount: 0 };

  const syncedAt = Date.now();
  const multiPath = {};
  let updatedCount = 0;

  for (const item of statsItems) {
    if (!item?.bookKey || !item?.nextStats) continue;
    assertSafeRtdbKey(item.bookKey);
    multiPath[`address_book/${item.bookKey}/salesStats`] = {
      ...item.nextStats,
      syncedAt,
    };
    updatedCount++;
  }

  if (updatedCount > 0) {
    await update(dbRef(db), multiPath);
  }
  return { updatedCount };
}

/**
 * Phase 3: Reverse Enrich ONLY EMPTY fields (`phone`, `address`, `paymentType`) in `address_book/{bookKey}`.
 * Re-reads fresh `address_book` right before writing so existing values in manowzab-v4 are NEVER overwritten.
 *
 * @param {Array<{ bookKey: string, patch: Object }>} enrichItems
 * @returns {Promise<{ updatedCount: number, skippedCount: number }>}
 */
export async function pushReverseEnrichToV4(enrichItems = []) {
  const { auth, db } = ensureV4Instances();
  if (!auth.currentUser) {
    throw new Error("กรุณาเข้าสู่ระบบบัญชีแอดมิน manowzab-v4 ก่อนส่งข้อมูล");
  }
  if (!enrichItems.length) return { updatedCount: 0, skippedCount: 0 };

  const freshSnap = await get(dbRef(db, "address_book"));
  const freshBook = freshSnap.val() || {};

  const multiPath = {};
  let updatedCount = 0;
  let skippedCount = 0;
  const now = Date.now();

  for (const item of enrichItems) {
    if (!item?.bookKey || !item?.patch) continue;
    assertSafeRtdbKey(item.bookKey);
    const current = freshBook[item.bookKey];
    if (!current || typeof current !== "object") {
      skippedCount++;
      continue;
    }

    let wroteAny = false;
    if (item.patch.phone && !String(current.phone || "").trim() && !String(item.patch.phone).includes("*")) {
      multiPath[`address_book/${item.bookKey}/phone`] = item.patch.phone;
      wroteAny = true;
    }

    const existingAddrs = Array.isArray(current.addresses)
      ? current.addresses
      : current.addresses && typeof current.addresses === "object"
        ? Object.values(current.addresses)
        : [];
    const hasExistingAddr = Boolean(
      String(current.address || "").trim() ||
        existingAddrs.some((a) => a && String(a.address || "").trim())
    );
    if (item.patch.address && !hasExistingAddr) {
      multiPath[`address_book/${item.bookKey}/address`] = item.patch.address;
      wroteAny = true;
    }

    if (item.patch.paymentType && !String(current.paymentType || "").trim()) {
      multiPath[`address_book/${item.bookKey}/paymentType`] = item.patch.paymentType;
      wroteAny = true;
    }

    if (wroteAny) {
      multiPath[`address_book/${item.bookKey}/updatedAt`] = now;
      updatedCount++;
    } else {
      skippedCount++;
    }
  }

  if (Object.keys(multiPath).length > 0) {
    await update(dbRef(db), multiPath);
  }
  return { updatedCount, skippedCount };
}

/**
 * Phase 3: Fetch recent live sessions (`history` + `stock/{videoId}`) from manowzab-v4 RTDB
 * to suggest accurate `itemCount` for unset COD orders in SalesPilot.
 *
 * @param {number} [recentDays=60]
 * @param {number} [maxSessions=40]
 * @returns {Promise<Array<{ videoId: string, title: string, timestamp: number, stock: Object }>>}
 */
export async function fetchV4RecentLiveSessions(recentDays = 60, maxSessions = 40) {
  const { auth, db } = ensureV4Instances();
  if (!auth.currentUser) {
    throw new Error("กรุณาเข้าสู่ระบบบัญชีแอดมิน manowzab-v4 ก่อนดึงประวัติไลฟ์");
  }

  const historySnap = await get(dbRef(db, "history"));
  const rawHistory = historySnap.val() || {};
  const cutoffMs = Date.now() - Math.max(1, Number(recentDays) || 60) * 24 * 60 * 60 * 1000;

  const recentMeta = Object.entries(rawHistory)
    .filter(([, meta]) => meta && typeof meta === "object" && Number(meta.timestamp) >= cutoffMs)
    .map(([videoId, meta]) => ({
      videoId,
      title: meta.title || videoId,
      timestamp: Number(meta.timestamp) || 0,
    }))
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, maxSessions);

  const sessions = [];
  const CONCURRENCY = 6;
  for (let i = 0; i < recentMeta.length; i += CONCURRENCY) {
    const wave = recentMeta.slice(i, i + CONCURRENCY);
    const snaps = await Promise.all(
      wave.map((m) =>
        get(dbRef(db, `stock/${m.videoId}`))
          .then((s) => ({ ...m, stock: s.val() || {} }))
          .catch(() => ({ ...m, stock: {} }))
      )
    );
    sessions.push(...snaps);
  }

  return sessions;
}
