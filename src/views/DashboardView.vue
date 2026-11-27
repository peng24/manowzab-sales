<template>
  <PullToRefresh :on-refresh="handlePullRefresh">
    <div class="container mx-auto max-w-7xl py-0">
      <p v-if="salesStore.loadError || expenseStore.loadError" role="alert" class="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">ข้อมูลโหลดไม่ครบ กรุณารีเฟรชก่อนใช้ยอดสรุป: {{ salesStore.loadError || expenseStore.loadError }} <button @click="fetchData(true)" class="underline">ลองอีกครั้ง</button></p>
      <!-- Header & Filter Card -->
      <div
        class="mb-3.5 rounded-2xl border border-gray-100 bg-white p-3.5 md:p-4 shadow-sm"
      >
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20 shrink-0"
            >
              <Calendar class="h-5 w-5" />
            </div>
            <div>
              <p class="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                ภาพรวมยอดขาย
              </p>
              <h1 class="text-lg md:text-xl font-black text-gray-900 leading-tight">
                {{ timeRangeLabel }}
              </h1>
            </div>
          </div>

          <!-- Filter Navigation Toolbar -->
          <div class="flex flex-wrap items-center gap-2">
            <!-- Quick Presets -->
            <div class="flex flex-wrap items-center rounded-xl bg-gray-100/80 p-1 text-xs font-medium gap-0.5">
              <button
                v-for="range in [
                  { key: 'today', label: 'วันนี้' },
                  { key: 'thisWeek', label: 'สัปดาห์นี้' },
                  { key: 'thisMonth', label: 'เดือนนี้' },
                  { key: 'lastMonth', label: 'เดือนก่อน' },
                  { key: 'thisYear', label: 'ปีนี้' },
                  { key: 'allTime', label: 'ทั้งหมด' }
                ]"
                :key="range.key"
                @click="selectedTimeRange = range.key"
                class="rounded-lg px-2.5 py-1.5 transition-all duration-150 cursor-pointer text-xs focus-visible:ring-2 focus-visible:ring-blue-500"
                :class="
                  selectedTimeRange === range.key
                    ? 'bg-white font-bold text-blue-600 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                "
              >
                {{ range.label }}
              </button>

              <!-- Detailed Filters Switcher Pills -->
              <div class="h-4 w-[1px] bg-gray-300 mx-1 hidden sm:block"></div>

              <button
                @click="selectedTimeRange = 'selectMonth'"
                class="rounded-lg px-2.5 py-1.5 transition-all duration-150 cursor-pointer flex items-center gap-1 text-xs focus-visible:ring-2 focus-visible:ring-blue-500"
                :class="
                  selectedTimeRange === 'selectMonth'
                    ? 'bg-blue-600 font-bold text-white shadow-xs'
                    : 'text-blue-700 hover:bg-blue-50'
                "
              >
                <span>📅 เลือกเดือน</span>
              </button>

              <button
                @click="selectedTimeRange = 'selectYear'"
                class="rounded-lg px-2.5 py-1.5 transition-all duration-150 cursor-pointer flex items-center gap-1 text-xs focus-visible:ring-2 focus-visible:ring-blue-500"
                :class="
                  selectedTimeRange === 'selectYear'
                    ? 'bg-blue-600 font-bold text-white shadow-xs'
                    : 'text-blue-700 hover:bg-blue-50'
                "
              >
                <span>📆 เลือกปี</span>
              </button>

              <button
                @click="selectedTimeRange = 'custom'"
                class="rounded-lg px-2.5 py-1.5 transition-all duration-150 cursor-pointer flex items-center gap-1 text-xs focus-visible:ring-2 focus-visible:ring-blue-500"
                :class="
                  selectedTimeRange === 'custom'
                    ? 'bg-blue-600 font-bold text-white shadow-xs'
                    : 'text-blue-700 hover:bg-blue-50'
                "
              >
                <span>🗓️ กำหนดช่วงวัน</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Sub-Bar for Detailed Selection Controls -->
        <div
          v-if="['selectMonth', 'selectYear', 'custom'].includes(selectedTimeRange)"
          class="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-3 bg-blue-50/50 p-2.5 rounded-xl border border-blue-100/70"
        >
          <!-- 1. Select Month Mode Controls -->
          <div v-if="selectedTimeRange === 'selectMonth'" class="flex items-center flex-wrap gap-2 text-xs font-semibold text-gray-700">
            <span class="text-blue-700 font-bold flex items-center gap-1">
              <span>📅</span> เลือกเดือนเฉพาะ:
            </span>
            <select
              v-model="selectedMonth"
              aria-label="เลือกเดือนเฉพาะ"
              class="rounded-lg border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-900 shadow-xs focus:border-blue-500 focus:ring-blue-500 cursor-pointer"
            >
              <option
                v-for="(name, index) in monthNames"
                :key="index"
                :value="index"
              >
                {{ name }}
              </option>
            </select>
            <select
              v-model="selectedYear"
              aria-label="เลือกปี พ.ศ. เฉพาะ"
              class="rounded-lg border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-900 shadow-xs focus:border-blue-500 focus:ring-blue-500 cursor-pointer"
            >
              <option v-for="year in yearRange" :key="year" :value="year">
                พ.ศ. {{ year + 543 }}
              </option>
            </select>
          </div>

          <!-- 2. Select Year Mode Controls -->
          <div v-else-if="selectedTimeRange === 'selectYear'" class="flex items-center flex-wrap gap-2 text-xs font-semibold text-gray-700">
            <span class="text-blue-700 font-bold flex items-center gap-1">
              <span>📆</span> เลือกปีเฉพาะ:
            </span>
            <select
              v-model="selectedYear"
              aria-label="เลือกปี พ.ศ. เฉพาะ"
              class="rounded-lg border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-900 shadow-xs focus:border-blue-500 focus:ring-blue-500 cursor-pointer"
            >
              <option v-for="year in yearRange" :key="year" :value="year">
                พ.ศ. {{ year + 543 }}
              </option>
            </select>
          </div>

          <!-- 3. Custom Date Range Mode Controls -->
          <div v-else-if="selectedTimeRange === 'custom'" class="flex items-center flex-wrap gap-2 md:gap-3 text-xs font-medium text-gray-700 w-full sm:w-auto">
            <span class="text-blue-700 font-bold flex items-center gap-1 shrink-0">
              <span>🗓️</span> กำหนดช่วงวัน:
            </span>

            <div class="flex items-center gap-1.5 w-full sm:w-44">
              <span class="text-gray-500 shrink-0">ตั้งแต่</span>
              <ThaiDatePicker v-model="customStartDate" />
            </div>

            <div class="flex items-center gap-1.5 w-full sm:w-44">
              <span class="text-gray-500 shrink-0">ถึง</span>
              <ThaiDatePicker v-model="customEndDate" />
            </div>

            <button
              @click="fetchData(false)"
              class="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-700 shadow-xs transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden"
            >
              ค้นหา
            </button>
          </div>
        </div>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="flex h-64 w-full items-center justify-center">
        <div class="flex flex-col items-center gap-2">
          <div
            class="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"
          ></div>
          <p class="text-sm text-gray-500">กำลังโหลดข้อมูล...</p>
        </div>
      </div>

      <div v-else class="space-y-3.5 animate-fade-in-up">
        <!-- 1. KPI Cards Grid (3x2 Layout) -->
        <div class="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          <!-- Hero Card 1: Net Profit (กำไรสุทธิ) -->
          <div
            class="relative rounded-2xl p-3.5 md:p-4 transition-all duration-200 hover:shadow-md"
            :class="
              netProfit >= 0
                ? 'bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-sm shadow-emerald-600/15'
                : 'bg-gradient-to-br from-rose-600 via-rose-700 to-red-800 text-white shadow-sm shadow-rose-600/15'
            "
          >
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-semibold uppercase tracking-wider text-emerald-100/80">
                  กำไรสุทธิ (Net Profit)
                </span>
                <h3 class="mt-1 text-2xl md:text-[26px] font-black tracking-tight text-white leading-tight">
                  ฿{{ formatCurrency(netProfit) }}
                </h3>
              </div>
              <div class="rounded-xl bg-white/10 p-2 md:p-2.5 backdrop-blur-xs">
                <component :is="netProfit >= 0 ? TrendingUp : TrendingDown" class="h-5 w-5 text-white" />
              </div>
            </div>
            <div
              class="group relative mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-xs text-white/80 font-medium cursor-help"
              :title="`คิดจาก: (กำไรสุทธิ ฿${formatCurrency(netProfit)} ÷ ยอดขายรวม ฿${formatCurrency(stats.totalSales)}) × 100 = ${netProfitMargin}%`"
            >
              <span class="flex items-center gap-1">
                อัตรากำไร (Margin)
                <HelpCircle class="h-3.5 w-3.5 text-white/70 group-hover:text-white transition-colors" />
              </span>
              <span class="rounded-full bg-white/20 px-2 py-0.5 font-bold text-white shadow-xs">
                {{ netProfitMargin }}%
              </span>

              <!-- Hover Tooltip -->
              <div class="absolute bottom-full left-1/2 mb-2 hidden -translate-x-1/2 group-hover:flex flex-col items-center z-20 pointer-events-none w-64 text-center">
                <div class="rounded-xl bg-gray-900/95 text-white p-3 text-xs shadow-xl backdrop-blur-xs border border-white/10">
                  <p class="font-bold text-emerald-400 mb-1 flex items-center justify-center gap-1">
                    💡 สูตรคำนวณ Margin
                  </p>
                  <p class="text-gray-200">(กำไรสุทธิ ÷ ยอดขายรวม) × 100</p>
                  <p class="mt-1 text-[11px] text-gray-300 border-t border-gray-700/80 pt-1.5">
                    (฿{{ formatCurrency(netProfit) }} ÷ ฿{{ formatCurrency(stats.totalSales) }}) × 100 = <span class="font-bold text-white">{{ netProfitMargin }}%</span>
                  </p>
                </div>
                <div class="w-2.5 h-2.5 -mt-1 bg-gray-900/95 rotate-45 border-r border-b border-white/10"></div>
              </div>
            </div>
          </div>

          <!-- Hero Card 2: Total Sales (ยอดขายรวม) -->
          <div
            class="rounded-2xl border border-indigo-100 bg-white p-3.5 md:p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  ยอดขายรวม (Total Revenue)
                </span>
                <h3 class="mt-1 text-2xl md:text-[26px] font-black tracking-tight text-gray-900 leading-tight">
                  ฿{{ formatCurrency(stats.totalSales) }}
                </h3>
              </div>
              <div class="rounded-xl bg-indigo-50 p-2 md:p-2.5 text-indigo-600">
                <Wallet class="h-5 w-5" />
              </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-xs text-gray-500">
              <span>สัดส่วนยอดโอน / COD</span>
              <span class="font-bold text-gray-800">
                {{ transferPercent }}% / {{ codPercent }}%
              </span>
            </div>
          </div>

          <!-- Card 3: Expenses (รายจ่ายรวม) -->
          <div
            class="rounded-2xl border border-rose-100 bg-white p-3.5 md:p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                  รายจ่ายรวม (Expenses)
                </span>
                <h3 class="mt-1 text-2xl md:text-[26px] font-black text-rose-950 leading-tight">
                  ฿{{ formatCurrency(expenseStore.totalExpenses) }}
                </h3>
              </div>
              <div class="rounded-xl bg-rose-50 p-2 md:p-2.5 text-rose-600">
                <Receipt class="h-5 w-5" />
              </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-xs text-gray-500">
              <span>
                {{ expenseStore.autoOverheadEnabled && expenseStore.totalOverheadCost > 0 ? 'รวมต้นทุนแฝงซักรีด' : 'จำนวนรายการ' }}
              </span>
              <span class="font-bold text-rose-600">
                <template v-if="expenseStore.autoOverheadEnabled && expenseStore.totalOverheadCost > 0">
                  ฿{{ formatCurrency(expenseStore.totalOverheadCost) }}
                </template>
                <template v-else>
                  {{ expenseStore.totalCount }} รายการ
                </template>
              </span>
            </div>
          </div>

          <!-- Card 4: Transfer (ยอดโอน) -->
          <div
            class="rounded-2xl border border-blue-100 bg-white p-3.5 md:p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  ยอดโอน (Transfer)
                </span>
                <h3 class="mt-1 text-2xl md:text-[26px] font-black text-gray-900 leading-tight">
                  ฿{{ formatCurrency(stats.totalTransfer) }}
                </h3>
              </div>
              <div class="rounded-xl bg-blue-50 p-2 md:p-2.5 text-blue-600">
                <ArrowRightLeft class="h-5 w-5" />
              </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-xs text-gray-500">
              <span>คิดเป็นสัดส่วนยอดขาย</span>
              <span class="rounded-full bg-blue-50 px-2 py-0.5 font-bold text-blue-700">
                {{ transferPercent }}%
              </span>
            </div>
          </div>

          <!-- Card 5: COD (เก็บปลายทาง) -->
          <div
            class="rounded-2xl border border-amber-100 bg-white p-3.5 md:p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                  เก็บปลายทาง (COD)
                </span>
                <h3 class="mt-1 text-2xl md:text-[26px] font-black text-gray-900 leading-tight">
                  ฿{{ formatCurrency(stats.totalCOD) }}
                </h3>
              </div>
              <div class="rounded-xl bg-amber-50 p-2 md:p-2.5 text-amber-600">
                <Truck class="h-5 w-5" />
              </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-xs text-gray-500">
              <span>คิดเป็นสัดส่วนยอดขาย</span>
              <span class="rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700">
                {{ codPercent }}%
              </span>
            </div>
          </div>

          <!-- Card 6: Total Orders (จำนวนออเดอร์) -->
          <div
            class="rounded-2xl border border-slate-200 bg-white p-3.5 md:p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  จำนวนออเดอร์ (Total Orders)
                </span>
                <div class="mt-1 flex items-baseline gap-2">
                  <h3 class="text-2xl md:text-[26px] font-black text-gray-900 leading-tight">
                    {{ stats.totalOrders.toLocaleString() }}
                  </h3>
                  <span class="text-xs font-semibold text-slate-500">
                    ({{ stats.totalItems.toLocaleString() }} ตัว)
                  </span>
                </div>
              </div>
              <div class="rounded-xl bg-slate-100 p-2 md:p-2.5 text-slate-600">
                <ShoppingBag class="h-5 w-5" />
              </div>
            </div>
            <div class="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-500">
              <span>เฉลี่ยต่อออเดอร์</span>
              <span class="font-bold text-gray-700">
                ฿{{ formatCurrency(avgOrderValue) }}
              </span>
            </div>
          </div>
        </div>

        <!-- 2. Chart Section -->
        <SalesChart
          :title="chartTitle"
          :chart-data="chartData"
          :last-updated="lastUpdatedText"
        />

        <!-- 3. Recent Transactions Section -->
        <div
          class="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden"
        >
          <div
            class="flex items-center justify-between border-b border-gray-100 px-6 py-4"
          >
            <div class="flex items-center gap-2">
              <h3 class="font-bold text-gray-900">รายการขายล่าสุด</h3>
              <span class="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
                {{ recentTransactions.length }} รายการ
              </span>
            </div>
            <router-link
              to="/all-sales"
              class="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1"
            >
              ดูทั้งหมด →
            </router-link>
          </div>

          <!-- Mobile Card List (< md) -->
          <div class="divide-y divide-gray-100 md:hidden">
            <div v-if="recentTransactions.length === 0" class="px-6 py-10 text-center text-sm text-gray-400">
              ไม่มีรายการในช่วงเวลานี้
            </div>
            <div
              v-for="tx in recentTransactions"
              :key="'mob-' + tx.id"
              class="p-4 flex items-start justify-between gap-3 hover:bg-slate-50/80 transition-colors"
            >
              <div class="min-w-0 space-y-1">
                <router-link
                  v-if="tx.customerName"
                  :to="{ name: 'CustomerDetail', params: { name: tx.customerName } }"
                  class="text-sm font-bold text-blue-600 hover:underline block truncate"
                >
                  {{ tx.customerName }}
                </router-link>
                <span v-else class="text-sm font-semibold text-gray-400">ไม่ระบุ</span>
                <p class="text-[11px] text-gray-400 font-mono">
                  {{ formatDate(tx.dateTime) }} • {{ tx.orderNo || "-" }}
                </p>
                <span
                  class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold"
                  :class="{
                    'bg-amber-50 text-amber-700 border border-amber-200/60': tx.type === 'COD',
                    'bg-indigo-50 text-indigo-700 border border-indigo-200/60': tx.type !== 'COD',
                  }"
                >
                  {{ tx.type === 'COD' ? '📦 COD' : '💳 โอนเงิน' }}
                  <span v-if="tx.itemCount && tx.itemCount > 1" class="ml-1">({{ tx.itemCount }} ตัว)</span>
                </span>
              </div>
              <p class="text-base font-black text-gray-900 shrink-0">
                ฿{{ formatCurrency(tx.amount) }}
              </p>
            </div>
          </div>

          <!-- Desktop Table (>= md) -->
          <div class="hidden md:block overflow-x-auto">
            <table class="min-w-full divide-y divide-gray-100">
              <thead class="bg-gray-50/70">
                <tr>
                  <th class="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                    วันที่ & เวลา
                  </th>
                  <th class="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                    เลขที่ออเดอร์
                  </th>
                  <th class="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                    ลูกค้า
                  </th>
                  <th class="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                    ประเภทการชำระ
                  </th>
                  <th class="px-6 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-gray-500">
                    ยอดเงิน
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100 bg-white">
                <tr v-if="recentTransactions.length === 0">
                  <td
                    colspan="5"
                    class="px-6 py-12 text-center text-sm text-gray-400"
                  >
                    ไม่มีรายการในช่วงเวลานี้
                  </td>
                </tr>
                <tr
                  v-for="tx in recentTransactions"
                  :key="tx.id"
                  class="hover:bg-slate-50/80 transition-colors"
                >
                  <td class="px-6 py-4 whitespace-nowrap text-xs font-medium text-gray-600">
                    {{ formatDate(tx.dateTime) }}
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                    {{ tx.orderNo || "-" }}
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-sm">
                    <router-link
                      v-if="tx.customerName"
                      :to="{
                        name: 'CustomerDetail',
                        params: { name: tx.customerName },
                      }"
                      class="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                    >
                      {{ tx.customerName }}
                    </router-link>
                    <span v-else class="text-gray-400">ไม่ระบุ</span>
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap">
                    <span
                      class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold"
                      :class="{
                        'bg-amber-50 text-amber-700 border border-amber-200/60': tx.type === 'COD',
                        'bg-indigo-50 text-indigo-700 border border-indigo-200/60': tx.type !== 'COD',
                      }"
                    >
                      {{ tx.type === 'COD' ? '📦 เก็บปลายทาง (COD)' : '💳 โอนเงิน (Transfer)' }}
                      <span v-if="tx.itemCount && tx.itemCount > 1" class="ml-1 text-[11px] font-bold text-indigo-800">
                        ({{ tx.itemCount }} ตัว)
                      </span>
                    </span>
                  </td>
                  <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-black text-gray-900">
                    ฿{{ formatCurrency(tx.amount) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </PullToRefresh>
</template>

<script setup>
import { ref, computed, watch, onMounted } from "vue";
import Swal from "sweetalert2";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  format,
  eachDayOfInterval,
  eachMonthOfInterval,
  subMonths,
  differenceInDays,
} from "date-fns";
import { th } from "date-fns/locale";
import { formatThaiDateTime, formatThaiShortDate, toDate } from "../utils/dateUtils.js";
import { formatCurrency } from "../utils/formatUtils.js";

// Store
import { useSalesStore } from "../stores/salesStore.js";
import { useExpenseStore } from "../stores/expenseStore.js";

// Icons
import { Wallet, ShoppingBag, ArrowRightLeft, Truck, Calendar, Receipt, TrendingUp, TrendingDown, HelpCircle } from "lucide-vue-next";

// Components
import PullToRefresh from "../components/PullToRefresh.vue";
import SalesChart from "../components/SalesChart.vue";
import ThaiDatePicker from "../components/ThaiDatePicker.vue";

// --- Store ---
const salesStore = useSalesStore();
const expenseStore = useExpenseStore();

// --- State ---
const currentDate = new Date();
const selectedTimeRange = ref("thisMonth"); // Default: This Month
const selectedMonth = ref(currentDate.getMonth());
const selectedYear = ref(currentDate.getFullYear());
const customStartDate = ref(format(startOfMonth(currentDate), "yyyy-MM-dd"));
const customEndDate = ref(format(endOfMonth(currentDate), "yyyy-MM-dd"));

const chartData = ref({});

// Constants
const monthNames = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const monthNamesShort = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const dayNamesShort = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

const yearRange = computed(() => {
  const current = new Date().getFullYear();
  const years = [];
  for (let i = current - 4; i <= current + 1; i++) {
    years.push(i);
  }
  return years;
});

// --- Computed ---

// Use store getters for stats
const stats = computed(() => ({
  totalSales: salesStore.totalSales,
  totalOrders: salesStore.totalOrders,
  totalItems: salesStore.totalItems,
  totalTransfer: salesStore.totalTransfer,
  totalCOD: salesStore.totalCOD,
}));

const netProfit = computed(
  () => stats.value.totalSales - expenseStore.totalExpenses
);

const netProfitMargin = computed(() => {
  if (stats.value.totalSales <= 0) return 0;
  return Math.round((netProfit.value / stats.value.totalSales) * 100);
});

const transferPercent = computed(() => {
  if (stats.value.totalSales <= 0) return 0;
  return Math.round(
    (stats.value.totalTransfer / stats.value.totalSales) * 100
  );
});

const codPercent = computed(() => {
  if (stats.value.totalSales <= 0) return 0;
  return Math.round((stats.value.totalCOD / stats.value.totalSales) * 100);
});

const avgOrderValue = computed(() => {
  if (stats.value.totalOrders <= 0) return 0;
  return Math.round(stats.value.totalSales / stats.value.totalOrders);
});

const recentTransactions = computed(() => salesStore.recentSales);
const loading = computed(() => salesStore.loading || expenseStore.loading);

const lastUpdatedText = computed(() => {
  if (!salesStore.lastImportedTime) return "";
  return formatThaiDateTime(salesStore.lastImportedTime);
});

const timeRangeLabel = computed(() => {
  const prevMonthDate = subMonths(currentDate, 1);
  if (selectedTimeRange.value === "today") return "ประจำวันนี้";
  if (selectedTimeRange.value === "thisWeek") return "ประจำสัปดาห์นี้";
  if (selectedTimeRange.value === "thisMonth")
    return `ประจำเดือน${monthNames[currentDate.getMonth()]} พ.ศ. ${currentDate.getFullYear() + 543}`;
  if (selectedTimeRange.value === "lastMonth")
    return `ประจำเดือน${monthNames[prevMonthDate.getMonth()]} พ.ศ. ${prevMonthDate.getFullYear() + 543}`;
  if (selectedTimeRange.value === "thisYear")
    return `ประจำปี พ.ศ. ${currentDate.getFullYear() + 543}`;
  if (selectedTimeRange.value === "selectMonth")
    return `ประจำเดือน${monthNames[selectedMonth.value]} พ.ศ. ${selectedYear.value + 543}`;
  if (selectedTimeRange.value === "selectYear")
    return `ประจำปี พ.ศ. ${selectedYear.value + 543}`;
  if (selectedTimeRange.value === "custom") {
    if (!customStartDate.value || !customEndDate.value) return "กำหนดช่วงวันเอง";
    const sDate = formatThaiShortDate(customStartDate.value);
    const eDate = formatThaiShortDate(customEndDate.value);
    return `ช่วงวันที่ ${sDate} - ${eDate}`;
  }
  if (selectedTimeRange.value === "allTime") return "ตั้งแต่เริ่มต้น";
  return "";
});

const chartTitle = computed(() => {
  if (
    selectedTimeRange.value === "thisYear" ||
    selectedTimeRange.value === "selectYear" ||
    selectedTimeRange.value === "allTime"
  ) {
    return "เปรียบเทียบยอดขายและรายจ่ายรายเดือน";
  }
  if (selectedTimeRange.value === "custom") {
    const { start, end } = getDateRange();
    if (start && end && differenceInDays(end, start) > 60) {
      return "เปรียบเทียบยอดขายและรายจ่ายรายเดือน";
    }
  }
  return "เปรียบเทียบยอดขายและรายจ่ายรายวัน";
});

// --- Logic ---

// Calculate date range based on selected time range
const getDateRange = () => {
  const now = new Date();

  switch (selectedTimeRange.value) {
    case "today":
      return {
        start: startOfDay(now),
        end: endOfDay(now),
      };
    case "thisWeek":
      return {
        start: startOfWeek(now, { weekStartsOn: 1 }), // Monday
        end: endOfWeek(now, { weekStartsOn: 1 }),
      };
    case "thisMonth":
      return {
        start: startOfMonth(now),
        end: endOfMonth(now),
      };
    case "lastMonth":
      const prevMonth = subMonths(now, 1);
      return {
        start: startOfMonth(prevMonth),
        end: endOfMonth(prevMonth),
      };
    case "selectMonth":
      const targetDate = new Date(selectedYear.value, selectedMonth.value);
      return {
        start: startOfMonth(targetDate),
        end: endOfMonth(targetDate),
      };
    case "selectYear":
      const targetYearDate = new Date(selectedYear.value, 0);
      return {
        start: startOfYear(targetYearDate),
        end: endOfYear(targetYearDate),
      };
    case "thisYear":
      return {
        start: startOfYear(now),
        end: endOfYear(now),
      };
    case "custom": {
      const startObj = customStartDate.value ? toDate(customStartDate.value) || now : now;
      const endObj = customEndDate.value ? toDate(customEndDate.value) || now : now;
      return {
        start: startOfDay(startObj),
        end: endOfDay(endObj),
      };
    }
    case "allTime":
      return {
        start: null,
        end: null,
      };
    default:
      return {
        start: startOfMonth(now),
        end: endOfMonth(now),
      };
  }
};

let fetchGeneration = 0;

const fetchData = async (forceRefresh = false) => {
  const { start, end } = getDateRange();

  if (selectedTimeRange.value === "custom" && start && end && start > end) {
    Swal.fire({
      icon: "warning",
      title: "ช่วงวันที่ไม่ถูกต้อง",
      text: "วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด",
    });
    return;
  }

  const request = ++fetchGeneration;

  try {
    if (forceRefresh === true) {
      salesStore.invalidateCache();
    }

    // Prepare filter for salesStore & expenseStore
    let filter = {};

    switch (selectedTimeRange.value) {
      case "today":
        filter = { mode: "today" };
        break;
      case "thisWeek":
        filter = { mode: "thisWeek", startDate: start, endDate: end };
        break;
      case "thisMonth":
        filter = { mode: "thisMonth" };
        break;
      case "lastMonth":
        filter = { mode: "lastMonth" };
        break;
      case "selectMonth":
        filter = {
          mode: "selectMonth",
          month: selectedMonth.value,
          year: selectedYear.value,
        };
        break;
      case "selectYear":
        filter = {
          mode: "selectYear",
          year: selectedYear.value,
        };
        break;
      case "custom":
        filter = {
          mode: "custom",
          startDate: start,
          endDate: end,
        };
        break;
      case "thisYear":
        filter = { mode: "thisYear" };
        break;
      case "allTime":
        filter = { mode: "all" };
        break;
      default:
        filter = { mode: "thisMonth" };
    }

    // Fetch sales and expenses in parallel (salesStore deduplicates the concurrent call from expenseStore)
    await Promise.all([
      salesStore.fetchSales(filter),
      expenseStore.setFilter(filter),
    ]);

    if (request !== fetchGeneration) return;

    // Get sales with dates from store for charting
    const txs = salesStore.salesWithDates;

    // Prepare Chart Data based on time range
    prepareChartData(txs, start, end);

    // Show toast message only on manual pull-to-refresh
    if (forceRefresh === true) {
      const Toast = Swal.mixin({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: false,
      });
      Toast.fire({
        icon: "success",
        title: "อัปเดตข้อมูลแล้ว (Sales Data Updated)",
      });
    }
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
  }
};

const handlePullRefresh = async () => {
  await fetchData(true);
};

const prepareChartData = (transactions, start, end) => {
  const range = selectedTimeRange.value;

  let isMonthlyView =
    range === "thisYear" || range === "selectYear" || range === "allTime";
  if (range === "custom" && start && end) {
    if (differenceInDays(end, start) > 60) {
      isMonthlyView = true;
    }
  }

  if (isMonthlyView) {
    // Group by Month
    prepareMonthlyChart(transactions, start, end);
  } else {
    // Group by Day (today, thisWeek, thisMonth, selectMonth, custom <= 60 days)
    prepareDailyChart(transactions, start, end);
  }
};

const prepareMonthlyChart = (transactions, start, end) => {
  // Determine the range of months
  let monthsRange;

  if (selectedTimeRange.value === "allTime") {
    // Find min and max dates from transactions
    if (transactions.length === 0) {
      monthsRange = eachMonthOfInterval({
        start: startOfYear(new Date()),
        end: endOfYear(new Date()),
      });
    } else {
      let minTime = Infinity;
      let maxTime = -Infinity;
      for (let i = 0; i < transactions.length; i++) {
        const d = transactions[i].dateTime;
        if (d && !isNaN(d.getTime())) {
          const t = d.getTime();
          if (t < minTime) minTime = t;
          if (t > maxTime) maxTime = t;
        }
      }
      const minDate = minTime !== Infinity ? new Date(minTime) : new Date();
      const maxDate = maxTime !== -Infinity ? new Date(maxTime) : new Date();
      monthsRange = eachMonthOfInterval({
        start: startOfMonth(minDate),
        end: endOfMonth(maxDate),
      });
    }
  } else {
    // This year / Select Year / Custom > 60 days
    monthsRange = eachMonthOfInterval({ start, end });
  }

  // Initialize monthly data
  const monthlyData = {};
  monthsRange.forEach((month) => {
    const key = format(month, "yyyy-MM");
    monthlyData[key] = { COD: 0, Transfer: 0, Expense: 0 };
  });

  // Aggregate sales data
  transactions.forEach((tx) => {
    const key = format(tx.dateTime, "yyyy-MM");
    const type = tx.type === "COD" ? "COD" : "Transfer";
    const amt = Number(tx.amount) || 0;

    if (monthlyData[key]) {
      monthlyData[key][type] += amt;
      if (expenseStore.autoOverheadEnabled && expenseStore.autoOverheadRate > 0) {
        const items = Number(tx.itemCount) > 0 ? Number(tx.itemCount) : 1;
        monthlyData[key].Expense += items * expenseStore.autoOverheadRate;
      }
    }
  });

  // Aggregate expenses data
  expenseStore.expenses.forEach((exp) => {
    const d = toDate(exp.dateTime);
    if (!d || isNaN(d.getTime())) return;
    const key = format(d, "yyyy-MM");
    const amt = Number(exp.amount) || 0;

    if (monthlyData[key]) {
      monthlyData[key].Expense += amt;
    }
  });

  // Prepare labels and data
  const labels = monthsRange.map((month) => {
    const monthIndex = month.getMonth();
    return monthNamesShort[monthIndex];
  });

  const dataCOD = monthsRange.map((month) => {
    const key = format(month, "yyyy-MM");
    return monthlyData[key].COD;
  });

  const dataTransfer = monthsRange.map((month) => {
    const key = format(month, "yyyy-MM");
    return monthlyData[key].Transfer;
  });

  const dataExpense = monthsRange.map((month) => {
    const key = format(month, "yyyy-MM");
    return monthlyData[key].Expense;
  });

  chartData.value = {
    labels: labels,
    datasets: [
      {
        label: "โอนเงิน",
        backgroundColor: "#4f46e5", // Indigo-600
        data: dataTransfer,
        borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
        stack: "sales",
      },
      {
        label: "COD",
        backgroundColor: "#f59e0b", // Amber-500
        data: dataCOD,
        borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
        stack: "sales",
      },
      {
        label: "รายจ่าย",
        backgroundColor: "#f43f5e", // Rose-500
        data: dataExpense,
        borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
        stack: "expenses",
      },
    ],
  };
};

const prepareDailyChart = (transactions, start, end) => {
  const range = selectedTimeRange.value;

  // Guard: start and end must be valid dates
  if (!start || !end) return;

  // Generate days in range
  const daysRange = eachDayOfInterval({ start, end });

  // Initialize daily data
  const dailyData = {};
  daysRange.forEach((day) => {
    const key = format(day, "yyyy-MM-dd");
    dailyData[key] = { COD: 0, Transfer: 0, Expense: 0 };
  });

  // Aggregate sales data
  transactions.forEach((tx) => {
    const key = format(tx.dateTime, "yyyy-MM-dd");
    const type = tx.type === "COD" ? "COD" : "Transfer";
    const amt = Number(tx.amount) || 0;

    if (dailyData[key]) {
      dailyData[key][type] += amt;
      if (expenseStore.autoOverheadEnabled && expenseStore.autoOverheadRate > 0) {
        const items = Number(tx.itemCount) > 0 ? Number(tx.itemCount) : 1;
        dailyData[key].Expense += items * expenseStore.autoOverheadRate;
      }
    }
  });

  // Aggregate expense data
  expenseStore.expenses.forEach((exp) => {
    const d = toDate(exp.dateTime);
    if (!d || isNaN(d.getTime())) return;
    const key = format(d, "yyyy-MM-dd");
    const amt = Number(exp.amount) || 0;

    if (dailyData[key]) {
      dailyData[key].Expense += amt;
    }
  });

  // Prepare labels based on range
  let labels;
  if (range === "thisWeek" || range === "today") {
    // Show day names (จันทร์, อังคาร...)
    labels = daysRange.map((day) => {
      const dayIndex = day.getDay();
      return dayNamesShort[dayIndex];
    });
  } else {
    // This Month / Select Month / Custom <= 60 days - show day numbers (1, 2, 3...)
    labels = daysRange.map((day) => day.getDate().toString());
  }

  const dataCOD = daysRange.map((day) => {
    const key = format(day, "yyyy-MM-dd");
    return dailyData[key].COD;
  });

  const dataTransfer = daysRange.map((day) => {
    const key = format(day, "yyyy-MM-dd");
    return dailyData[key].Transfer;
  });

  const dataExpense = daysRange.map((day) => {
    const key = format(day, "yyyy-MM-dd");
    return dailyData[key].Expense;
  });

  chartData.value = {
    labels: labels,
    datasets: [
      {
        label: "โอนเงิน",
        backgroundColor: "#4f46e5", // Indigo-600
        data: dataTransfer,
        borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
        stack: "sales",
      },
      {
        label: "COD",
        backgroundColor: "#f59e0b", // Amber-500
        data: dataCOD,
        borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
        stack: "sales",
      },
      {
        label: "รายจ่าย",
        backgroundColor: "#f43f5e", // Rose-500
        data: dataExpense,
        borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
        stack: "expenses",
      },
    ],
  };
};

// Watchers
watch(selectedTimeRange, (newVal) => {
  if (newVal !== "custom") {
    fetchData();
  }
});

watch([selectedMonth, selectedYear], () => {
  if (selectedTimeRange.value === "selectMonth" || selectedTimeRange.value === "selectYear") {
    fetchData();
  }
});

onMounted(() => {
  fetchData();
});

// Utilities

const formatDate = formatThaiDateTime;
</script>

<style scoped>
.animate-fade-in-up {
  animation: fadeInUp 0.5s ease-out;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
