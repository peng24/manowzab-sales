import test from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeRtdbKey,
  classifyVipTier,
  aggregateSalesPilotRealStats,
  buildV4SalesStatsPlan,
  buildReverseEnrichPlan,
  buildCodItemCountSuggestions,
} from "../src/utils/phase3SyncUtils.js";

test("sanitizeRtdbKey strips illegal RTDB characters and rejects dots", () => {
  assert.equal(sanitizeRtdbKey("พี่กุ้ง.VIP/1"), "พี่กุ้ง_VIP_1");
  assert.equal(sanitizeRtdbKey("."), "");
  assert.equal(sanitizeRtdbKey(".."), "");
});

test("classifyVipTier assigns diamond, gold, silver, and regular tiers accurately", () => {
  assert.equal(classifyVipTier({ totalSpent: 25000, orderCount: 5, spendRank: 1 }), "diamond");
  assert.equal(classifyVipTier({ totalSpent: 4000, orderCount: 4, spendRank: 5 }), "diamond"); // top 10 & >= 3k
  assert.equal(classifyVipTier({ totalSpent: 6000, orderCount: 3, spendRank: 15 }), "gold");
  assert.equal(classifyVipTier({ totalSpent: 1600, orderCount: 2, spendRank: 40 }), "silver");
  assert.equal(classifyVipTier({ totalSpent: 500, orderCount: 1, spendRank: 90 }), "");
});

test("buildV4SalesStatsPlan computes real spend updates and skips already up-to-date records", () => {
  const salesList = [
    { customerName: "พี่กุ้ง", amount: 15000, type: "Transfer", dateTime: "2026-06-01T10:00:00+07:00" },
    { customerName: "พี่กุ้ง", amount: 7000, type: "COD", dateTime: "2026-07-01T10:00:00+07:00" },
    { customerName: "แม่นก", amount: 2000, type: "Transfer", dateTime: "2026-05-01T10:00:00+07:00" },
    { customerName: "ไม่มีในv4", amount: 900, type: "COD", dateTime: "2026-05-02T10:00:00+07:00" },
  ];

  const addressBook = {
    พี่กุ้ง: { name: "พี่กุ้ง", phone: "081-234-5678" },
    แม่นก: {
      name: "แม่นก",
      salesStats: {
        totalSpent: 2000,
        yearSpent: 2000,
        year: 2026,
        orderCount: 1,
        spendRank: 2,
        vipTier: "gold",
      },
    },
  };

  const plan = buildV4SalesStatsPlan({ salesList, addressBook, currentYear: 2026 });
  assert.equal(plan.updates.length, 1);
  assert.equal(plan.updates[0].bookKey, "พี่กุ้ง");
  assert.equal(plan.updates[0].nextStats.totalSpent, 22000);
  assert.equal(plan.updates[0].nextStats.vipTier, "diamond");
  assert.equal(plan.updates[0].nextStats.spendRank, 1);
  assert.equal(plan.alreadyUpToDateCount, 1);
  assert.equal(plan.unmatchedCount, 1);
});

test("buildReverseEnrichPlan only proposes filling empty slots and never overwrites existing v4 values or masked phones", () => {
  const addressBook = {
    พี่กุ้ง: {
      name: "พี่กุ้ง",
      phone: "", // empty -> should fill
      address: "123 ถ.เดิมใน v4", // already present -> MUST NOT overwrite
      paymentType: "", // empty -> should fill from sales history
    },
    พี่นก: {
      name: "พี่นก",
      phone: "089-999-8888", // already present -> MUST NOT overwrite
      address: "", // empty -> should fill
      paymentType: "cod",
    },
    พี่บี: {
      name: "พี่บี",
      phone: "", // SalesPilot phone is masked -> MUST NOT propose
      address: "",
    },
  };

  const salesPilotCustomers = [
    { name: "พี่กุ้ง", phoneNumber: "0812345678", address: "ที่อยู่ใหม่ไม่ควรทับ" },
    { name: "พี่นก", phoneNumber: "0821112222", address: "88 หมู่ 4 ต.ช้างเผือก จ.เชียงใหม่ 50300" },
    { name: "พี่บี", phoneNumber: "085****123", address: "สั้น" },
  ];

  const salesList = [
    { customerName: "พี่กุ้ง", amount: 500, type: "Transfer", dateTime: "2026-04-01" },
    { customerName: "พี่กุ้ง", amount: 600, type: "Transfer", dateTime: "2026-04-05" },
  ];

  const updates = buildReverseEnrichPlan({ salesPilotCustomers, salesList, addressBook });
  assert.equal(updates.length, 2);

  const kung = updates.find((u) => u.bookKey === "พี่กุ้ง");
  assert.equal(kung.patch.phone, "081-234-5678");
  assert.equal(kung.patch.address, undefined);
  assert.equal(kung.patch.paymentType, "transfer");

  const nok = updates.find((u) => u.bookKey === "พี่นก");
  assert.equal(nok.patch.phone, undefined);
  assert.equal(nok.patch.address, "88 หมู่ 4 ต.ช้างเผือก จ.เชียงใหม่ 50300");

  assert.equal(updates.find((u) => u.bookKey === "พี่บี"), undefined);
});

test("buildCodItemCountSuggestions matches unset COD bills to manowzab-v4 live sessions with high confidence on price proximity", () => {
  const liveTs = new Date("2026-06-10T20:00:00+07:00").getTime();
  const liveSessions = [
    {
      videoId: "vid001",
      title: "ไลฟ์ 10 มิ.ย.",
      timestamp: liveTs,
      stock: {
        1: { owner: "พี่กุ้ง", price: 100 },
        2: { owner: "พี่กุ้ง", price: 120 },
        3: { owner: "พี่กุ้ง", price: 100 },
        4: { owner: "คนอื่น", price: 80 },
      },
    },
  ];

  const salesPilotCustomers = [
    { name: "พี่กุ้ง", recipientName: "กนกวรรณ ใจดี", aliases: ["กนกวรรณ ใจดี"] },
  ];

  const salesList = [
    // Unset COD bill 2 days later for 370 (320 items + 50 shipping) -> High confidence, 3 items!
    {
      id: "COD_1",
      type: "COD",
      orderNo: "TH001",
      customerName: "พี่กุ้ง",
      amount: 370,
      dateTime: "2026-06-12T10:00:00+07:00",
      itemCount: 1,
      isItemCountSet: false,
    },
    // Already verified itemCount -> MUST skip
    {
      id: "COD_2",
      type: "COD",
      orderNo: "TH002",
      customerName: "พี่กุ้ง",
      amount: 370,
      dateTime: "2026-06-12T11:00:00+07:00",
      itemCount: 3,
      isItemCountSet: true,
    },
  ];

  const suggestions = buildCodItemCountSuggestions({
    salesList,
    salesPilotCustomers,
    liveSessions,
  });

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].saleId, "COD_1");
  assert.equal(suggestions[0].suggestedItemCount, 3);
  assert.equal(suggestions[0].confidence, "high");
  assert.equal(suggestions[0].defaultSelected, true);

  // Sanity check aggregateSalesPilotRealStats
  const agg = aggregateSalesPilotRealStats(salesList, 2026);
  assert.equal(agg[0].totalSpent, 740);
});
