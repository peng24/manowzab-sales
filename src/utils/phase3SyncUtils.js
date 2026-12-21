// src/utils/phase3SyncUtils.js
// Phase 3 Two-Way Value Engine:
// 1) SalesPilot real spend & VIP stats -> manowzab-v4 address_book/{key}/salesStats
// 2) Reverse Enrich: SalesPilot COD phone/address -> empty slots in manowzab-v4 address_book
// 3) Live History itemCount (manowzab-v4) -> unset COD bills in SalesPilot
import { sanitizeCustomerId } from "./formatUtils.js";
import { toDate } from "./dateUtils.js";
import {
  normalizeName,
  normalizePhoneDigits,
  formatPhoneDisplay,
  normalizeRecipientForMatch,
} from "./customerSyncUtils.js";

const UNNAMED_LABELS = new Set(["", "-", "ไม่ระบุ", "ไม่ระบุชื่อ", "ลูกค้าทั่วไป"]);
const INVALID_RTDB_KEY_CHARS = /[\x00-\x1F\x7F.#$[\]/]/g;

/**
 * Sanitize a key for Firebase Realtime Database paths (matching manowzab-v4's sanitizeDbKey).
 */
export function sanitizeRtdbKey(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed || trimmed === "." || trimmed === "..") return "";
  const cleaned = trimmed.replace(INVALID_RTDB_KEY_CHARS, "_");
  if (!cleaned || /^_+$/.test(cleaned)) return "";
  return cleaned;
}

/**
 * Classify VIP tier from real paid spend & rank.
 * - diamond: Top 10 OR >= 20,000 THB
 * - gold: Top 30 OR >= 5,000 THB
 * - silver: >= 1,500 THB OR >= 3 paid orders
 * - "": regular buyer
 */
export function classifyVipTier({ totalSpent = 0, orderCount = 0, spendRank = 0 } = {}) {
  const spent = Number(totalSpent) || 0;
  const orders = Number(orderCount) || 0;
  const rank = Number(spendRank) || 0;

  if (spent <= 0) return "";
  if ((rank > 0 && rank <= 10 && spent >= 3000) || spent >= 20000) return "diamond";
  if ((rank > 0 && rank <= 30 && spent >= 1500) || spent >= 5000) return "gold";
  if (spent >= 1500 || orders >= 3) return "silver";
  return "";
}

/**
 * Aggregate real paid sales statistics per SalesPilot customer name.
 */
export function aggregateSalesPilotRealStats(salesList = [], currentYear = new Date().getFullYear()) {
  const map = new Map();

  for (const sale of salesList || []) {
    const cleanName = sanitizeCustomerId(sale?.customerName);
    const norm = normalizeName(cleanName);
    if (!cleanName || !norm || UNNAMED_LABELS.has(norm)) continue;

    const rawAmt = Number(sale?.amount);
    const amount = Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : 0;
    if (amount <= 0) continue;

    const d = toDate(sale?.dateTime || sale?.date);
    const ts = d ? d.getTime() : 0;
    const isThisYear = d ? d.getFullYear() === Number(currentYear) : false;
    const isCOD = sale?.type === "COD";

    let entry = map.get(norm);
    if (!entry) {
      entry = {
        name: cleanName,
        normName: norm,
        totalSpent: 0,
        yearSpent: 0,
        orderCount: 0,
        yearOrderCount: 0,
        codCount: 0,
        transferCount: 0,
        lastPurchaseAt: 0,
      };
      map.set(norm, entry);
    }

    entry.totalSpent += amount;
    entry.orderCount += 1;
    if (isThisYear) {
      entry.yearSpent += amount;
      entry.yearOrderCount += 1;
    }
    if (isCOD) entry.codCount += 1;
    else entry.transferCount += 1;
    if (ts > entry.lastPurchaseAt) entry.lastPurchaseAt = ts;
  }

  const ranked = Array.from(map.values()).sort((a, b) => {
    if (b.totalSpent !== a.totalSpent) return b.totalSpent - a.totalSpent;
    if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
    return a.name.localeCompare(b.name, "th");
  });

  ranked.forEach((entry, idx) => {
    entry.spendRank = idx + 1;
    entry.vipTier = classifyVipTier(entry);
    entry.preferredPayment =
      entry.codCount > 0 && entry.transferCount === 0
        ? "cod"
        : entry.transferCount > 0 && entry.codCount === 0
          ? "transfer"
          : entry.codCount >= entry.transferCount * 2
            ? "cod"
            : entry.transferCount >= entry.codCount * 2
              ? "transfer"
              : "";
  });

  return ranked;
}

/**
 * Build Dry-Run plan for pushing SalesPilot real spend stats into manowzab-v4 `address_book/{key}/salesStats`.
 * Only targets customers that already exist in `addressBook` (strictly non-destructive subpath update).
 */
export function buildV4SalesStatsPlan({
  salesList = [],
  addressBook = {},
  currentYear = new Date().getFullYear(),
} = {}) {
  const rankedStats = aggregateSalesPilotRealStats(salesList, currentYear);

  // Index existing address_book entries by normalized name
  const bookByNorm = new Map();
  for (const [bookKey, book] of Object.entries(addressBook || {})) {
    if (!book || typeof book !== "object") continue;
    const safeKey = sanitizeRtdbKey(bookKey);
    if (!safeKey || safeKey !== bookKey) continue;
    const norm = normalizeName(book.name || bookKey);
    if (!norm || bookByNorm.has(norm)) continue;
    bookByNorm.set(norm, { bookKey, book });
  }

  const updates = [];
  let alreadyUpToDateCount = 0;
  let unmatchedCount = 0;
  const matchedBookKeys = new Set();

  for (const stat of rankedStats) {
    const match = bookByNorm.get(stat.normName);
    if (!match) {
      unmatchedCount++;
      continue;
    }
    matchedBookKeys.add(match.bookKey);

    const nextPayload = {
      totalSpent: Math.round(stat.totalSpent),
      yearSpent: Math.round(stat.yearSpent),
      year: Number(currentYear),
      orderCount: stat.orderCount,
      yearOrderCount: stat.yearOrderCount,
      codCount: stat.codCount,
      transferCount: stat.transferCount,
      spendRank: stat.spendRank,
      vipTier: stat.vipTier,
      lastPurchaseAt: stat.lastPurchaseAt,
    };

    const prev = match.book.salesStats || null;
    const unchanged =
      prev &&
      Number(prev.totalSpent) === nextPayload.totalSpent &&
      Number(prev.yearSpent) === nextPayload.yearSpent &&
      Number(prev.year) === nextPayload.year &&
      Number(prev.orderCount) === nextPayload.orderCount &&
      Number(prev.spendRank) === nextPayload.spendRank &&
      String(prev.vipTier || "") === nextPayload.vipTier;

    if (unchanged) {
      alreadyUpToDateCount++;
      continue;
    }

    updates.push({
      id: `v4stats:${match.bookKey}`,
      bookKey: match.bookKey,
      customerName: match.book.name || stat.name,
      prevStats: prev,
      nextStats: nextPayload,
      defaultSelected: true,
    });
  }

  // Also reset stale salesStats when a customer's bills were deleted or merged away
  for (const { bookKey, book } of bookByNorm.values()) {
    if (matchedBookKeys.has(bookKey)) continue;
    const prev = book.salesStats || null;
    if (!prev || (Number(prev.totalSpent) <= 0 && Number(prev.orderCount) <= 0 && !prev.vipTier)) {
      continue;
    }
    updates.push({
      id: `v4stats:${bookKey}`,
      bookKey,
      customerName: book.name || bookKey,
      prevStats: prev,
      nextStats: {
        totalSpent: 0,
        yearSpent: 0,
        year: Number(currentYear),
        orderCount: 0,
        yearOrderCount: 0,
        codCount: 0,
        transferCount: 0,
        spendRank: 0,
        vipTier: "",
        lastPurchaseAt: 0,
      },
      defaultSelected: true,
    });
  }

  return {
    updates,
    alreadyUpToDateCount,
    unmatchedCount,
    totalRankedBuyers: rankedStats.length,
  };
}

/**
 * Build Dry-Run Reverse Enrich plan: fills ONLY EMPTY phone / address / paymentType fields
 * in manowzab-v4 `address_book` using clean data from SalesPilot. Never overwrites existing v4 values.
 */
export function buildReverseEnrichPlan({
  salesPilotCustomers = [],
  salesList = [],
  addressBook = {},
} = {}) {
  const realStats = aggregateSalesPilotRealStats(salesList);
  const statsByNorm = new Map(realStats.map((s) => [s.normName, s]));

  const spByNorm = new Map();
  for (const c of salesPilotCustomers || []) {
    const cleanName = sanitizeCustomerId(c?.name || c?.id);
    const norm = normalizeName(cleanName);
    if (!cleanName || !norm) continue;
    spByNorm.set(norm, { ...c, name: cleanName, normName: norm });
  }

  const updates = [];

  for (const [bookKey, book] of Object.entries(addressBook || {})) {
    if (!book || typeof book !== "object") continue;
    const safeKey = sanitizeRtdbKey(bookKey);
    if (!safeKey || safeKey !== bookKey) continue;

    const norm = normalizeName(book.name || bookKey);
    const sp = spByNorm.get(norm);
    const st = statsByNorm.get(norm);
    if (!sp && !st) continue;

    const patch = {};
    const diffs = [];

    // 1. Phone (ONLY if v4 has no valid phone, and SP has clean unmasked 9-10 digit phone)
    const v4PhoneDigits = normalizePhoneDigits(book.phone);
    const rawSpPhone = String(sp?.phoneNumber || "").trim();
    const spPhoneDigits = !rawSpPhone.includes("*") ? normalizePhoneDigits(rawSpPhone) : "";
    if (!v4PhoneDigits && spPhoneDigits) {
      const formatted = formatPhoneDisplay(spPhoneDigits);
      patch.phone = formatted;
      diffs.push({ field: "phone", label: "เบอร์โทร", before: "ว่าง", after: formatted });
    }

    // 2. Address (ONLY if v4 has no top-level address and no addresses[] entries)
    const rawAddrs = Array.isArray(book.addresses)
      ? book.addresses
      : book.addresses && typeof book.addresses === "object"
        ? Object.values(book.addresses)
        : [];
    const v4HasAddr = Boolean(
      String(book.address || "").trim() ||
        rawAddrs.some((a) => a && String(a.address || "").trim())
    );
    const spAddr = String(sp?.address || "").trim();
    if (!v4HasAddr && spAddr.length >= 10) {
      patch.address = spAddr;
      diffs.push({ field: "address", label: "ที่อยู่", before: "ว่าง", after: spAddr });
    }

    // 3. PaymentType (ONLY if v4 has no paymentType and SalesPilot has >= 2 orders with clear preference)
    const v4Payment = String(book.paymentType || "").trim();
    if (!v4Payment && st && st.orderCount >= 2 && st.preferredPayment) {
      patch.paymentType = st.preferredPayment;
      diffs.push({
        field: "paymentType",
        label: "วิธีชำระประจำ",
        before: "ว่าง",
        after: st.preferredPayment === "cod" ? "COD" : "โอนเงิน",
      });
    }

    if (diffs.length > 0) {
      updates.push({
        id: `rev:${bookKey}`,
        bookKey,
        customerName: book.name || sp?.name || bookKey,
        patch,
        diffs,
        orderCount: st?.orderCount || 0,
        totalSpent: st?.totalSpent || 0,
        defaultSelected: true,
      });
    }
  }

  updates.sort((a, b) => b.totalSpent - a.totalSpent || a.customerName.localeCompare(b.customerName, "th"));
  return updates;
}

/**
 * Group manowzab-v4 live stock snapshots into per-(owner, videoId) booking summaries.
 * @param {Array<{ videoId: string, title?: string, timestamp?: number, stock: Object }>} liveSessions
 */
export function buildLiveCustomerBookingSummaries(liveSessions = []) {
  const summaries = [];

  for (const session of liveSessions || []) {
    const liveTs = Number(session?.timestamp) || 0;
    if (!liveTs || !session?.stock || typeof session.stock !== "object") continue;

    const perOwner = new Map();
    for (const [itemId, item] of Object.entries(session.stock)) {
      if (!item || typeof item !== "object" || !item.owner) continue;
      const cleanOwner = sanitizeCustomerId(item.owner);
      const normOwner = normalizeName(cleanOwner);
      if (!cleanOwner || !normOwner || UNNAMED_LABELS.has(normOwner)) continue;

      const price = Number.isFinite(Number(item.price)) && Number(item.price) > 0 ? Number(item.price) : 0;
      let rec = perOwner.get(normOwner);
      if (!rec) {
        rec = {
          ownerName: cleanOwner,
          normOwner,
          videoId: session.videoId,
          liveTitle: session.title || session.videoId,
          liveTimestamp: liveTs,
          itemCount: 0,
          totalPrice: 0,
          itemIds: [],
        };
        perOwner.set(normOwner, rec);
      }
      rec.itemCount += 1;
      rec.totalPrice += price;
      rec.itemIds.push(itemId);
    }

    for (const rec of perOwner.values()) {
      summaries.push(rec);
    }
  }

  return summaries;
}

/**
 * Match unset COD sales in SalesPilot (`type === 'COD' && !isItemCountSet`) against
 * manowzab-v4 live session bookings to suggest accurate `itemCount` values for human review.
 */
export function buildCodItemCountSuggestions({
  salesList = [],
  salesPilotCustomers = [],
  liveSessions = [],
  maxLookbackDays = 10,
} = {}) {
  const liveBookings = buildLiveCustomerBookingSummaries(liveSessions);
  if (liveBookings.length === 0) return [];

  // Index live bookings by normalized owner name
  const bookingsByNorm = new Map();
  for (const b of liveBookings) {
    if (!bookingsByNorm.has(b.normOwner)) bookingsByNorm.set(b.normOwner, []);
    bookingsByNorm.get(b.normOwner).push(b);
  }

  // Build customer alias lookup (canonical name -> set of normalized names/aliases/recipientName)
  const customerKeysByNorm = new Map();
  for (const c of salesPilotCustomers || []) {
    const clean = sanitizeCustomerId(c?.name || c?.id);
    const norm = normalizeName(clean);
    if (!norm) continue;
    const keys = new Set([norm]);
    if (c.recipientName) {
      const rNorm = normalizeName(c.recipientName);
      if (rNorm) keys.add(rNorm);
      const rRec = normalizeRecipientForMatch(c.recipientName);
      if (rRec) keys.add(rRec);
    }
    for (const a of c.aliases || []) {
      const aNorm = normalizeName(a);
      if (aNorm) keys.add(aNorm);
    }
    customerKeysByNorm.set(norm, keys);
  }

  const DAY_MS = 24 * 60 * 60 * 1000;
  const maxWindowMs = maxLookbackDays * DAY_MS;
  const suggestions = [];

  for (const sale of salesList || []) {
    if (sale?.type !== "COD" || sale?.isItemCountSet) continue;
    const saleName = sanitizeCustomerId(sale?.customerName);
    const normSaleName = normalizeName(saleName);
    if (!saleName || !normSaleName) continue;

    const saleDate = toDate(sale?.dateTime || sale?.date);
    if (!saleDate) continue;
    const saleTs = saleDate.getTime();
    const saleAmount = Number(sale?.amount) || 0;
    const currentItemCount = Math.max(1, Math.floor(Number(sale?.itemCount) || 1));

    // Gather candidate live bookings for this customer (including aliases)
    const lookupKeys = customerKeysByNorm.get(normSaleName) || new Set([normSaleName]);
    const candidates = [];
    for (const k of lookupKeys) {
      const hits = bookingsByNorm.get(k);
      if (hits) candidates.push(...hits);
    }
    if (candidates.length === 0) continue;

    // Filter to live sessions occurring 0..maxLookbackDays BEFORE (or same day as) COD date
    const inWindow = candidates.filter((b) => {
      const diffMs = saleTs - b.liveTimestamp;
      return diffMs >= -DAY_MS && diffMs <= maxWindowMs && b.itemCount > 1;
    });
    if (inWindow.length === 0) continue;

    // Pick best matching session: prefer price within +/- 120 THB (shipping fee tolerance), then closest date
    let best = null;
    let bestScore = -1;
    let bestConfidence = "medium";

    for (const b of inWindow) {
      const diffDays = Math.abs(saleTs - b.liveTimestamp) / DAY_MS;
      const hasPrice = b.totalPrice > 0 && saleAmount > 0;
      const priceDiff = hasPrice ? saleAmount - b.totalPrice : null;
      // COD amount is typically liveTotalPrice + shipping (0..120 THB)
      const isPriceClose = hasPrice && priceDiff >= -30 && priceDiff <= 150;

      const score = (isPriceClose ? 100 : 0) + Math.max(0, 20 - diffDays * 2);
      if (score > bestScore) {
        bestScore = score;
        best = b;
        bestConfidence = isPriceClose ? "high" : "medium";
      }
    }

    if (!best || best.itemCount === currentItemCount) continue;

    suggestions.push({
      id: `coditem:${sale.id}`,
      saleId: sale.id,
      orderNo: sale.orderNo || "-",
      customerName: saleName,
      saleDate,
      saleAmount,
      currentItemCount,
      suggestedItemCount: best.itemCount,
      liveTitle: best.liveTitle,
      liveDate: new Date(best.liveTimestamp),
      liveTotalPrice: best.totalPrice,
      confidence: bestConfidence,
      defaultSelected: bestConfidence === "high",
    });
  }

  suggestions.sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence === "high" ? -1 : 1;
    return b.saleDate.getTime() - a.saleDate.getTime();
  });

  return suggestions;
}
