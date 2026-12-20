// src/services/customerSyncService.js
import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { mergeCustomers, upsertCustomer } from "./salesService.js";
import { sanitizeCustomerId } from "../utils/formatUtils.js";
import { buildCustomerSyncPatch, dedupeSyncOperations } from "../utils/customerSyncUtils.js";

/**
 * Fetch all customer documents from SalesPilot Firestore.
 * @returns {Promise<Array<Object>>}
 */
export async function fetchAllSalesPilotCustomers() {
  const snapshot = await getDocs(collection(db, "customers"));
  return snapshot.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  }));
}

/**
 * Fetch recent sync audit logs (best-effort; returns [] if collection is empty or unavailable).
 */
export async function fetchRecentSyncLogs(maxLogs = 8) {
  try {
    const q = query(
      collection(db, "sync_logs"),
      orderBy("createdAt", "desc"),
      limit(maxLogs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    return [];
  }
}

/**
 * Execute an approved customer sync plan against SalesPilot Firestore.
 * Uses transactional `mergeCustomers` for name merges and `upsertCustomer` for enrich/create.
 *
 * @param {Array<Object>} operations - Approved operations from CustomerSyncView
 * @param {Object} options
 * @param {string} [options.sourceLabel='manowzab-v4']
 * @param {Function} [options.onProgress] - Callback({ completed, total, currentLabel })
 * @returns {Promise<Object>} Execution summary
 */
export async function executeCustomerSyncPlan(
  operations = [],
  { sourceLabel = "manowzab-v4", onProgress = null } = {}
) {
  const result = {
    enrichedCount: 0,
    mergedCount: 0,
    createdCount: 0,
    totalSalesMoved: 0,
    mergedPairs: [],
    errors: [],
  };

  const safeOperations = dedupeSyncOperations(operations);
  const total = safeOperations.length;
  let completed = 0;

  for (const op of safeOperations) {
    const targetName = sanitizeCustomerId(op.v4Master?.name || op.targetName);
    const sourceName = sanitizeCustomerId(op.spCustomer?.name || op.sourceName);
    const mode = op.mode || "fill_empty";
    const label =
      op.type === "merge"
        ? `รวมชื่อ "${sourceName}" → "${targetName}"`
        : op.type === "create"
          ? `เพิ่มรายชื่อ "${targetName}"`
          : `อัปเดต "${targetName}"`;

    onProgress?.({ completed, total, currentLabel: label });

    try {
      if (!targetName || !op.v4Master) {
        throw new Error("ไม่พบชื่อลูกค้าปลายทางใน manowzab-v4");
      }

      if (op.type === "merge") {
        if (!sourceName || sourceName === targetName) {
          // Same name: downgrade cleanly to enrich
          const patch = buildCustomerSyncPatch(op.spCustomer, op.v4Master, mode);
          await upsertCustomer({ ...patch, v4SyncedAt: serverTimestamp() });
          result.enrichedCount++;
        } else {
          // Ensure both source and target docs exist before transactional merge
          const sourceRef = doc(db, "customers", sourceName);
          const targetRef = doc(db, "customers", targetName);

          const [srcSnap, tgtSnap] = await Promise.all([
            getDoc(sourceRef),
            getDoc(targetRef),
          ]);

          if (!srcSnap.exists()) {
            await setDoc(
              sourceRef,
              {
                name: sourceName,
                phoneNumber: op.spCustomer?.phoneNumber || "",
                address: op.spCustomer?.address || "",
                note: op.spCustomer?.note || "",
                lastUpdate: serverTimestamp(),
              },
              { merge: true }
            );
          }

          if (!tgtSnap.exists()) {
            await setDoc(
              targetRef,
              {
                name: targetName,
                lastUpdate: serverTimestamp(),
              },
              { merge: true }
            );
          }

          const { salesCount } = await mergeCustomers(sourceName, targetName);
          const mergedSnap = await getDoc(targetRef);
          const mergedData = mergedSnap.exists() ? mergedSnap.data() : {};

          const patch = buildCustomerSyncPatch(mergedData, op.v4Master, mode, [sourceName]);
          await upsertCustomer({ ...patch, v4SyncedAt: serverTimestamp() });

          result.mergedCount++;
          result.totalSalesMoved += Number(salesCount) || 0;
          result.mergedPairs.push({
            from: sourceName,
            to: targetName,
            salesMoved: Number(salesCount) || 0,
          });
        }
      } else if (op.type === "create") {
        // Always read existing doc first so a create op can NEVER wipe aliases/phones on an already-present record
        const targetRef = doc(db, "customers", targetName);
        const existingSnap = await getDoc(targetRef);
        const existingData = existingSnap.exists() ? existingSnap.data() : null;
        const patch = buildCustomerSyncPatch(
          existingData,
          op.v4Master,
          existingData ? "fill_empty" : "prefer_v4"
        );
        await upsertCustomer({ ...patch, v4SyncedAt: serverTimestamp() });
        if (existingData) {
          result.enrichedCount++;
        } else {
          result.createdCount++;
        }
      } else {
        // Enrich existing customer doc
        const targetRef = doc(db, "customers", targetName);
        const currentSnap = await getDoc(targetRef);
        const currentData = currentSnap.exists() ? currentSnap.data() : op.spCustomer || {};
        const patch = buildCustomerSyncPatch(currentData, op.v4Master, mode);
        await upsertCustomer({ ...patch, v4SyncedAt: serverTimestamp() });
        result.enrichedCount++;
      }
    } catch (error) {
      console.error(`Sync operation failed (${label}):`, error);
      result.errors.push({
        label,
        sourceName,
        targetName,
        message: error.message || "เกิดข้อผิดพลาด",
      });
    } finally {
      completed++;
      onProgress?.({ completed, total, currentLabel: label });
    }
  }

  // Best-effort audit log
  try {
    await addDoc(collection(db, "sync_logs"), {
      source: sourceLabel,
      createdAt: serverTimestamp(),
      enrichedCount: result.enrichedCount,
      mergedCount: result.mergedCount,
      createdCount: result.createdCount,
      totalSalesMoved: result.totalSalesMoved,
      mergedPairs: result.mergedPairs.slice(0, 100),
      errorCount: result.errors.length,
    });
  } catch {
    // Non-fatal if rules restrict sync_logs collection
  }

  return result;
}
