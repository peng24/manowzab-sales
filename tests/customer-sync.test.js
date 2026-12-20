import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizePhoneDigits,
  formatPhoneDisplay,
  stripHonorificPrefix,
  buildV4MasterCustomers,
  computeCustomerFieldDiffs,
  buildCustomerSyncPatch,
  analyzeCustomerSync,
  buildCustomerLookupIndex,
  matchCODRowToCustomer,
  searchCustomersSmart,
} from "../src/utils/customerSyncUtils.js";
import { aggregateYearlyCustomers, buildRaffleTickets } from "../src/utils/luckyDrawUtils.js";

test("phone normalization and Thai honorific stripping handle edge cases cleanly", () => {
  assert.equal(normalizePhoneDigits("+66 81-234-5678"), "0812345678");
  assert.equal(normalizePhoneDigits("0000000000"), "");
  assert.equal(normalizePhoneDigits("0111111111"), "");
  assert.equal(formatPhoneDisplay("0812345678"), "081-234-5678");
  assert.equal(stripHonorificPrefix("คุณ พี่กุ้ง"), "กุ้ง");
  assert.equal(stripHonorificPrefix("นางสาว กนกวรรณ ใจดี"), "กนกวรรณ ใจดี");
});

test("buildV4MasterCustomers consolidates address_book, delivery_customers, nicknames, and blacklist", () => {
  const masters = buildV4MasterCustomers({
    addressBook: {
      พี่กุ้ง: {
        name: "พี่กุ้ง",
        recipientName: "กนกวรรณ ใจดี",
        phone: "0812345678",
        address: "12/3 ถ.สุขุมวิท กทม. 10110",
        contactChannel: "LINE",
        paymentType: "transfer",
      },
      เกรียนคีย์บอร์ด: {
        name: "เกรียนคีย์บอร์ด",
        phone: "0899998888",
      },
    },
    deliveryCustomers: {
      UC1234567890123456789012: {
        name: "พี่กุ้ง",
        totalBookings: 12,
        specialShippingFee: 50,
      },
    },
    nicknames: {
      UC1234567890123456789012: {
        nick: "พี่กุ้ง",
        realName: "Kung Official",
      },
    },
    blacklist: {
      เกรียนคีย์บอร์ด: {
        displayName: "เกรียนคีย์บอร์ด",
        normName: "เกรียนคีย์บอร์ด",
        reason: "CF แล้วไม่โอน",
      },
    },
  });

  assert.equal(masters.length, 2);
  const kung = masters.find((m) => m.name === "พี่กุ้ง");
  assert.equal(kung.v4Key, "yt:UC1234567890123456789012");
  assert.equal(kung.primaryPhone, "081-234-5678");
  assert.equal(kung.recipientName, "กนกวรรณ ใจดี");
  assert.equal(kung.contactChannel, "LINE");
  assert.equal(kung.paymentType, "transfer");
  assert.equal(kung.totalBookings, 12);
  assert.equal(kung.isSpecialArea, true);
  assert.ok(kung.aliases.includes("กนกวรรณ ใจดี"));
  assert.ok(kung.aliases.includes("Kung Official"));
  assert.equal(kung.isBlacklisted, false);

  const banned = masters.find((m) => m.name === "เกรียนคีย์บอร์ด");
  assert.equal(banned.isBlacklisted, true);
  assert.equal(banned.blacklistReason, "CF แล้วไม่โอน");
});

test("analyzeCustomerSync accurately classifies readyEnrich, readyMerge, review, conflicts, newFromV4, and unmatchedSP", () => {
  const v4Masters = buildV4MasterCustomers({
    addressBook: {
      พี่กุ้ง: {
        name: "พี่กุ้ง",
        recipientName: "กนกวรรณ ใจดี",
        phone: "0812345678",
        address: "12/3 ถ.สุขุมวิท กทม. 10110",
        contactChannel: "LINE",
      },
      แม่นก: {
        name: "แม่นก",
        phone: "0822223333",
        address: "88 หมู่ 2 ต.ช้างเผือก อ.เมือง จ.เชียงใหม่ 50300",
      },
      พี่เอ: {
        name: "พี่เอ",
        phone: "0833334444",
        address: "99 ถ.มิตรภาพ จ.ขอนแก่น 40000",
      },
      ลูกค้าใหม่v4: {
        name: "ลูกค้าใหม่v4",
        phone: "0844445555",
      },
    },
  });

  const salesPilotCustomers = [
    // 1. Exact name, missing phone -> readyEnrich
    { id: "พี่กุ้ง", name: "พี่กุ้ง", phoneNumber: "", address: "" },
    // 2. COD real name with matching phone -> readyMerge into พี่กุ้ง!
    { id: "กนกวรรณ ใจดี", name: "กนกวรรณ ใจดี", phoneNumber: "081-234-5678", address: "" },
    // 3. Honorific variant ("คุณนก" vs "แม่นก"), no phone -> review (needs confirmation!)
    { id: "คุณนก", name: "คุณนก", phoneNumber: "", address: "" },
    // 4. Same name "พี่เอ" but DIFFERENT phone -> conflicts (locked!)
    { id: "พี่เอ", name: "พี่เอ", phoneNumber: "089-777-6666", address: "" },
    // 5. Only in SalesPilot -> unmatchedSP
    { id: "ลูกค้าเก่าไม่รู้จัก", name: "ลูกค้าเก่าไม่รู้จัก", phoneNumber: "", address: "" },
  ];

  const salesList = [
    { customerName: "กนกวรรณ ใจดี", amount: 1500, dateTime: "2026-06-01T10:00:00+07:00" },
    { customerName: "พี่กุ้ง", amount: 900, dateTime: "2026-06-05T10:00:00+07:00" },
  ];

  const result = analyzeCustomerSync({
    v4Masters,
    salesPilotCustomers,
    salesList,
    currentYear: 2026,
  });

  assert.deepEqual(result.readyEnrich.map((i) => i.spCustomer.name), ["พี่กุ้ง"]);
  assert.equal(result.readyEnrich[0].defaultSelected, true);

  assert.deepEqual(result.readyMerge.map((i) => i.spCustomer.name), ["กนกวรรณ ใจดี"]);
  assert.equal(result.readyMerge[0].v4Master.name, "พี่กุ้ง");
  assert.equal(result.readyMerge[0].defaultSelected, false); // never auto-merged without explicit review!
  assert.equal(result.readyMerge[0].spCustomer.salesStats.totalAmount, 1500);

  assert.deepEqual(result.review.map((i) => i.spCustomer.name), ["คุณนก"]);
  assert.equal(result.review[0].v4Master.name, "แม่นก");
  assert.equal(result.review[0].defaultSelected, false);

  assert.deepEqual(result.conflicts.map((i) => i.spCustomer.name), ["พี่เอ"]);
  assert.ok(result.conflicts[0].reasons.includes("diff_phone"));
  assert.equal(result.conflicts[0].defaultSelected, false);

  assert.deepEqual(result.newFromV4.map((i) => i.v4Master.name), ["ลูกค้าใหม่v4"]);
  assert.deepEqual(result.unmatchedSP.map((i) => i.spCustomer.name), ["ลูกค้าเก่าไม่รู้จัก"]);
});

test("buildCustomerSyncPatch preserves existing data in fill_empty mode and merges aliases cleanly", () => {
  const v4 = buildV4MasterCustomers({
    addressBook: {
      พี่กุ้ง: {
        name: "พี่กุ้ง",
        recipientName: "กนกวรรณ ใจดี",
        phone: "0812345678",
        address: "ที่อยู่ v4",
        contactChannel: "LINE",
      },
    },
  })[0];

  const sp = { name: "พี่กุ้ง", phoneNumber: "089-111-2222", address: "" };
  const fillEmpty = buildCustomerSyncPatch(sp, v4, "fill_empty", ["กนกวรรณ ใจดี"]);
  assert.equal(fillEmpty.phoneNumber, "089-111-2222"); // kept existing phone
  assert.equal(fillEmpty.address, "ที่อยู่ v4"); // filled empty address
  assert.ok(fillEmpty.phones.includes("089-111-2222"));
  assert.ok(fillEmpty.phones.includes("081-234-5678"));
  assert.ok(fillEmpty.aliases.includes("กนกวรรณ ใจดี"));

  const preferV4 = buildCustomerSyncPatch(sp, v4, "prefer_v4");
  assert.equal(preferV4.phoneNumber, "081-234-5678");
  assert.ok(computeCustomerFieldDiffs(sp, v4, "prefer_v4").some((d) => d.field === "phoneNumber"));
});

test("COD auto-mapping and smart customer search find canonical customer by recipientName, alias, or phone", () => {
  const spCustomers = [
    {
      id: "พี่กุ้ง",
      name: "พี่กุ้ง",
      recipientName: "กนกวรรณ ใจดี",
      aliases: ["คุณกุ้ง"],
      phoneNumber: "081-234-5678",
    },
  ];
  const index = buildCustomerLookupIndex(spCustomers);

  // Match by phone
  assert.equal(
    matchCODRowToCustomer({ customerName: "ชื่ออื่น", phoneNumber: "0812345678" }, index).canonicalName,
    "พี่กุ้ง"
  );
  // Match by recipientName
  assert.equal(
    matchCODRowToCustomer({ customerName: "นางสาวกนกวรรณ ใจดี", phoneNumber: "" }, index).canonicalName,
    "พี่กุ้ง"
  );
  // Match by alias
  assert.equal(
    matchCODRowToCustomer({ customerName: "คุณกุ้ง", phoneNumber: "" }, index).canonicalName,
    "พี่กุ้ง"
  );
  // Canonical name itself does not need remap
  assert.equal(
    matchCODRowToCustomer({ customerName: "พี่กุ้ง", phoneNumber: "0812345678" }, index).matched,
    false
  );

  // Smart search matches by recipientName & phone
  assert.equal(searchCustomersSmart(spCustomers, "กนกวรรณ")[0].name, "พี่กุ้ง");
  assert.equal(searchCustomersSmart(spCustomers, "081234")[0].name, "พี่กุ้ง");
});

test("LuckyDraw excludeBlacklisted filters out blacklisted buyers cleanly", () => {
  const sales = [
    { customerName: "ลูกค้าดี", amount: 500, dateTime: "2026-04-01T10:00:00+07:00" },
    { customerName: "ลูกค้าแบน", amount: 900, dateTime: "2026-04-02T10:00:00+07:00" },
  ];
  const profiles = new Map([
    ["ลูกค้าดี", { name: "ลูกค้าดี", phoneNumber: "0811111111", isBlacklisted: false }],
    ["ลูกค้าแบน", { name: "ลูกค้าแบน", phoneNumber: "0822222222", isBlacklisted: true, blacklistReason: "ก่อกวน" }],
  ]);

  const { customers } = aggregateYearlyCustomers(sales, profiles);
  assert.equal(buildRaffleTickets(customers, { excludeBlacklisted: false }).length, 2);
  const filtered = buildRaffleTickets(customers, { excludeBlacklisted: true });
  assert.deepEqual(filtered.map((t) => t.name), ["ลูกค้าดี"]);
});
