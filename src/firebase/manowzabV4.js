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
import { getDatabase, ref as dbRef, get } from "firebase/database";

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
