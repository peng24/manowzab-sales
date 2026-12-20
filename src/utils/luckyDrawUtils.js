import { sanitizeCustomerId, formatCurrency } from "./formatUtils.js";
import { toDate } from "./dateUtils.js";

/**
 * A4 printable ticket layout presets (210mm x 297mm with 10mm page margin => 190mm x 277mm printable area)
 */
export const TICKET_LAYOUTS = {
  compact: {
    key: "compact",
    label: "เล็ก (24 ใบ/หน้า)",
    shortLabel: "เล็ก · 24/หน้า",
    cols: 3,
    rows: 8,
    perPage: 24,
  },
  standard: {
    key: "standard",
    label: "กลาง (18 ใบ/หน้า)",
    shortLabel: "กลาง · 18/หน้า",
    cols: 3,
    rows: 6,
    perPage: 18,
  },
  large: {
    key: "large",
    label: "ใหญ่ (10 ใบ/หน้า)",
    shortLabel: "ใหญ่ · 10/หน้า",
    cols: 2,
    rows: 5,
    perPage: 10,
  },
};

const UNNAMED_LABELS = new Set(["", "-", "ไม่ระบุ", "ไม่ระบุชื่อ", "ลูกค้าทั่วไป"]);

/**
 * Normalize a raw phone number string for clean display.
 * Preserves original dashes/spacing if already formatted, otherwise formats 10-digit Thai mobiles as 0xx-xxx-xxxx.
 * @param {string} raw
 * @returns {string}
 */
export function formatPhoneDisplay(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0") && !trimmed.includes("-")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return trimmed;
}

/**
 * Extract unique sanitized customer names from a list of sales (excluding blank / placeholder names).
 * @param {Array<Object>} sales
 * @returns {Array<string>}
 */
export function extractUniqueCustomerNames(sales = []) {
  const names = new Set();
  for (const sale of sales) {
    const cleanName = sanitizeCustomerId(sale?.customerName);
    if (!cleanName || UNNAMED_LABELS.has(cleanName.toLowerCase())) continue;
    names.add(cleanName);
  }
  return Array.from(names);
}

/**
 * Aggregate all sales in a period into 1-record-per-customer summary.
 * Sorted by totalAmount DESC, then orderCount DESC, then Thai alphabetical name ASC.
 *
 * @param {Array<Object>} sales - Sales documents for the selected year
 * @param {Map<string, Object>|Object} customerProfiles - Map or plain object of customerId -> profile
 * @returns {{
 *   customers: Array<Object>,
 *   stats: {
 *     totalCustomers: number,
 *     customersWithPhone: number,
 *     customersWithoutPhone: number,
 *     totalRevenue: number,
 *     totalOrders: number,
 *     skippedUnnamedCount: number,
 *     skippedUnnamedAmount: number
 *   }
 * }}
 */
export function aggregateYearlyCustomers(sales = [], customerProfiles = new Map()) {
  const profileMap =
    customerProfiles instanceof Map
      ? customerProfiles
      : new Map(Object.entries(customerProfiles || {}));

  const grouped = new Map();
  let skippedUnnamedCount = 0;
  let skippedUnnamedAmount = 0;

  for (const sale of sales) {
    const rawAmount = Number(sale?.amount);
    const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 0;
    const cleanName = sanitizeCustomerId(sale?.customerName);

    if (!cleanName || UNNAMED_LABELS.has(cleanName.toLowerCase())) {
      skippedUnnamedCount++;
      skippedUnnamedAmount += amount;
      continue;
    }

    const items = Number(sale?.itemCount) > 0 ? Math.floor(Number(sale.itemCount)) : 1;
    const isCOD = sale?.type === "COD";
    const saleDate = toDate(sale?.dateTime || sale?.date);
    const salePhone = String(sale?.phoneNumber || "").trim();

    let entry = grouped.get(cleanName);
    if (!entry) {
      const profile = profileMap.get(cleanName) || null;
      const profilePhone = String(profile?.phoneNumber || "").trim();
      entry = {
        name: cleanName,
        phoneNumber: profilePhone || salePhone,
        address: String(profile?.address || "").trim(),
        note: String(profile?.note || "").trim(),
        recipientName: String(profile?.recipientName || "").trim(),
        contactChannel: String(profile?.contactChannel || "").trim(),
        isBlacklisted: Boolean(profile?.isBlacklisted),
        blacklistReason: String(profile?.blacklistReason || "").trim(),
        totalAmount: 0,
        orderCount: 0,
        totalItems: 0,
        codAmount: 0,
        transferAmount: 0,
        lastPurchaseDate: null,
      };
      grouped.set(cleanName, entry);
    } else if (!entry.phoneNumber && salePhone) {
      entry.phoneNumber = salePhone;
    }

    entry.totalAmount += amount;
    entry.orderCount += 1;
    entry.totalItems += items;
    if (isCOD) {
      entry.codAmount += amount;
    } else {
      entry.transferAmount += amount;
    }

    if (saleDate && (!entry.lastPurchaseDate || saleDate > entry.lastPurchaseDate)) {
      entry.lastPurchaseDate = saleDate;
    }
  }

  const customers = Array.from(grouped.values()).sort((a, b) => {
    if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
    if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
    return a.name.localeCompare(b.name, "th");
  });

  // Assign spend rank (1-based)
  let customersWithPhone = 0;
  let totalRevenue = 0;
  let totalOrders = 0;

  customers.forEach((customer, index) => {
    customer.rank = index + 1;
    if (customer.phoneNumber) customersWithPhone++;
    totalRevenue += customer.totalAmount;
    totalOrders += customer.orderCount;
  });

  return {
    customers,
    stats: {
      totalCustomers: customers.length,
      customersWithPhone,
      customersWithoutPhone: customers.length - customersWithPhone,
      totalRevenue,
      totalOrders,
      skippedUnnamedCount,
      skippedUnnamedAmount,
    },
  };
}

/**
 * Return Top N spenders (or all if topCount <= 0 / null).
 * @param {Array<Object>} rankedCustomers - Already sorted by totalAmount DESC
 * @param {number|null} topCount
 * @returns {Array<Object>}
 */
export function getTopSpenders(rankedCustomers = [], topCount = 10) {
  if (!topCount || topCount <= 0) return [...rankedCustomers];
  return rankedCustomers.slice(0, Math.floor(topCount));
}

/**
 * Build 1-person-1-ticket raffle list from aggregated customers.
 * @param {Array<Object>} rankedCustomers
 * @param {Object} options
 * @param {number} [options.excludeTopCount=0] - Exclude Top N spenders from raffle tickets
 * @param {Set<string>|Array<string>} [options.excludedNames] - Manually excluded customer names
 * @param {'all'|'hasPhone'|'noPhone'} [options.phoneFilter='all']
 * @param {'name'|'amount'|'random'} [options.sortBy='name']
 * @param {Array<string>|null} [options.shuffleOrder=null] - Optional deterministic order of names for random mode
 * @returns {Array<Object>}
 */
export function buildRaffleTickets(rankedCustomers = [], options = {}) {
  const {
    excludeTopCount = 0,
    excludeBlacklisted = false,
    excludedNames = new Set(),
    phoneFilter = "all",
    sortBy = "name",
    shuffleOrder = null,
  } = options;

  const excludedSet = excludedNames instanceof Set ? excludedNames : new Set(excludedNames || []);
  const topExcludedCount = Math.max(0, Math.floor(Number(excludeTopCount) || 0));

  let list = rankedCustomers.filter((c, index) => {
    if (topExcludedCount > 0 && index < topExcludedCount) return false;
    if (excludeBlacklisted && c.isBlacklisted) return false;
    if (excludedSet.has(c.name)) return false;
    if (phoneFilter === "hasPhone" && !c.phoneNumber) return false;
    if (phoneFilter === "noPhone" && c.phoneNumber) return false;
    return true;
  });

  if (sortBy === "name") {
    list = [...list].sort((a, b) => a.name.localeCompare(b.name, "th"));
  } else if (sortBy === "amount") {
    list = [...list].sort((a, b) => {
      if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
      return a.name.localeCompare(b.name, "th");
    });
  } else if (sortBy === "random" && Array.isArray(shuffleOrder) && shuffleOrder.length > 0) {
    const orderMap = new Map(shuffleOrder.map((name, idx) => [name, idx]));
    list = [...list].sort((a, b) => {
      const idxA = orderMap.has(a.name) ? orderMap.get(a.name) : Number.MAX_SAFE_INTEGER;
      const idxB = orderMap.has(b.name) ? orderMap.get(b.name) : Number.MAX_SAFE_INTEGER;
      if (idxA !== idxB) return idxA - idxB;
      return a.name.localeCompare(b.name, "th");
    });
  }

  return list.map((c, idx) => ({
    ...c,
    ticketNo: idx + 1,
    formattedPhone: formatPhoneDisplay(c.phoneNumber),
  }));
}

/**
 * Chunk an array of tickets into exact printable A4 pages.
 * @param {Array<Object>} tickets
 * @param {number} perPage
 * @returns {Array<Array<Object>>}
 */
export function chunkIntoPages(tickets = [], perPage = 18) {
  const size = Math.max(1, Math.floor(Number(perPage) || 18));
  const pages = [];
  for (let i = 0; i < tickets.length; i += size) {
    pages.push(tickets.slice(i, i + size));
  }
  return pages;
}

/**
 * Fisher-Yates shuffle returning a new array of customer names.
 * @param {Array<string>} names
 * @param {Function} [rng=Math.random]
 * @returns {Array<string>}
 */
export function shuffleNames(names = [], rng = Math.random) {
  const arr = [...names];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Format Top Spenders list into clean Thai plain text ready to copy & paste into LINE / chat.
 * @param {Array<Object>} topSpenders
 * @param {Object} options
 * @param {number} options.year - Christian Era year (e.g. 2026)
 * @param {boolean} [options.includePhone=true]
 * @param {boolean} [options.includeAmount=true]
 * @returns {string}
 */
export function formatTopSpendersText(topSpenders = [], options = {}) {
  const { year = new Date().getFullYear(), includePhone = true, includeAmount = true } = options;
  const yearBE = Number(year) + 543;
  const header = `🏆 รายชื่อลูกค้ายอดซื้อสูงสุด ประจำปี พ.ศ. ${yearBE} (Top ${topSpenders.length})`;
  if (topSpenders.length === 0) return `${header}\n(ไม่มีข้อมูล)`;

  const lines = topSpenders.map((c, idx) => {
    const rank = idx + 1;
    const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `${rank}.`;
    const parts = [`${medal} ${c.name}`];
    if (includePhone) {
      const phone = formatPhoneDisplay(c.phoneNumber);
      parts.push(phone ? `(${phone})` : "(ไม่มีเบอร์โทร)");
    }
    if (includeAmount) {
      parts.push(`— ฿${formatCurrency(c.totalAmount)} (${c.orderCount} ออเดอร์)`);
    }
    return parts.join(" ");
  });

  return `${header}\n${lines.join("\n")}`;
}
