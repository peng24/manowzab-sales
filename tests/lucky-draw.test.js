import test from "node:test";
import assert from "node:assert/strict";
import {
  TICKET_LAYOUTS,
  formatPhoneDisplay,
  extractUniqueCustomerNames,
  aggregateYearlyCustomers,
  getTopSpenders,
  buildRaffleTickets,
  chunkIntoPages,
  shuffleNames,
  formatTopSpendersText,
} from "../src/utils/luckyDrawUtils.js";
import { loadProduction, memoryFirestore } from "./helpers.js";

test("extractUniqueCustomerNames deduplicates, sanitizes slashes, and skips unnamed placeholders", () => {
  const sales = [
    { customerName: " คุณสมชาย ", amount: 500 },
    { customerName: "คุณสมชาย", amount: 300 },
    { customerName: "ร้าน ก/ข", amount: 200 },
    { customerName: "", amount: 100 },
    { customerName: "ไม่ระบุ", amount: 100 },
    { customerName: "-", amount: 50 },
    { customerName: null, amount: 50 },
  ];
  assert.deepEqual(extractUniqueCustomerNames(sales), ["คุณสมชาย", "ร้าน ก-ข"]);
});

test("aggregateYearlyCustomers computes 1-person-1-record totals, ranks by spend, and resolves phones", () => {
  const sales = [
    { customerName: "สมหญิง", amount: 1500, itemCount: 3, type: "COD", dateTime: "2026-02-10T10:00:00+07:00" },
    { customerName: "สมหญิง", amount: 2500, itemCount: 5, type: "Transfer", dateTime: "2026-08-15T12:00:00+07:00" },
    { customerName: "สมชาย", amount: 4000, itemCount: 2, type: "Transfer", dateTime: "2026-05-01T09:00:00+07:00", phoneNumber: "0891112222" },
    { customerName: "วิชัย", amount: 900, itemCount: 1, type: "COD", dateTime: "2026-03-01T08:00:00+07:00" },
    { customerName: "", amount: 300, type: "COD" },
  ];
  const profiles = new Map([
    ["สมหญิง", { name: "สมหญิง", phoneNumber: "0812345678", address: "กทม." }],
    ["วิชัย", { name: "วิชัย", phoneNumber: "" }],
  ]);

  const { customers, stats } = aggregateYearlyCustomers(sales, profiles);

  assert.equal(customers.length, 3);
  // Both สมหญิง and สมชาย spent 4,000; สมหญิง has 2 orders vs สมชาย 1 order -> สมหญิง ranks #1
  assert.equal(customers[0].name, "สมหญิง");
  assert.equal(customers[0].rank, 1);
  assert.equal(customers[0].totalAmount, 4000);
  assert.equal(customers[0].orderCount, 2);
  assert.equal(customers[0].totalItems, 8);
  assert.equal(customers[0].phoneNumber, "0812345678");

  assert.equal(customers[1].name, "สมชาย");
  assert.equal(customers[1].rank, 2);
  assert.equal(customers[1].phoneNumber, "0891112222"); // fallback from sale

  assert.equal(customers[2].name, "วิชัย");
  assert.equal(customers[2].rank, 3);
  assert.equal(customers[2].phoneNumber, "");

  assert.equal(stats.totalCustomers, 3);
  assert.equal(stats.customersWithPhone, 2);
  assert.equal(stats.customersWithoutPhone, 1);
  assert.equal(stats.totalRevenue, 8900);
  assert.equal(stats.totalOrders, 4);
  assert.equal(stats.skippedUnnamedCount, 1);
  assert.equal(stats.skippedUnnamedAmount, 300);
});

test("getTopSpenders slices ranked customers and supports 0 as all", () => {
  const ranked = [{ name: "A" }, { name: "B" }, { name: "C" }];
  assert.deepEqual(getTopSpenders(ranked, 2).map((c) => c.name), ["A", "B"]);
  assert.deepEqual(getTopSpenders(ranked, 0).map((c) => c.name), ["A", "B", "C"]);
});

test("buildRaffleTickets produces 1 ticket per person with filters, exclusions, sorting, and formatted phone", () => {
  const ranked = [
    { name: "ขจร", totalAmount: 5000, phoneNumber: "0811111111" },
    { name: "กานดา", totalAmount: 3000, phoneNumber: "0822222222" },
    { name: "คงเดช", totalAmount: 1000, phoneNumber: "" },
  ];

  // Default: everyone included, sorted Thai alphabetical (กานดา, ขจร, คงเดช)
  const allTickets = buildRaffleTickets(ranked);
  assert.deepEqual(allTickets.map((t) => t.name), ["กานดา", "ขจร", "คงเดช"]);
  assert.deepEqual(allTickets.map((t) => t.ticketNo), [1, 2, 3]);
  assert.equal(allTickets[0].formattedPhone, "082-222-2222");
  assert.equal(allTickets[2].formattedPhone, "");

  // Exclude Top 1 spender (ขจร)
  const withoutTop1 = buildRaffleTickets(ranked, { excludeTopCount: 1 });
  assert.deepEqual(withoutTop1.map((t) => t.name), ["กานดา", "คงเดช"]);
  assert.deepEqual(withoutTop1.map((t) => t.ticketNo), [1, 2]);

  // Phone filters
  assert.deepEqual(
    buildRaffleTickets(ranked, { phoneFilter: "hasPhone" }).map((t) => t.name),
    ["กานดา", "ขจร"]
  );
  assert.deepEqual(
    buildRaffleTickets(ranked, { phoneFilter: "noPhone" }).map((t) => t.name),
    ["คงเดช"]
  );

  // Manual exclusion
  assert.deepEqual(
    buildRaffleTickets(ranked, { excludedNames: new Set(["กานดา"]) }).map((t) => t.name),
    ["ขจร", "คงเดช"]
  );

  // Deterministic random order
  const customOrder = buildRaffleTickets(ranked, {
    sortBy: "random",
    shuffleOrder: ["คงเดช", "ขจร", "กานดา"],
  });
  assert.deepEqual(customOrder.map((t) => t.name), ["คงเดช", "ขจร", "กานดา"]);
});

test("chunkIntoPages splits tickets into exact A4 pages and formatPhoneDisplay formats 10-digit numbers", () => {
  const tickets = Array.from({ length: 37 }, (_, i) => ({ ticketNo: i + 1 }));
  const pages = chunkIntoPages(tickets, TICKET_LAYOUTS.standard.perPage);
  assert.equal(pages.length, 3);
  assert.equal(pages[0].length, 18);
  assert.equal(pages[1].length, 18);
  assert.equal(pages[2].length, 1);

  assert.equal(formatPhoneDisplay("0812345678"), "081-234-5678");
  assert.equal(formatPhoneDisplay("081-234-5678"), "081-234-5678");
  assert.equal(formatPhoneDisplay(""), "");
});

test("formatTopSpendersText formats clean Thai text and shuffleNames preserves all elements", () => {
  const list = [
    { name: "คุณเอ", phoneNumber: "0812345678", totalAmount: 12500, orderCount: 4 },
    { name: "คุณบี", phoneNumber: "", totalAmount: 8000, orderCount: 2 },
  ];
  const text = formatTopSpendersText(list, { year: 2026 });
  assert.ok(text.includes("พ.ศ. 2569"));
  assert.ok(text.includes("🥇 คุณเอ (081-234-5678) — ฿12,500 (4 ออเดอร์)"));
  assert.ok(text.includes("🥈 คุณบี (ไม่มีเบอร์โทร) — ฿8,000 (2 ออเดอร์)"));

  const shuffled = shuffleNames(["a", "b", "c", "d"], () => 0.5);
  assert.deepEqual([...shuffled].sort(), ["a", "b", "c", "d"]);
});

test("getCustomersByNames chunks >30 IDs and skips invalid Firestore document IDs", async () => {
  const seed = {};
  const queryNames = [];
  for (let i = 1; i <= 35; i++) {
    const name = `ลูกค้า${i}`;
    seed[`customers/${name}`] = { name, phoneNumber: `08000000${String(i).padStart(2, "0")}` };
    queryNames.push(name);
  }
  queryNames.push(".", "..", "", "ลูกค้า1"); // invalid + duplicate

  const db = memoryFirestore(seed);
  let queryCount = 0;
  const baseGetDocs = db.dependencies.getDocs;
  const api = loadProduction("src/services/salesService.js", ["getCustomersByNames"], {
    ...db.dependencies,
    measureExecution: (_label, fn) => fn(),
    documentId: () => "__name__",
    getDocs: async ({ col, clauses }) => {
      queryCount++;
      let rows = [...db.records].filter(([path]) => path.startsWith(col + "/"));
      for (const c of clauses) {
        if (c.key === "__name__" && c.op === "in") {
          assert.ok(c.value.length <= 30, "Firestore IN chunk must be <= 30");
          rows = rows.filter(([path]) => c.value.includes(path.slice(col.length + 1)));
        }
      }
      return {
        docs: rows.map(([path, data]) => ({ id: path.slice(col.length + 1), data: () => data })),
        empty: rows.length === 0,
      };
    },
  });

  const result = await api.getCustomersByNames(queryNames);
  assert.equal(result.size, 35);
  assert.equal(queryCount, 2); // 30 + 5
  assert.equal(result.get("ลูกค้า35").phoneNumber, "0800000035");
  void baseGetDocs;
});
