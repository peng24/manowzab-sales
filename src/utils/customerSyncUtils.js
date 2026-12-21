// src/utils/customerSyncUtils.js
// Smart cross-app Customer Sync & Recommendation Engine (manowzab-v4 Master -> SalesPilot)
import { sanitizeCustomerId } from "./formatUtils.js";
import { toDate } from "./dateUtils.js";

const NON_DIGIT_REGEX = /\D/g;
const HONORIFIC_PREFIX_REGEX =
  /^(?:คุณ|พี่|น้อง|ป้า|น้า|อา|ลุง|แม่|พ่อ|เจ๊|เฮีย|ซ้อ|เสี่ย|ครู|หมอ|นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|mr\.?|mrs\.?|ms\.?|khun|p['.]|k\.)\s*/i;
const HOUSE_NO_REGEX = /\b(\d+(?:\/\d+)?)\b/;
const YOUTUBE_CHANNEL_ID_REGEX = /^UC[\w-]{20,}$/;
const UNNAMED_LABELS = new Set(["", "-", "ไม่ระบุ", "ไม่ระบุชื่อ", "ลูกค้าทั่วไป"]);

export const REASON_LABELS = {
  linked_v4: "เคยผูกกับ v4 แล้ว",
  same_name: "ชื่อตรงกันเป๊ะ",
  same_phone: "เบอร์โทรตรงกัน",
  same_recipient: "ตรงกับชื่อผู้รับใน v4",
  same_alias: "ตรงกับชื่อเดิม/ชื่อเรียก",
  same_core_name: "ตัดคำนำหน้าแล้วตรงกัน",
  similar_name: "ชื่อคล้ายกัน",
  same_address: "ที่อยู่ตรงกัน",
  similar_address: "ที่อยู่คล้ายกัน",
  diff_phone: "เบอร์โทรไม่ตรงกัน",
  diff_address: "ที่อยู่ต่างกัน",
  ambiguous_v4: "ชื่อนี้ใน v4 มีหลายบัญชี YouTube",
};

/**
 * Normalize customer name for matching (trim, lowercase, collapse whitespace).
 */
export function normalizeName(name) {
  if (name === null || name === undefined) return "";
  return String(name).trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Normalize Thai phone number to 9-10 digits starting with 0.
 * Returns "" if invalid or placeholder (e.g. 0000000000).
 */
export function normalizePhoneDigits(rawPhone) {
  if (!rawPhone) return "";
  let digits = String(rawPhone).replace(NON_DIGIT_REGEX, "");
  if (digits.startsWith("66") && digits.length >= 11) {
    digits = "0" + digits.slice(2);
  }
  if (digits.length < 9 || digits.length > 10 || !digits.startsWith("0")) {
    return "";
  }
  if (/^0(\d)\1{7,8}$/.test(digits)) return "";
  return digits;
}

/**
 * Format 10-digit Thai mobile number as 0xx-xxx-xxxx (or return trimmed input).
 */
export function formatPhoneDisplay(raw) {
  const digits = normalizePhoneDigits(raw);
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 9) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
  }
  return String(raw || "").trim();
}

/**
 * Extract Thai phone number embedded inside an address string.
 */
export function extractPhoneFromText(text) {
  if (!text) return "";
  const match = String(text).match(/(?:\+?66|0)[\s-]*\d{1,2}[\s-]*\d{3}[\s-]*\d{4}/);
  return match ? normalizePhoneDigits(match[0]) : "";
}

/**
 * Extract 5-digit Thai postal code from text.
 */
export function extractPostalCode(text) {
  if (!text) return "";
  const match = String(text).match(/(?<![/\d])([1-9]\d{4})\b(?!\/|\d)/);
  return match ? match[1] : "";
}

/**
 * Strip up to 2 stacked Thai/English honorific prefixes (e.g. "คุณ พี่กุ้ง" -> "กุ้ง").
 */
export function stripHonorificPrefix(name) {
  let cleaned = normalizeName(name);
  if (!cleaned) return "";
  for (let i = 0; i < 2; i++) {
    const next = cleaned.replace(HONORIFIC_PREFIX_REGEX, "").trim();
    if (!next || next === cleaned) break;
    if (next.replace(/\s+/g, "").length >= 2) {
      cleaned = next;
    } else {
      break;
    }
  }
  return cleaned;
}

/**
 * Normalize recipient name for comparison.
 */
export function normalizeRecipientForMatch(recipientName) {
  const core = stripHonorificPrefix(recipientName);
  return core.replace(/[^\w\u0E00-\u0E7F\s]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Normalize address text for fuzzy comparison.
 */
export function normalizeAddressForMatch(rawAddress) {
  if (!rawAddress) return "";
  let text = String(rawAddress).toLowerCase().trim();
  if (!text) return "";
  text = text.replace(/(?:\+?66|0)[\s-]*\d{1,2}[\s-]*\d{3}[\s-]*\d{4}/g, " ");
  text = text.replace(/(?<![/\d])[1-9]\d{4}\b(?!\/|\d)/g, " ");
  text = text
    .replace(/บ้านเลขที่/g, " ")
    .replace(/หมู่ที่|หมู่\s*|ม\./g, "ม")
    .replace(/ตำบล|แขวง|ต\./g, "ต")
    .replace(/อำเภอ|เขต|อ\./g, "อ")
    .replace(/จังหวัด|จ\./g, "จ")
    .replace(/ถนน|ถ\./g, "ถ")
    .replace(/ซอย|ซ\./g, "ซ")
    .replace(/กรุงเทพมหานคร|กรุงเทพฯ|กทม\.?/g, "กรุงเทพ")
    .replace(/[^\w\u0E00-\u0E7F/]/g, "");
  return text;
}

/**
 * Sørensen–Dice character bigram similarity in [0, 1].
 */
export function diceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const bigrams = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }

  let matches = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigrams.get(bg) || 0;
    if (count > 0) {
      bigrams.set(bg, count - 1);
      matches++;
    }
  }
  return (2 * matches) / (a.length - 1 + (b.length - 1));
}

function normalizeRecordList(raw) {
  if (Array.isArray(raw)) return raw.filter((x) => x && typeof x === "object");
  if (raw && typeof raw === "object") {
    return Object.values(raw).filter((x) => x && typeof x === "object");
  }
  return [];
}

function isYouTubeChannelId(id) {
  return typeof id === "string" && YOUTUBE_CHANNEL_ID_REGEX.test(id.trim());
}

function extractAddressSignature(addressStr, explicitPostal = "") {
  const raw = String(addressStr || "").trim();
  const norm = normalizeAddressForMatch(raw);
  const postal =
    String(explicitPostal || "").replace(NON_DIGIT_REGEX, "").slice(0, 5) ||
    extractPostalCode(raw) ||
    "";
  const houseMatch = raw.match(HOUSE_NO_REGEX);
  const houseNo = houseMatch ? houseMatch[1] : "";
  return { raw, norm, postal, houseNo };
}

function compareAddresses(sigA, sigB) {
  if (!sigA?.norm || !sigB?.norm || sigA.norm.length < 12 || sigB.norm.length < 12) {
    return { type: "none", similarity: 0 };
  }
  if (sigA.norm === sigB.norm) return { type: "exact", similarity: 1 };

  const sim = diceSimilarity(sigA.norm, sigB.norm);
  const samePostal = Boolean(sigA.postal && sigB.postal && sigA.postal === sigB.postal);
  const diffPostal = Boolean(sigA.postal && sigB.postal && sigA.postal !== sigB.postal);
  const sameHouse = Boolean(sigA.houseNo && sigB.houseNo && sigA.houseNo === sigB.houseNo);

  if (
    (samePostal && sameHouse && sim >= 0.55) ||
    (!diffPostal && sim >= 0.78 && Math.min(sigA.norm.length, sigB.norm.length) >= 16)
  ) {
    return { type: "similar", similarity: sim };
  }
  if (diffPostal || sim < 0.45) {
    return { type: "conflict", similarity: sim };
  }
  return { type: "none", similarity: sim };
}

function buildBlacklistLookup(blacklist = {}) {
  const byUid = new Map();
  const byNorm = new Map();
  const byCompact = new Map();

  for (const [key, item] of Object.entries(blacklist || {})) {
    if (!item || typeof item !== "object") continue;
    const reason = String(item.reason || "อยู่ในรายชื่อแบล็กลิสต์").trim();
    const uid = String(item.channelId || item.uid || "").trim();
    if (uid) byUid.set(uid, reason);
    if (isYouTubeChannelId(key)) byUid.set(key, reason);

    const norm = normalizeName(item.normName || item.displayName || key);
    if (norm) {
      byNorm.set(norm, reason);
      byCompact.set(norm.replace(/\s+/g, ""), reason);
    }
  }
  return { byUid, byNorm, byCompact };
}

/**
 * Consolidate manowzab-v4 RTDB snapshot (address_book + delivery_customers + nicknames + blacklist)
 * into clean 1-record-per-person Master customer objects.
 */
export function buildV4MasterCustomers({
  addressBook = {},
  deliveryCustomers = {},
  nicknames = {},
  blacklist = {},
} = {}) {
  const bl = buildBlacklistLookup(blacklist);

  // Build nickname index: normNick -> [{ uid, realName }]
  const nickByNorm = new Map();
  for (const [key, entry] of Object.entries(nicknames || {})) {
    if (!entry) continue;
    const nick = String(typeof entry === "object" ? entry.nick || "" : entry).trim();
    const realName = String(typeof entry === "object" ? entry.realName || "" : "").trim();
    const norm = normalizeName(nick);
    if (!norm) continue;
    if (!nickByNorm.has(norm)) nickByNorm.set(norm, []);
    nickByNorm.get(norm).push({ key, nick, realName, isYt: isYouTubeChannelId(key) });
  }

  const byNorm = new Map();

  const ensureMaster = (rawName, normKeyHint = "") => {
    const cleanName = sanitizeCustomerId(rawName);
    const norm = normalizeName(cleanName);
    if (!cleanName || !norm || UNNAMED_LABELS.has(norm)) return null;

    if (!byNorm.has(norm)) {
      byNorm.set(norm, {
        name: cleanName,
        normName: norm,
        coreName: stripHonorificPrefix(cleanName),
        addressBookKeys: [],
        deliveryIds: [],
        youtubeIds: new Set(),
        realNames: new Set(),
        recipientName: "",
        phonesDisplay: [],
        phoneDigitsSet: new Set(),
        address: "",
        postalCode: "",
        addresses: [],
        contactChannel: "",
        paymentType: "",
        totalBookings: 0,
        specialShippingFee: null,
        updatedAt: 0,
      });
    }
    const master = byNorm.get(norm);
    if (normKeyHint && !master.addressBookKeys.includes(normKeyHint)) {
      master.addressBookKeys.push(normKeyHint);
    }
    return master;
  };

  const addPhone = (master, rawPhone) => {
    const digits = normalizePhoneDigits(rawPhone);
    if (!digits || master.phoneDigitsSet.has(digits)) return;
    master.phoneDigitsSet.add(digits);
    master.phonesDisplay.push(formatPhoneDisplay(digits));
  };

  const absorbEntry = (master, entry) => {
    if (!master || !entry || typeof entry !== "object") return;
    const addrList = normalizeRecordList(entry.addresses);
    const activeAddr =
      (entry.selectedAddressId && addrList.find((a) => a.id === entry.selectedAddressId)) ||
      addrList.find((a) => a.address && String(a.address).trim()) ||
      addrList[0] ||
      null;

    const fullAddr = String(activeAddr?.address || entry.address || "").trim();
    const recName = String(activeAddr?.recipientName || entry.recipientName || "").trim();
    const topPhone = String(activeAddr?.phone || entry.phone || "").trim();
    const postal =
      String(activeAddr?.postalCode || entry.postalCode || "").trim() ||
      extractPostalCode(fullAddr);
    const channel = String(activeAddr?.contactChannel || entry.contactChannel || "").trim();
    const payment = String(activeAddr?.paymentType || entry.paymentType || "").trim().toLowerCase();

    if (!master.address && fullAddr) {
      master.address = fullAddr;
      master.postalCode = postal || master.postalCode;
    }
    if (!master.postalCode && postal) master.postalCode = postal;
    if (!master.recipientName && recName && normalizeName(recName) !== master.normName) {
      master.recipientName = recName;
    } else if (!master.recipientName && recName) {
      master.recipientName = recName;
    }
    if (!master.contactChannel && channel) master.contactChannel = channel;
    if (!master.paymentType && (payment === "cod" || payment === "transfer")) {
      master.paymentType = payment;
    }

    addPhone(master, topPhone);
    addPhone(master, entry.phone);
    if (fullAddr) addPhone(master, extractPhoneFromText(fullAddr));

    for (const a of addrList) {
      if (a.phone) addPhone(master, a.phone);
      if (a.address) addPhone(master, extractPhoneFromText(a.address));
      const cleanAddr = String(a.address || "").trim();
      if (cleanAddr && !master.addresses.includes(cleanAddr)) {
        master.addresses.push(cleanAddr);
      }
      if (!master.recipientName && a.recipientName) {
        master.recipientName = String(a.recipientName).trim();
      }
    }
    if (fullAddr && !master.addresses.includes(fullAddr)) {
      master.addresses.unshift(fullAddr);
    }

    const bookings = Number(entry.totalBookings) || 0;
    if (bookings > master.totalBookings) master.totalBookings = bookings;

    const fee = Number(entry.specialShippingFee ?? activeAddr?.specialShippingFee);
    if (Number.isFinite(fee) && fee > 0 && master.specialShippingFee === null) {
      master.specialShippingFee = fee;
    }

    const upd = Number(entry.updatedAt) || 0;
    if (upd > master.updatedAt) master.updatedAt = upd;
  };

  // 1. Address book (highest fidelity for contact info)
  for (const [bookKey, book] of Object.entries(addressBook || {})) {
    if (!book || typeof book !== "object") continue;
    const master = ensureMaster(book.name || bookKey, bookKey);
    if (!master) continue;
    absorbEntry(master, book);
  }

  // 2. Delivery customers (adds YouTube IDs, totalBookings, and any customers not yet in address_book)
  for (const [delivId, cust] of Object.entries(deliveryCustomers || {})) {
    if (!cust || typeof cust !== "object") continue;
    const master = ensureMaster(cust.name || cust.displayName || "");
    if (!master) continue;
    if (!master.deliveryIds.includes(delivId)) master.deliveryIds.push(delivId);
    if (isYouTubeChannelId(delivId)) master.youtubeIds.add(delivId);
    if (cust.uid && isYouTubeChannelId(cust.uid)) master.youtubeIds.add(cust.uid);
    absorbEntry(master, cust);
  }

  // 3. Finalize each master record with nickname links, aliases, and blacklist status
  const results = [];
  for (const master of byNorm.values()) {
    const nickLinks = nickByNorm.get(master.normName) || [];
    for (const nl of nickLinks) {
      if (nl.isYt) master.youtubeIds.add(nl.key);
      if (nl.realName) master.realNames.add(nl.realName);
    }

    const youtubeIds = Array.from(master.youtubeIds);
    const realNames = Array.from(master.realNames);
    const ambiguousName = youtubeIds.length > 1;

    const aliasesSet = new Set();
    if (master.recipientName && normalizeName(master.recipientName) !== master.normName) {
      aliasesSet.add(master.recipientName);
    }
    for (const rn of realNames) {
      if (rn && normalizeName(rn) !== master.normName) aliasesSet.add(rn);
    }

    // Check blacklist by YouTube ID or name
    let blacklistReason = "";
    for (const ytId of youtubeIds) {
      if (bl.byUid.has(ytId)) {
        blacklistReason = bl.byUid.get(ytId);
        break;
      }
    }
    if (!blacklistReason && bl.byNorm.has(master.normName)) {
      blacklistReason = bl.byNorm.get(master.normName);
    }
    if (!blacklistReason && bl.byCompact.has(master.normName.replace(/\s+/g, ""))) {
      blacklistReason = bl.byCompact.get(master.normName.replace(/\s+/g, ""));
    }

    const normRecipient = normalizeRecipientForMatch(master.recipientName);
    const isFullRecipient =
      normRecipient.length >= 6 && normRecipient.split(/\s+/).length >= 2;

    const v4Key =
      youtubeIds.length === 1
        ? `yt:${youtubeIds[0]}`
        : master.addressBookKeys[0]
          ? `book:${master.addressBookKeys[0]}`
          : master.deliveryIds[0]
            ? `deliv:${master.deliveryIds[0]}`
            : `name:${master.normName}`;

    results.push({
      v4Key,
      name: master.name,
      normName: master.normName,
      coreName: master.coreName,
      recipientName: master.recipientName,
      normRecipient,
      isFullRecipient,
      primaryPhone: master.phonesDisplay[0] || "",
      phones: master.phonesDisplay,
      phoneDigits: Array.from(master.phoneDigitsSet),
      address: master.address,
      addresses: master.addresses,
      postalCode: master.postalCode,
      addressSignature: extractAddressSignature(master.address, master.postalCode),
      contactChannel: master.contactChannel,
      paymentType: master.paymentType,
      youtubeIds,
      realNames,
      aliases: Array.from(aliasesSet),
      totalBookings: master.totalBookings,
      specialShippingFee: master.specialShippingFee,
      isSpecialArea: master.specialShippingFee !== null && master.specialShippingFee > 0,
      isBlacklisted: Boolean(blacklistReason),
      blacklistReason,
      ambiguousName,
      updatedAt: master.updatedAt,
    });
  }

  return results.sort((a, b) => a.name.localeCompare(b.name, "th"));
}

/**
 * Compute human-readable field diffs between a SalesPilot customer and a v4 Master.
 * @param {Object|null} spCustomer
 * @param {Object} v4Master
 * @param {'fill_empty'|'prefer_v4'} mode
 * @returns {Array<{ field: string, label: string, before: string, after: string }>}
 */
export function computeCustomerFieldDiffs(spCustomer, v4Master, mode = "fill_empty") {
  const diffs = [];
  const sp = spCustomer || {};
  const spPhone = String(sp.phoneNumber || "").trim();
  const spPhoneDigits = normalizePhoneDigits(spPhone);
  const v4Phone = v4Master.primaryPhone || "";
  const v4PhoneDigits = normalizePhoneDigits(v4Phone);

  if (v4Phone) {
    if (!spPhone) {
      diffs.push({ field: "phoneNumber", label: "เบอร์โทร", before: "ว่าง", after: v4Phone });
    } else if (mode === "prefer_v4" && v4PhoneDigits && spPhoneDigits !== v4PhoneDigits) {
      diffs.push({ field: "phoneNumber", label: "เบอร์โทร", before: spPhone, after: v4Phone });
    }
  }

  const spAddr = String(sp.address || "").trim();
  const v4Addr = String(v4Master.address || "").trim();
  if (v4Addr) {
    if (!spAddr) {
      diffs.push({ field: "address", label: "ที่อยู่", before: "ว่าง", after: v4Addr });
    } else if (
      mode === "prefer_v4" &&
      normalizeAddressForMatch(spAddr) !== normalizeAddressForMatch(v4Addr)
    ) {
      diffs.push({ field: "address", label: "ที่อยู่", before: spAddr, after: v4Addr });
    }
  }

  const spRecipient = String(sp.recipientName || "").trim();
  if (v4Master.recipientName && v4Master.recipientName !== spRecipient) {
    diffs.push({
      field: "recipientName",
      label: "ชื่อผู้รับพัสดุ",
      before: spRecipient || "ว่าง",
      after: v4Master.recipientName,
    });
  }

  const spChannel = String(sp.contactChannel || "").trim();
  if (v4Master.contactChannel && v4Master.contactChannel !== spChannel) {
    diffs.push({
      field: "contactChannel",
      label: "ช่องทางติดต่อ",
      before: spChannel || "ว่าง",
      after: v4Master.contactChannel,
    });
  }

  const spPay = String(sp.paymentType || "").trim();
  if (v4Master.paymentType && v4Master.paymentType !== spPay) {
    diffs.push({
      field: "paymentType",
      label: "วิธีชำระประจำ",
      before: spPay || "ว่าง",
      after: v4Master.paymentType === "cod" ? "COD" : "โอนเงิน",
    });
  }

  if (Boolean(sp.isBlacklisted) !== Boolean(v4Master.isBlacklisted)) {
    diffs.push({
      field: "isBlacklisted",
      label: "สถานะแบล็กลิสต์",
      before: sp.isBlacklisted ? "ติดแบล็กลิสต์" : "ปกติ",
      after: v4Master.isBlacklisted ? `ติดแบล็กลิสต์ (${v4Master.blacklistReason})` : "ปกติ",
    });
  }

  if (Boolean(sp.isSpecialArea) !== Boolean(v4Master.isSpecialArea)) {
    diffs.push({
      field: "isSpecialArea",
      label: "พื้นที่พิเศษ Flash",
      before: sp.isSpecialArea ? "พื้นที่พิเศษ" : "ปกติ",
      after: v4Master.isSpecialArea ? `พื้นที่พิเศษ (+${v4Master.specialShippingFee}฿)` : "ปกติ",
    });
  }

  return diffs;
}

/**
 * Compute a deterministic fingerprint of a customer pair's conflict-relevant fields.
 * Used to remember that the user already reviewed & approved a conflict resolution
 * (e.g. ambiguous YouTube IDs or keeping SalesPilot's existing phone/address),
 * while automatically re-flagging if either side's phone/address changes later.
 */
export function buildConflictSignature(spCustomer, v4Master) {
  const sp = spCustomer || {};
  const v4 = v4Master || {};
  const spPhone = normalizePhoneDigits(sp.phoneNumber);
  const spAddr = normalizeAddressForMatch(sp.address);
  const v4Phone = normalizePhoneDigits(v4.primaryPhone);
  const v4Addr = normalizeAddressForMatch(v4.address);
  return `${v4.v4Key || ""}|${spPhone}|${spAddr}|${v4Phone}|${v4Addr}|${v4.ambiguousName ? "amb" : "ok"}`;
}

/**
 * Build Firestore patch payload for syncing a SalesPilot customer from a v4 Master.
 */
export function buildCustomerSyncPatch(spCustomer, v4Master, mode = "fill_empty", extraAliases = []) {
  const sp = spCustomer || {};
  const spPhone = String(sp.phoneNumber || "").trim();
  const spAddr = String(sp.address || "").trim();

  const nextPhone =
    mode === "prefer_v4"
      ? v4Master.primaryPhone || spPhone
      : spPhone || v4Master.primaryPhone || "";

  const nextAddress =
    mode === "prefer_v4"
      ? v4Master.address || spAddr
      : spAddr || v4Master.address || "";

  // Collect deduplicated phones
  const phoneMap = new Map();
  for (const p of [nextPhone, ...(sp.phones || []), ...(v4Master.phones || []), spPhone]) {
    const digits = normalizePhoneDigits(p);
    if (digits && !phoneMap.has(digits)) {
      phoneMap.set(digits, formatPhoneDisplay(digits));
    }
  }

  // Collect deduplicated aliases (excluding the canonical master name itself)
  const targetNorm = normalizeName(v4Master.name);
  const aliasMap = new Map();
  for (const a of [
    ...(sp.aliases || []),
    ...(v4Master.aliases || []),
    v4Master.recipientName,
    ...(extraAliases || []),
  ]) {
    const clean = String(a || "").trim();
    const norm = normalizeName(clean);
    if (clean && norm && norm !== targetNorm && !aliasMap.has(norm)) {
      aliasMap.set(norm, clean);
    }
  }

  const reviewedConflictSig = buildConflictSignature(
    { phoneNumber: nextPhone, address: nextAddress },
    v4Master
  );

  return {
    name: v4Master.name,
    phoneNumber: nextPhone,
    address: nextAddress,
    phones: Array.from(phoneMap.values()),
    recipientName: v4Master.recipientName || sp.recipientName || "",
    aliases: Array.from(aliasMap.values()),
    contactChannel: v4Master.contactChannel || sp.contactChannel || "",
    paymentType: v4Master.paymentType || sp.paymentType || "",
    isBlacklisted: Boolean(v4Master.isBlacklisted),
    blacklistReason: v4Master.isBlacklisted ? v4Master.blacklistReason || "" : "",
    isSpecialArea: Boolean(v4Master.isSpecialArea),
    specialShippingFee: v4Master.isSpecialArea ? v4Master.specialShippingFee : null,
    v4MasterKey: v4Master.v4Key,
    v4YoutubeId: v4Master.youtubeIds?.length === 1 ? v4Master.youtubeIds[0] : "",
    v4ReviewedConflictSig: reviewedConflictSig,
  };
}

/**
 * Analyze SalesPilot customers + sales against manowzab-v4 Master customers.
 * Pure Read-Only Dry-Run: categorizes every record into clear review buckets.
 */
export function analyzeCustomerSync({
  v4Masters = [],
  salesPilotCustomers = [],
  salesList = [],
  currentYear = new Date().getFullYear(),
} = {}) {
  // 1. Aggregate sales stats per SalesPilot customer name
  const salesStatsMap = new Map();
  for (const sale of salesList || []) {
    const cleanName = sanitizeCustomerId(sale?.customerName);
    const norm = normalizeName(cleanName);
    if (!cleanName || !norm || UNNAMED_LABELS.has(norm)) continue;

    const amt = Number.isFinite(Number(sale?.amount)) && Number(sale.amount) > 0 ? Number(sale.amount) : 0;
    const d = toDate(sale?.dateTime || sale?.date);
    const isCurrentYear = d ? d.getFullYear() === Number(currentYear) : false;

    let st = salesStatsMap.get(cleanName);
    if (!st) {
      st = {
        totalOrders: 0,
        totalAmount: 0,
        yearOrders: 0,
        yearAmount: 0,
        lastPurchaseDate: null,
        salePhone: "",
      };
      salesStatsMap.set(cleanName, st);
    }
    st.totalOrders += 1;
    st.totalAmount += amt;
    if (isCurrentYear) {
      st.yearOrders += 1;
      st.yearAmount += amt;
    }
    if (d && (!st.lastPurchaseDate || d > st.lastPurchaseDate)) {
      st.lastPurchaseDate = d;
    }
    if (!st.salePhone && sale?.phoneNumber) {
      st.salePhone = String(sale.phoneNumber).trim();
    }
  }

  // 2. Build unified SalesPilot customer pool (existing docs + virtual buyers present only in sales)
  const spMap = new Map();
  for (const c of salesPilotCustomers || []) {
    const cleanName = sanitizeCustomerId(c?.name || c?.id);
    if (!cleanName || UNNAMED_LABELS.has(normalizeName(cleanName))) continue;
    const st = salesStatsMap.get(cleanName) || {
      totalOrders: 0,
      totalAmount: 0,
      yearOrders: 0,
      yearAmount: 0,
      lastPurchaseDate: null,
      salePhone: "",
    };
    const phone = String(c.phoneNumber || st.salePhone || "").trim();
    const addr = String(c.address || "").trim();
    spMap.set(cleanName, {
      ...c,
      id: c.id || cleanName,
      name: cleanName,
      normName: normalizeName(cleanName),
      coreName: stripHonorificPrefix(cleanName),
      phoneNumber: phone,
      phoneDigits: normalizePhoneDigits(phone),
      address: addr,
      addressSignature: extractAddressSignature(addr),
      missingProfileDoc: false,
      salesStats: st,
    });
  }

  for (const [cleanName, st] of salesStatsMap.entries()) {
    if (spMap.has(cleanName)) continue;
    const phone = st.salePhone || "";
    spMap.set(cleanName, {
      id: cleanName,
      name: cleanName,
      normName: normalizeName(cleanName),
      coreName: stripHonorificPrefix(cleanName),
      phoneNumber: phone,
      phoneDigits: normalizePhoneDigits(phone),
      address: "",
      addressSignature: extractAddressSignature(""),
      note: "",
      missingProfileDoc: true,
      salesStats: st,
    });
  }

  // 3. Index v4Masters for fast, unambiguous lookup
  const v4ByKey = new Map();
  const v4ByYtId = new Map();
  const v4ByNormName = new Map();
  const v4ByPhone = new Map(); // digits -> Array<v4Master>
  const v4ByRecipient = new Map(); // normRecipient -> Array<v4Master>
  const v4ByCoreName = new Map(); // coreName -> Array<v4Master>

  const pushIndex = (map, key, val) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(val);
  };

  for (const v4 of v4Masters || []) {
    v4ByKey.set(v4.v4Key, v4);
    for (const ytId of v4.youtubeIds || []) v4ByYtId.set(ytId, v4);
    v4ByNormName.set(v4.normName, v4);
    for (const digits of v4.phoneDigits || []) pushIndex(v4ByPhone, digits, v4);
    if (v4.isFullRecipient) pushIndex(v4ByRecipient, v4.normRecipient, v4);
    if (v4.coreName && v4.coreName.length >= 2) pushIndex(v4ByCoreName, v4.coreName, v4);
  }

  const readyEnrich = [];
  const readyMerge = [];
  const review = [];
  const conflicts = [];
  const unmatchedSP = [];
  const alreadySynced = [];

  for (const sp of spMap.values()) {
    // --- Priority 1: Already linked via v4MasterKey / v4YoutubeId or Exact Name Match ---
    let exactV4 = null;
    const reasons = [];

    if (sp.v4YoutubeId && v4ByYtId.has(sp.v4YoutubeId)) {
      exactV4 = v4ByYtId.get(sp.v4YoutubeId);
      reasons.push("linked_v4");
    } else if (sp.v4MasterKey && v4ByKey.has(sp.v4MasterKey)) {
      exactV4 = v4ByKey.get(sp.v4MasterKey);
      reasons.push("linked_v4");
    } else if (v4ByNormName.has(sp.normName)) {
      exactV4 = v4ByNormName.get(sp.normName);
      reasons.push("same_name");
    }

    if (exactV4) {
      const isSameDocName = sp.name === exactV4.name;
      const phoneConflict = Boolean(
        sp.phoneDigits &&
          exactV4.phoneDigits.length > 0 &&
          !exactV4.phoneDigits.includes(sp.phoneDigits)
      );
      const addrCheck = compareAddresses(sp.addressSignature, exactV4.addressSignature);
      const addrConflict = addrCheck.type === "conflict";

      if (sp.phoneDigits && exactV4.phoneDigits.includes(sp.phoneDigits)) {
        reasons.push("same_phone");
      }
      if (addrCheck.type === "exact") reasons.push("same_address");
      else if (addrCheck.type === "similar") reasons.push("similar_address");

      const diffs = computeCustomerFieldDiffs(sp, exactV4, "fill_empty");
      const conflictSig = buildConflictSignature(sp, exactV4);
      const conflictAlreadyReviewed = Boolean(
        isSameDocName &&
          !sp.missingProfileDoc &&
          sp.v4MasterKey === exactV4.v4Key &&
          (sp.v4ReviewedConflictSig === conflictSig ||
            (exactV4.ambiguousName && !phoneConflict && !addrConflict && diffs.length === 0))
      );

      if ((exactV4.ambiguousName || phoneConflict || addrConflict) && !conflictAlreadyReviewed) {
        const conflictReasons = [...reasons];
        if (exactV4.ambiguousName) conflictReasons.push("ambiguous_v4");
        if (phoneConflict) conflictReasons.push("diff_phone");
        if (addrConflict) conflictReasons.push("diff_address");

        conflicts.push({
          id: `conflict:${sp.name}`,
          category: "conflicts",
          action: isSameDocName ? "enrich" : "merge",
          spCustomer: sp,
          v4Master: exactV4,
          reasons: conflictReasons,
          diffsFillEmpty: diffs,
          diffsPreferV4: computeCustomerFieldDiffs(sp, exactV4, "prefer_v4"),
          defaultSelected: false,
          defaultResolution: "skip",
        });
        continue;
      }

      if (!isSameDocName) {
        readyMerge.push({
          id: `merge:${sp.name}`,
          category: "readyMerge",
          action: "merge",
          spCustomer: sp,
          v4Master: exactV4,
          reasons,
          diffs,
          defaultSelected: false,
        });
      } else if (diffs.length === 0 && !sp.missingProfileDoc && sp.v4MasterKey === exactV4.v4Key) {
        alreadySynced.push({ spCustomer: sp, v4Master: exactV4 });
      } else {
        readyEnrich.push({
          id: `enrich:${sp.name}`,
          category: "readyEnrich",
          action: "enrich",
          spCustomer: sp,
          v4Master: exactV4,
          reasons,
          diffs,
          defaultSelected: true,
        });
      }
      continue;
    }

    // --- Priority 2: Strong Different-Name Match (Exact Unique Phone -> Merge Recommendation) ---
    if (sp.phoneDigits) {
      const phoneMatches = v4ByPhone.get(sp.phoneDigits) || [];
      if (phoneMatches.length === 1 && !phoneMatches[0].ambiguousName) {
        const targetV4 = phoneMatches[0];
        const addrCheck = compareAddresses(sp.addressSignature, targetV4.addressSignature);
        const mergeReasons = ["same_phone"];
        if (
          targetV4.isFullRecipient &&
          normalizeRecipientForMatch(sp.name) === targetV4.normRecipient
        ) {
          mergeReasons.push("same_recipient");
        }
        if (addrCheck.type === "exact") mergeReasons.push("same_address");
        else if (addrCheck.type === "similar") mergeReasons.push("similar_address");

        if (addrCheck.type === "conflict") {
          conflicts.push({
            id: `conflict:${sp.name}`,
            category: "conflicts",
            action: "merge",
            spCustomer: sp,
            v4Master: targetV4,
            reasons: [...mergeReasons, "diff_address"],
            diffsFillEmpty: computeCustomerFieldDiffs(sp, targetV4, "fill_empty"),
            diffsPreferV4: computeCustomerFieldDiffs(sp, targetV4, "prefer_v4"),
            defaultSelected: false,
            defaultResolution: "skip",
          });
        } else {
          readyMerge.push({
            id: `merge:${sp.name}`,
            category: "readyMerge",
            action: "merge",
            spCustomer: sp,
            v4Master: targetV4,
            reasons: mergeReasons,
            diffs: computeCustomerFieldDiffs(sp, targetV4, "fill_empty"),
            defaultSelected: false,
          });
        }
        continue;
      }
    }

    // --- Priority 3: Exact Full Recipient Name Match (COD real name <-> v4 recipientName) ---
    const spNormRec = normalizeRecipientForMatch(sp.name);
    const spIsFullRec = spNormRec.length >= 6 && spNormRec.split(/\s+/).length >= 2;
    if (spIsFullRec) {
      const recMatches = v4ByRecipient.get(spNormRec) || [];
      if (recMatches.length === 1 && !recMatches[0].ambiguousName) {
        const targetV4 = recMatches[0];
        const phoneConflict = Boolean(
          sp.phoneDigits &&
            targetV4.phoneDigits.length > 0 &&
            !targetV4.phoneDigits.includes(sp.phoneDigits)
        );
        const addrCheck = compareAddresses(sp.addressSignature, targetV4.addressSignature);

        if (phoneConflict || addrCheck.type === "conflict") {
          const cReasons = ["same_recipient"];
          if (phoneConflict) cReasons.push("diff_phone");
          if (addrCheck.type === "conflict") cReasons.push("diff_address");
          conflicts.push({
            id: `conflict:${sp.name}`,
            category: "conflicts",
            action: "merge",
            spCustomer: sp,
            v4Master: targetV4,
            reasons: cReasons,
            diffsFillEmpty: computeCustomerFieldDiffs(sp, targetV4, "fill_empty"),
            diffsPreferV4: computeCustomerFieldDiffs(sp, targetV4, "prefer_v4"),
            defaultSelected: false,
            defaultResolution: "skip",
          });
        } else {
          const recReasons = ["same_recipient"];
          if (addrCheck.type === "exact") recReasons.push("same_address");
          else if (addrCheck.type === "similar") recReasons.push("similar_address");

          // If address also matches, strong merge; otherwise Needs Review so owner confirms!
          if (addrCheck.type === "exact" || addrCheck.type === "similar") {
            readyMerge.push({
              id: `merge:${sp.name}`,
              category: "readyMerge",
              action: "merge",
              spCustomer: sp,
              v4Master: targetV4,
              reasons: recReasons,
              diffs: computeCustomerFieldDiffs(sp, targetV4, "fill_empty"),
              defaultSelected: false,
            });
          } else {
            review.push({
              id: `review:${sp.name}`,
              category: "review",
              action: "merge",
              spCustomer: sp,
              v4Master: targetV4,
              reasons: recReasons,
              diffs: computeCustomerFieldDiffs(sp, targetV4, "fill_empty"),
              defaultSelected: false,
            });
          }
        }
        continue;
      }
    }

    // --- Priority 4: Honorific-stripped Core Name Match (e.g. "คุณกุ้ง" vs "พี่กุ้ง") ---
    let reviewCandidate = null;
    const reviewReasons = [];

    if (sp.coreName && sp.coreName.length >= 2) {
      const coreMatches = (v4ByCoreName.get(sp.coreName) || []).filter((v4) => {
        const phoneConflict = Boolean(
          sp.phoneDigits &&
            v4.phoneDigits.length > 0 &&
            !v4.phoneDigits.includes(sp.phoneDigits)
        );
        const addrCheck = compareAddresses(sp.addressSignature, v4.addressSignature);
        return !phoneConflict && addrCheck.type !== "conflict";
      });
      if (coreMatches.length === 1) {
        reviewCandidate = coreMatches[0];
        reviewReasons.push("same_core_name");
      }
    }

    // --- Priority 5: Strong Address Similarity (>= 0.78) without phone conflict ---
    if (!reviewCandidate && sp.addressSignature.norm.length >= 16) {
      let bestSim = 0;
      let bestV4 = null;
      for (const v4 of v4Masters || []) {
        const phoneConflict = Boolean(
          sp.phoneDigits &&
            v4.phoneDigits.length > 0 &&
            !v4.phoneDigits.includes(sp.phoneDigits)
        );
        if (phoneConflict) continue;
        const addrCheck = compareAddresses(sp.addressSignature, v4.addressSignature);
        if ((addrCheck.type === "exact" || addrCheck.type === "similar") && addrCheck.similarity > bestSim) {
          bestSim = addrCheck.similarity;
          bestV4 = v4;
        }
      }
      if (bestV4) {
        reviewCandidate = bestV4;
        reviewReasons.push(bestSim >= 0.99 ? "same_address" : "similar_address");
      }
    }

    if (reviewCandidate) {
      review.push({
        id: `review:${sp.name}`,
        category: "review",
        action: "merge",
        spCustomer: sp,
        v4Master: reviewCandidate,
        reasons: reviewReasons,
        diffs: computeCustomerFieldDiffs(sp, reviewCandidate, "fill_empty"),
        defaultSelected: false,
      });
      continue;
    }

    // --- Priority 6: Unmatched in manowzab-v4 ---
    unmatchedSP.push({
      id: `unmatched:${sp.name}`,
      category: "unmatchedSP",
      action: "none",
      spCustomer: sp,
      v4Master: null,
      reasons: [],
      diffs: [],
      defaultSelected: false,
    });
  }

  // 4. Identify new customers present in manowzab-v4 but not yet in SalesPilot
  // Compute matchedV4Keys once across EVERY matched bucket so no branch can ever leak duplicates into newFromV4
  const matchedV4Keys = new Set();
  for (const list of [readyEnrich, readyMerge, review, conflicts, alreadySynced]) {
    for (const entry of list) {
      if (entry.v4Master?.v4Key) matchedV4Keys.add(entry.v4Master.v4Key);
    }
  }
  const spNormSet = new Set(Array.from(spMap.values()).map((c) => c.normName));
  const newFromV4 = [];
  for (const v4 of v4Masters || []) {
    if (spNormSet.has(v4.normName) || matchedV4Keys.has(v4.v4Key)) continue;
    newFromV4.push({
      id: `new:${v4.v4Key}`,
      category: "newFromV4",
      action: "create",
      spCustomer: null,
      v4Master: v4,
      reasons: [],
      diffs: computeCustomerFieldDiffs(null, v4, "prefer_v4"),
      defaultSelected: false,
    });
  }

  // Sort lists for the easiest human review (active buyers & higher spend first!)
  const bySalesDesc = (a, b) => {
    const aAmt = a.spCustomer?.salesStats?.totalAmount || 0;
    const bAmt = b.spCustomer?.salesStats?.totalAmount || 0;
    if (bAmt !== aAmt) return bAmt - aAmt;
    return (a.spCustomer?.name || "").localeCompare(b.spCustomer?.name || "", "th");
  };

  readyEnrich.sort(bySalesDesc);
  readyMerge.sort(bySalesDesc);
  review.sort(bySalesDesc);
  conflicts.sort(bySalesDesc);
  unmatchedSP.sort(bySalesDesc);
  newFromV4.sort((a, b) => {
    const aScore = (a.v4Master.primaryPhone ? 100 : 0) + (a.v4Master.totalBookings || 0);
    const bScore = (b.v4Master.primaryPhone ? 100 : 0) + (b.v4Master.totalBookings || 0);
    if (bScore !== aScore) return bScore - aScore;
    return a.v4Master.name.localeCompare(b.v4Master.name, "th");
  });

  return {
    readyEnrich,
    readyMerge,
    review,
    conflicts,
    newFromV4,
    unmatchedSP,
    alreadySynced,
    summary: {
      totalV4Masters: v4Masters.length,
      totalSPCustomers: spMap.size,
      readyEnrichCount: readyEnrich.length,
      readyMergeCount: readyMerge.length,
      reviewCount: review.length,
      conflictCount: conflicts.length,
      newFromV4Count: newFromV4.length,
      unmatchedSPCount: unmatchedSP.length,
      alreadySyncedCount: alreadySynced.length,
    },
  };
}

/**
 * Build fast lookup index for SalesPilot customers (supports name, recipientName, aliases, and phone).
 * Used in Phase 2 for TransferView Autocomplete and ImportCODView auto-mapping.
 */
export function buildCustomerLookupIndex(spCustomers = []) {
  const byNormName = new Map();
  const byPhone = new Map();
  const byRecipient = new Map();
  const byAlias = new Map();

  const push = (map, key, val) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    const arr = map.get(key);
    if (!arr.includes(val)) arr.push(val);
  };

  for (const c of spCustomers || []) {
    const name = sanitizeCustomerId(c?.name || c?.id);
    if (!name) continue;
    const norm = normalizeName(name);
    byNormName.set(norm, c);

    const phones = [c.phoneNumber, ...(c.phones || [])];
    for (const p of phones) {
      const digits = normalizePhoneDigits(p);
      if (digits) push(byPhone, digits, c);
    }

    if (c.recipientName) {
      const normRec = normalizeRecipientForMatch(c.recipientName);
      if (normRec.length >= 6 && normRec.split(/\s+/).length >= 2) {
        push(byRecipient, normRec, c);
      }
    }

    for (const alias of c.aliases || []) {
      const normA = normalizeName(alias);
      if (normA) push(byAlias, normA, c);
    }
  }

  return { byNormName, byPhone, byRecipient, byAlias };
}

/**
 * Match a COD Excel import row against existing SalesPilot canonical customers.
 * Returns { matched, canonicalName, reason } if an unambiguous canonical master is found.
 */
export function matchCODRowToCustomer(codRow, lookupIndex) {
  if (!codRow || !lookupIndex) return { matched: false };
  const rawName = sanitizeCustomerId(codRow.customerName);
  const norm = normalizeName(rawName);
  if (!rawName || !norm) return { matched: false };

  // Already matches an exact canonical customer name
  if (lookupIndex.byNormName.has(norm)) {
    const exact = lookupIndex.byNormName.get(norm);
    return {
      matched: exact.name !== rawName,
      canonicalName: exact.name,
      reason: "ชื่อตรงกัน",
    };
  }

  // 1. Check exact unique phone match
  const digits = normalizePhoneDigits(codRow.phoneNumber);
  if (digits) {
    const phoneHits = lookupIndex.byPhone.get(digits) || [];
    if (phoneHits.length === 1) {
      return {
        matched: true,
        canonicalName: phoneHits[0].name,
        reason: "เบอร์โทรตรงกับลูกค้าหลัก",
      };
    }
  }

  // 2. Check exact alias match
  const aliasHits = lookupIndex.byAlias.get(norm) || [];
  if (aliasHits.length === 1) {
    const hit = aliasHits[0];
    const hitPhones = [hit.phoneNumber, ...(hit.phones || [])]
      .map(normalizePhoneDigits)
      .filter(Boolean);
    if (!digits || hitPhones.length === 0 || hitPhones.includes(digits)) {
      return {
        matched: true,
        canonicalName: hit.name,
        reason: "ตรงกับชื่อเดิม/ชื่อผู้รับ",
      };
    }
  }

  // 3. Check exact recipientName match
  const normRec = normalizeRecipientForMatch(rawName);
  if (normRec.length >= 6 && normRec.split(/\s+/).length >= 2) {
    const recHits = lookupIndex.byRecipient.get(normRec) || [];
    if (recHits.length === 1) {
      const hit = recHits[0];
      const hitPhones = [hit.phoneNumber, ...(hit.phones || [])]
        .map(normalizePhoneDigits)
        .filter(Boolean);
      if (!digits || hitPhones.length === 0 || hitPhones.includes(digits)) {
        return {
          matched: true,
          canonicalName: hit.name,
          reason: "ตรงกับชื่อผู้รับใน v4",
        };
      }
    }
  }

  return { matched: false };
}

/**
 * Search SalesPilot customer list by name, recipientName, aliases, or phone digits.
 */
export function searchCustomersSmart(customers = [], queryText = "", maxResults = 15) {
  const q = String(queryText || "").trim().toLowerCase();
  if (!q) return [];
  const qDigits = q.replace(NON_DIGIT_REGEX, "");

  const scored = [];
  for (const c of customers || []) {
    const name = String(c?.name || c?.id || "");
    const nameLower = name.toLowerCase();
    const recLower = String(c?.recipientName || "").toLowerCase();
    const aliases = (c?.aliases || []).map((a) => String(a || "").toLowerCase());
    const phones = [c?.phoneNumber, ...(c?.phones || [])]
      .map((p) => String(p || "").replace(NON_DIGIT_REGEX, ""))
      .filter(Boolean);

    let score = 0;
    let matchedVia = "";

    if (nameLower === q) {
      score = 100;
    } else if (nameLower.startsWith(q)) {
      score = 85;
    } else if (nameLower.includes(q)) {
      score = 70;
    } else if (recLower && recLower.includes(q)) {
      score = 65;
      matchedVia = `ผู้รับ: ${c.recipientName}`;
    } else if (aliases.some((a) => a.includes(q))) {
      score = 60;
      const found = (c.aliases || []).find((a) => String(a || "").toLowerCase().includes(q));
      matchedVia = `ชื่อเดิม: ${found}`;
    } else if (qDigits.length >= 3 && phones.some((p) => p.includes(qDigits))) {
      score = 55;
      matchedVia = `เบอร์โทรตรงกัน`;
    }

    if (score > 0) {
      scored.push({ customer: c, score, matchedVia });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.customer.name || "").localeCompare(b.customer.name || "", "th");
  });

  return scored.slice(0, maxResults).map((s) => ({
    ...s.customer,
    _matchedVia: s.matchedVia,
  }));
}

/**
 * Deduplicate and safely order approved sync operations:
 * 1. Always execute `merge` -> `enrich` -> `create`.
 * 2. Suppress any `create` op whose targetName is already covered by a `merge` or `enrich` op
 *    (prevents overwriting freshly merged aliases/phones).
 * 3. Deduplicate repeated `create` ops for the same targetName.
 */
export function dedupeSyncOperations(operations = []) {
  const merges = [];
  const enriches = [];
  const creates = [];
  const handledTargets = new Set();
  const seenCreateTargets = new Set();

  for (const op of operations || []) {
    if (!op) continue;
    const targetName = sanitizeCustomerId(op.v4Master?.name || op.targetName);
    if (!targetName) continue;

    if (op.type === "merge") {
      merges.push(op);
      handledTargets.add(targetName);
    } else if (op.type === "enrich") {
      enriches.push(op);
      handledTargets.add(targetName);
    } else if (op.type === "create") {
      creates.push({ op, targetName });
    }
  }

  const safeCreates = [];
  for (const { op, targetName } of creates) {
    if (handledTargets.has(targetName) || seenCreateTargets.has(targetName)) continue;
    seenCreateTargets.add(targetName);
    safeCreates.push(op);
  }

  return [...merges, ...enriches, ...safeCreates];
}
