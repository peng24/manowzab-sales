<template>
  <div class="container mx-auto max-w-7xl py-1 md:py-2 space-y-4 print:max-w-none print:m-0 print:p-0 print:space-y-0">
    <!-- ========================================== -->
    <!-- SCREEN-ONLY UI (HIDDEN WHEN PRINTING)      -->
    <!-- ========================================== -->
    <div class="space-y-4 print:hidden">
      <!-- 1. Header & Year Selector Card -->
      <div
        class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-gray-100 bg-white p-4 md:p-5 shadow-sm"
      >
        <div class="flex items-center gap-3.5">
          <div
            class="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/20 shrink-0"
          >
            <Gift class="h-6 w-6" />
          </div>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                Lucky Draw
              </span>
              <span class="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                1 คน = 1 ฉลาก
              </span>
            </div>
            <h1 class="text-xl md:text-2xl font-black text-gray-900 leading-tight mt-1">
              โหมดจับฉลากลูกค้า
            </h1>
            <p class="text-xs text-gray-500 mt-0.5">
              ลิสรายชื่อลูกค้ายอดซื้อสูงสุด (ไม่ต้องทำฉลาก) และทำฉลากพร้อมปริ้นสำหรับลูกค้าทุกคนในปีที่เลือก
            </p>
          </div>
        </div>

        <!-- Year Selector & Refresh -->
        <div class="flex flex-wrap items-center gap-2.5">
          <div class="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl p-1 px-2.5">
            <Calendar class="h-4 w-4 text-gray-500" />
            <span class="text-xs font-semibold text-gray-600">ปีที่ซื้อ:</span>
            <select
              v-model="selectedYear"
              aria-label="เลือกปี พ.ศ."
              class="rounded-lg border-0 bg-transparent py-1 pr-6 pl-1 text-xs font-black text-gray-900 focus:ring-0 cursor-pointer"
            >
              <option v-for="yr in yearOptions" :key="yr" :value="yr">
                พ.ศ. {{ yr + 543 }}{{ yr === currentYear ? " (ปีนี้)" : "" }}
              </option>
            </select>
          </div>

          <router-link
            to="/customer-sync"
            class="flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
            title="ดึงเบอร์โทร ชื่อผู้รับ และแบล็กลิสต์จาก manowzab-v4"
          >
            <span>🍋 Sync เบอร์จาก v4</span>
          </router-link>

          <button
            type="button"
            @click="loadData()"
            :disabled="loading"
            class="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': loading }" />
            <span>{{ loading ? "กำลังโหลด..." : "รีเฟรชข้อมูล" }}</span>
          </button>
        </div>
      </div>

      <!-- Error State -->
      <div
        v-if="loadError"
        role="alert"
        class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center justify-between gap-3"
      >
        <span>โหลดข้อมูลลูกค้าไม่สำเร็จ: {{ loadError }}</span>
        <button
          type="button"
          @click="loadData()"
          class="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer shrink-0"
        >
          ลองอีกครั้ง
        </button>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="flex h-64 w-full items-center justify-center">
        <div class="flex flex-col items-center gap-2">
          <div class="h-8 w-8 animate-spin rounded-full border-4 border-amber-500 border-t-transparent"></div>
          <p class="text-sm text-gray-500">กำลังรวบรวมรายชื่อลูกค้าและเบอร์โทร ประจำปี พ.ศ. {{ selectedYear + 543 }}...</p>
        </div>
      </div>

      <div v-else-if="!loadError" class="space-y-4 animate-fade-in-up">
        <!-- 2. Summary KPI Cards -->
        <div class="grid gap-3 grid-cols-1 sm:grid-cols-3">
          <div class="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  ลูกค้าที่ซื้อในปี พ.ศ. {{ selectedYear + 543 }}
                </span>
                <h3 class="mt-1 text-2xl font-black text-gray-900">
                  {{ formatCurrency(stats.totalCustomers) }} <span class="text-sm font-bold text-gray-500">คน</span>
                </h3>
              </div>
              <div class="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                <Users class="h-5 w-5" />
              </div>
            </div>
            <p class="mt-2 border-t border-gray-100 pt-2 text-xs text-gray-500">
              สิทธิ์จับฉลาก 1 คน = 1 ฉลาก
              <span v-if="stats.skippedUnnamedCount > 0" class="text-amber-600 font-medium">
                (ไม่รวมไม่ระบุชื่อ {{ stats.skippedUnnamedCount }} รายการ)
              </span>
            </p>
          </div>

          <div class="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                  ข้อมูลเบอร์โทรศัพท์
                </span>
                <h3 class="mt-1 text-2xl font-black text-gray-900">
                  {{ formatCurrency(stats.customersWithPhone) }}
                  <span class="text-sm font-bold text-gray-400">/ {{ formatCurrency(stats.totalCustomers) }}</span>
                </h3>
              </div>
              <div class="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                <Phone class="h-5 w-5" />
              </div>
            </div>
            <div class="mt-2 border-t border-gray-100 pt-2 text-xs flex items-center justify-between">
              <span v-if="stats.customersWithoutPhone === 0" class="text-emerald-600 font-semibold">
                มีเบอร์โทรครบทุกคนแล้ว
              </span>
              <template v-else>
                <span class="text-amber-700 font-semibold">
                  ยังไม่มีเบอร์ {{ stats.customersWithoutPhone }} คน
                </span>
                <button
                  type="button"
                  @click="jumpToMissingPhones"
                  class="text-blue-600 hover:underline font-bold cursor-pointer"
                >
                  ดูรายชื่อ →
                </button>
              </template>
            </div>
          </div>

          <div class="rounded-2xl border border-amber-100 bg-white p-4 shadow-sm">
            <div class="flex items-start justify-between">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                  ยอดซื้อรวมทั้งปี
                </span>
                <h3 class="mt-1 text-2xl font-black text-gray-900">
                  ฿{{ formatCurrency(stats.totalRevenue) }}
                </h3>
              </div>
              <div class="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                <Trophy class="h-5 w-5" />
              </div>
            </div>
            <p class="mt-2 border-t border-gray-100 pt-2 text-xs text-gray-500">
              {{ formatCurrency(stats.totalOrders) }} ออเดอร์
              <span v-if="stats.totalCustomers > 0">
                • เฉลี่ย ฿{{ formatCurrency(Math.round(stats.totalRevenue / stats.totalCustomers)) }}/คน
              </span>
            </p>
          </div>
        </div>

        <!-- 3. Mode Switcher Tabs -->
        <div class="flex flex-col sm:flex-row gap-2 rounded-2xl bg-white p-1.5 border border-gray-200 shadow-sm">
          <button
            type="button"
            @click="activeTab = 'top'"
            class="flex-1 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-all cursor-pointer"
            :class="
              activeTab === 'top'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-orange-500/20'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            "
          >
            <Trophy class="h-4 w-4 shrink-0" />
            <span>ลูกค้าซื้อสูงสุด (ลิสรายชื่อ ไม่ทำฉลาก)</span>
            <span
              class="rounded-full px-2 py-0.5 text-xs font-black"
              :class="activeTab === 'top' ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
            >
              Top {{ topSpenders.length }}
            </span>
          </button>

          <button
            type="button"
            @click="activeTab = 'tickets'"
            class="flex-1 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-all cursor-pointer"
            :class="
              activeTab === 'tickets'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            "
          >
            <Ticket class="h-4 w-4 shrink-0" />
            <span>ฉลากพร้อมปริ้น (ทุกคนปีนี้ · 1 คน 1 ฉลาก)</span>
            <span
              class="rounded-full px-2 py-0.5 text-xs font-black"
              :class="activeTab === 'tickets' ? 'bg-white/25 text-white' : 'bg-blue-100 text-blue-800'"
            >
              {{ activeTickets.length }} ใบ
            </span>
          </button>
        </div>

        <!-- ========================================== -->
        <!-- TAB 1: TOP SPENDERS (RANKED LIST ONLY)     -->
        <!-- ========================================== -->
        <section v-if="activeTab === 'top'" class="space-y-4">
          <!-- Controls Bar -->
          <div class="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm space-y-3">
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <!-- Top N Selector -->
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-bold text-gray-600">แสดงอันดับ:</span>
                <div class="flex flex-wrap items-center rounded-xl bg-gray-100 p-1 gap-0.5 text-xs font-bold">
                  <button
                    v-for="preset in topPresets"
                    :key="preset.value"
                    type="button"
                    @click="selectTopPreset(preset.value)"
                    class="rounded-lg px-2.5 py-1.5 transition-all cursor-pointer"
                    :class="
                      topCount === preset.value
                        ? 'bg-white text-amber-700 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    "
                  >
                    {{ preset.label }}
                  </button>
                </div>
                <div class="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1">
                  <span class="text-xs text-gray-500">กำหนดเอง:</span>
                  <input
                    type="number"
                    min="1"
                    :max="Math.max(1, rankedCustomers.length)"
                    v-model.number="customTopInput"
                    @change="applyCustomTop"
                    aria-label="กำหนดจำนวนอันดับยอดซื้อสูงสุด"
                    class="w-16 rounded-md border-0 bg-transparent p-0.5 text-xs font-bold text-gray-900 text-center focus:ring-0"
                  />
                  <span class="text-xs text-gray-500">คน</span>
                </div>
              </div>

              <!-- Action Buttons -->
              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  @click="copyTopSpendersList"
                  :disabled="topSpenders.length === 0"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <component :is="copiedTop ? Check : Copy" class="h-4 w-4" />
                  <span>{{ copiedTop ? "คัดลอกแล้ว!" : "คัดลอกรายชื่อ" }}</span>
                </button>
                <button
                  type="button"
                  @click="exportTopSpendersExcel"
                  :disabled="topSpenders.length === 0 || exportingExcel"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download class="h-4 w-4" />
                  <span>ส่งออก Excel</span>
                </button>
              </div>
            </div>

            <!-- Search in Top Spenders -->
            <div class="relative max-w-md">
              <Search class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                v-model="topSearchQuery"
                type="text"
                placeholder="ค้นหาชื่อลูกค้า หรือ เบอร์โทร..."
                class="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 py-2 text-sm focus:border-amber-500 focus:bg-white focus:ring-amber-500"
              />
              <button
                v-if="topSearchQuery"
                type="button"
                @click="topSearchQuery = ''"
                aria-label="ล้างคำค้นหา"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X class="h-4 w-4" />
              </button>
            </div>
          </div>

          <!-- Ranked List Card -->
          <div class="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            <div v-if="filteredTopSpenders.length === 0" class="px-6 py-12 text-center text-sm text-gray-500">
              ไม่พบข้อมูลลูกค้าในปี พ.ศ. {{ selectedYear + 543 }}
            </div>

            <template v-else>
              <!-- Mobile Card View -->
              <div class="divide-y divide-gray-100 md:hidden">
                <div
                  v-for="customer in filteredTopSpenders"
                  :key="'top-mob-' + customer.name"
                  class="p-4 space-y-2 hover:bg-amber-50/30 transition-colors"
                >
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                      <div
                        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black"
                        :class="rankBadgeClass(customer.rank)"
                      >
                        {{ rankBadgeLabel(customer.rank) }}
                      </div>
                      <div class="min-w-0">
                        <router-link
                          :to="{ name: 'CustomerDetail', params: { name: customer.name } }"
                          class="text-sm font-bold text-blue-600 hover:underline block truncate"
                        >
                          {{ customer.name }}
                        </router-link>
                        <div v-if="customer.contactChannel || customer.isBlacklisted" class="mt-0.5 flex items-center gap-1 flex-wrap">
                          <span
                            v-if="customer.contactChannel"
                            class="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700"
                          >
                            {{ customer.contactChannel }}
                          </span>
                          <span
                            v-if="customer.isBlacklisted"
                            :title="customer.blacklistReason || 'ติดแบล็กลิสต์ใน v4'"
                            class="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700"
                          >
                            🚫 Blacklist
                          </span>
                        </div>
                        <div class="mt-0.5 flex items-center gap-2 text-xs text-gray-500">
                          <a
                            v-if="customer.phoneNumber"
                            :href="'tel:' + customer.phoneNumber"
                            class="text-gray-600 hover:text-blue-600 font-medium"
                          >
                            📞 {{ formatPhoneDisplay(customer.phoneNumber) }}
                          </a>
                          <button
                            v-else
                            type="button"
                            @click="quickEditPhone(customer)"
                            class="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 cursor-pointer"
                          >
                            <Plus class="h-3 w-3" /> เพิ่มเบอร์
                          </button>
                        </div>
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-base font-black text-gray-900">
                        ฿{{ formatCurrency(customer.totalAmount) }}
                      </p>
                      <p class="text-[11px] text-gray-500">
                        {{ customer.orderCount }} ออเดอร์ · {{ customer.totalItems }} ตัว
                      </p>
                    </div>
                  </div>
                  <div class="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div
                      class="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                      :style="{ width: spendBarPercent(customer.totalAmount) + '%' }"
                    ></div>
                  </div>
                </div>
              </div>

              <!-- Desktop Table View -->
              <div class="hidden md:block overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200">
                  <thead class="bg-gray-50">
                    <tr>
                      <th class="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-gray-500 w-20">
                        อันดับ
                      </th>
                      <th class="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                        ชื่อลูกค้า
                      </th>
                      <th class="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                        เบอร์โทรศัพท์
                      </th>
                      <th class="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-gray-500">
                        ออเดอร์ / จำนวนตัว
                      </th>
                      <th class="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                        ซื้อล่าสุด
                      </th>
                      <th class="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-gray-500 w-52">
                        ยอดซื้อรวม (มูลค่า)
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100 bg-white">
                    <tr
                      v-for="customer in filteredTopSpenders"
                      :key="'top-' + customer.name"
                      class="hover:bg-amber-50/40 transition-colors"
                      :class="customer.rank <= 3 ? 'bg-amber-50/20' : ''"
                    >
                      <td class="px-5 py-3.5 whitespace-nowrap text-center">
                        <span
                          class="inline-flex h-8 min-w-[2rem] items-center justify-center rounded-xl px-2 text-xs font-black"
                          :class="rankBadgeClass(customer.rank)"
                        >
                          {{ rankBadgeLabel(customer.rank) }}
                        </span>
                      </td>
                      <td class="px-5 py-3.5 whitespace-nowrap">
                        <router-link
                          :to="{ name: 'CustomerDetail', params: { name: customer.name } }"
                          class="text-sm font-bold text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {{ customer.name }}
                        </router-link>
                        <div v-if="customer.contactChannel || customer.isBlacklisted" class="mt-0.5 flex items-center gap-1 flex-wrap">
                          <span
                            v-if="customer.contactChannel"
                            class="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700"
                          >
                            {{ customer.contactChannel }}
                          </span>
                          <span
                            v-if="customer.isBlacklisted"
                            :title="customer.blacklistReason || 'ติดแบล็กลิสต์ใน v4'"
                            class="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700"
                          >
                            🚫 Blacklist
                          </span>
                        </div>
                      </td>
                      <td class="px-5 py-3.5 whitespace-nowrap text-sm">
                        <div class="flex items-center gap-2">
                          <span v-if="customer.phoneNumber" class="font-medium text-gray-700 font-mono">
                            {{ formatPhoneDisplay(customer.phoneNumber) }}
                          </span>
                          <button
                            v-else
                            type="button"
                            @click="quickEditPhone(customer)"
                            class="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            <Plus class="h-3.5 w-3.5" /> เพิ่มเบอร์โทร
                          </button>
                        </div>
                      </td>
                      <td class="px-5 py-3.5 whitespace-nowrap text-center text-xs text-gray-600 font-medium">
                        <span class="rounded-full bg-gray-100 px-2.5 py-1 font-bold text-gray-800">
                          {{ customer.orderCount }} ครั้ง
                        </span>
                        <span class="ml-1 text-gray-400">({{ customer.totalItems }} ตัว)</span>
                      </td>
                      <td class="px-5 py-3.5 whitespace-nowrap text-xs text-gray-500">
                        {{ customer.lastPurchaseDate ? formatThaiShortDate(customer.lastPurchaseDate) : "-" }}
                      </td>
                      <td class="px-5 py-3.5 whitespace-nowrap text-right">
                        <div class="text-sm font-black text-gray-900">
                          ฿{{ formatCurrency(customer.totalAmount) }}
                        </div>
                        <div class="mt-1 h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                          <div
                            class="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 ml-auto"
                            :style="{ width: spendBarPercent(customer.totalAmount) + '%' }"
                          ></div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>
          </div>
        </section>

        <!-- ========================================== -->
        <!-- TAB 2: PRINTABLE RAFFLE TICKETS (1:1 A4)   -->
        <!-- ========================================== -->
        <section v-if="activeTab === 'tickets'" class="space-y-4">
          <!-- Ticket Settings & Print Action Card -->
          <div class="rounded-2xl border border-gray-200 bg-white p-4 md:p-5 shadow-sm space-y-4">
            <!-- Top Row: Print CTA & Count -->
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-gray-100">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="text-base font-black text-gray-900">
                    ฉลากจับรางวัล ปี พ.ศ. {{ selectedYear + 543 }}
                  </h2>
                  <span class="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-black text-blue-800">
                    พร้อมปริ้น {{ formatCurrency(activeTickets.length) }} ฉลาก
                  </span>
                  <span class="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-bold text-gray-700">
                    ≈ {{ printPages.length }} หน้า A4
                  </span>
                </div>
                <p class="text-xs text-gray-500 mt-0.5">
                  ลูกค้า 1 คน = 1 ฉลาก แสดงชื่อลูกค้า + เบอร์โทรศัพท์ พร้อมเส้นประสำหรับตัดกระดาษ A4
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  @click="exportTicketsExcel"
                  :disabled="activeTickets.length === 0 || exportingExcel"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download class="h-4 w-4" />
                  <span>Excel รายชื่อฉลาก</span>
                </button>
                <button
                  type="button"
                  @click="handlePrintTickets"
                  :disabled="activeTickets.length === 0"
                  class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Printer class="h-4 w-4" />
                  <span>ปริ้นฉลากทั้งหมด ({{ formatCurrency(activeTickets.length) }} ใบ)</span>
                </button>
              </div>
            </div>

            <!-- Middle Row: Layout, Sort, Phone Filter -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <!-- A4 Density -->
              <div class="space-y-1.5">
                <label class="block text-xs font-bold text-gray-600">ขนาดฉลากต่อหน้า A4</label>
                <div class="grid grid-cols-3 rounded-xl bg-gray-100 p-1 gap-1 text-xs font-bold">
                  <button
                    v-for="layout in Object.values(TICKET_LAYOUTS)"
                    :key="layout.key"
                    type="button"
                    @click="selectedLayoutKey = layout.key"
                    class="rounded-lg px-2 py-1.5 transition-all cursor-pointer text-center"
                    :class="
                      selectedLayoutKey === layout.key
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    "
                  >
                    {{ layout.shortLabel }}
                  </button>
                </div>
              </div>

              <!-- Sort Order -->
              <div class="space-y-1.5">
                <label class="block text-xs font-bold text-gray-600">การเรียงลำดับฉลาก</label>
                <div class="grid grid-cols-3 rounded-xl bg-gray-100 p-1 gap-1 text-xs font-bold">
                  <button
                    type="button"
                    @click="ticketSortBy = 'name'"
                    class="rounded-lg px-2 py-1.5 transition-all cursor-pointer"
                    :class="ticketSortBy === 'name' ? 'bg-white text-blue-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'"
                  >
                    ก-ฮ
                  </button>
                  <button
                    type="button"
                    @click="ticketSortBy = 'amount'"
                    class="rounded-lg px-2 py-1.5 transition-all cursor-pointer"
                    :class="ticketSortBy === 'amount' ? 'bg-white text-blue-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'"
                  >
                    ยอดซื้อ
                  </button>
                  <button
                    type="button"
                    @click="triggerShuffle"
                    class="rounded-lg px-2 py-1.5 transition-all cursor-pointer inline-flex items-center justify-center gap-1"
                    :class="ticketSortBy === 'random' ? 'bg-white text-blue-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'"
                  >
                    <Shuffle class="h-3 w-3" /> สุ่ม
                  </button>
                </div>
              </div>

              <!-- Phone Filter -->
              <div class="space-y-1.5">
                <label class="block text-xs font-bold text-gray-600">กรองข้อมูลเบอร์โทร</label>
                <div class="grid grid-cols-3 rounded-xl bg-gray-100 p-1 gap-1 text-xs font-bold">
                  <button
                    type="button"
                    @click="phoneFilter = 'all'"
                    class="rounded-lg px-2 py-1.5 transition-all cursor-pointer"
                    :class="phoneFilter === 'all' ? 'bg-white text-blue-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'"
                  >
                    ทุกคน
                  </button>
                  <button
                    type="button"
                    @click="phoneFilter = 'hasPhone'"
                    class="rounded-lg px-2 py-1.5 transition-all cursor-pointer"
                    :class="phoneFilter === 'hasPhone' ? 'bg-white text-emerald-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'"
                  >
                    มีเบอร์
                  </button>
                  <button
                    type="button"
                    @click="phoneFilter = 'noPhone'"
                    class="rounded-lg px-2 py-1.5 transition-all cursor-pointer"
                    :class="phoneFilter === 'noPhone' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-600 hover:text-gray-900'"
                  >
                    ไม่มีเบอร์
                  </button>
                </div>
              </div>
            </div>

            <!-- Options Checkboxes & Search -->
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-gray-100">
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-gray-700">
                <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    v-model="showShopHeader"
                    type="checkbox"
                    class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>แสดงหัวฉลากชื่อร้าน</span>
                </label>

                <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    v-model="showTicketNumber"
                    type="checkbox"
                    class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>แสดงเลขที่ฉลาก (#001)</span>
                </label>

                <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    v-model="excludeTopFromTickets"
                    type="checkbox"
                    class="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span>ไม่รวมลูกค้า Top</span>
                  <input
                    v-if="excludeTopFromTickets"
                    v-model.number="excludeTopCountInput"
                    type="number"
                    min="1"
                    :max="Math.max(1, rankedCustomers.length)"
                    aria-label="จำนวน Top Spenders ที่ไม่รวมในฉลาก"
                    class="w-14 rounded-lg border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-center text-xs font-bold text-amber-900 focus:border-amber-500 focus:ring-amber-500"
                  />
                  <span v-else class="text-gray-400">({{ excludeTopCountInput }} อันดับแรก)</span>
                </label>

                <label
                  v-if="blacklistedCount > 0"
                  class="inline-flex items-center gap-1.5 cursor-pointer select-none text-red-700 font-bold"
                >
                  <input
                    v-model="excludeBlacklisted"
                    type="checkbox"
                    class="rounded border-red-300 text-red-600 focus:ring-red-500"
                  />
                  <span>ไม่รวม Blacklist ({{ blacklistedCount }} คน)</span>
                </label>
              </div>

              <!-- Search Preview & Excluded Reset -->
              <div class="flex flex-wrap items-center gap-2">
                <div
                  v-if="excludedNames.size > 0"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-xs font-semibold text-amber-800"
                >
                  <span>คัดออกแล้ว {{ excludedNames.size }} คน</span>
                  <button
                    type="button"
                    @click="resetExcluded"
                    class="inline-flex items-center gap-0.5 text-blue-700 hover:underline font-bold cursor-pointer"
                  >
                    <RotateCcw class="h-3 w-3" /> คืนค่า
                  </button>
                </div>

                <div class="relative w-full sm:w-64">
                  <Search class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    v-model="ticketSearchQuery"
                    type="text"
                    placeholder="ค้นหาชื่อ/เบอร์ในตัวอย่าง..."
                    class="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 py-1.5 text-xs focus:border-blue-500 focus:bg-white focus:ring-blue-500"
                  />
                  <button
                    v-if="ticketSearchQuery"
                    type="button"
                    @click="ticketSearchQuery = ''"
                    aria-label="ล้างคำค้นหา"
                    class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Missing Phone Info Banner (when relevant) -->
          <div
            v-if="missingPhoneInActiveTickets > 0 && phoneFilter !== 'hasPhone'"
            class="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2"
          >
            <div class="flex items-center gap-2">
              <AlertCircle class="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                มีลูกค้า <strong>{{ missingPhoneInActiveTickets }} คน</strong> ในชุดฉลากนี้ที่ยังไม่ได้บันทึกเบอร์โทร
                (สามารถกด <strong>"+ เพิ่มเบอร์"</strong> บนใบฉลากเพื่อเติมเบอร์ก่อนปริ้นได้ทันที)
              </span>
            </div>
            <div class="flex items-center gap-2">
              <router-link
                to="/customer-sync"
                class="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-indigo-700"
              >
                🍋 Sync เบอร์จาก v4
              </router-link>
              <button
                v-if="phoneFilter !== 'noPhone'"
                type="button"
                @click="phoneFilter = 'noPhone'"
                class="rounded-lg bg-white border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                กรองเฉพาะที่ไม่มีเบอร์
              </button>
            </div>
          </div>

          <!-- On-Screen A4 Ticket Preview -->
          <div class="rounded-2xl border border-gray-200 bg-white p-4 md:p-5 shadow-sm space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div class="text-xs font-bold text-gray-700 flex items-center gap-2">
                <span>ตัวอย่างฉลากก่อนปริ้น (A4)</span>
                <span v-if="ticketSearchQuery.trim()" class="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">
                  พบ {{ previewTickets.length }} ใบจากคำค้นหา (ตอนปริ้นจะพิมพ์ครบทั้ง {{ activeTickets.length }} ใบ)
                </span>
              </div>

              <!-- Preview Pagination -->
              <div v-if="previewTotalPages > 1" class="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  @click="showAllPreviewPages = !showAllPreviewPages"
                  class="rounded-lg border border-gray-200 px-2.5 py-1 font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  {{ showAllPreviewPages ? "ดูทีละหน้า A4" : `ดูทั้งหมด (${previewTotalPages} หน้า)` }}
                </button>
                <template v-if="!showAllPreviewPages">
                  <button
                    type="button"
                    @click="previewPage = Math.max(1, previewPage - 1)"
                    :disabled="previewPage <= 1"
                    class="rounded-lg border border-gray-200 p-1 text-gray-600 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                    aria-label="หน้าก่อนหน้า"
                  >
                    <ChevronLeft class="h-4 w-4" />
                  </button>
                  <span class="font-bold text-gray-800">
                    หน้า {{ Math.min(previewPage, previewTotalPages) }} / {{ previewTotalPages }}
                  </span>
                  <button
                    type="button"
                    @click="previewPage = Math.min(previewTotalPages, previewPage + 1)"
                    :disabled="previewPage >= previewTotalPages"
                    class="rounded-lg border border-gray-200 p-1 text-gray-600 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                    aria-label="หน้าถัดไป"
                  >
                    <ChevronRight class="h-4 w-4" />
                  </button>
                </template>
              </div>
            </div>

            <div v-if="previewTickets.length === 0" class="py-12 text-center text-sm text-gray-500">
              ไม่มีฉลากตามเงื่อนไขที่เลือก
            </div>

            <!-- Ticket Cards Grid -->
            <div
              v-else
              class="grid gap-2.5"
              :class="
                currentLayout.cols === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              "
            >
              <div
                v-for="ticket in visiblePreviewTickets"
                :key="'prev-' + ticket.name"
                class="group relative flex flex-col justify-between rounded-xl border-2 border-dashed border-gray-300 bg-gray-50/40 p-3.5 text-center hover:border-blue-400 hover:bg-blue-50/20 transition-colors"
                :class="currentLayout.key === 'large' ? 'min-h-[126px]' : 'min-h-[104px]'"
              >
                <!-- Exclude button (hover/mobile visible) -->
                <button
                  type="button"
                  @click="excludeCustomer(ticket.name)"
                  title="นำรายชื่อนี้ออกจากชุดฉลาก"
                  aria-label="นำรายชื่อนี้ออกจากชุดฉลาก"
                  class="absolute top-1.5 right-1.5 rounded-full p-1 text-gray-300 hover:bg-red-50 hover:text-red-500 transition-colors cursor-pointer"
                >
                  <X class="h-3.5 w-3.5" />
                </button>

                <!-- Ticket Top Meta -->
                <div class="flex items-center justify-between text-[10px] font-semibold text-gray-400 pr-5">
                  <span v-if="showTicketNumber" class="font-mono font-bold text-gray-500">
                    #{{ String(ticket.ticketNo).padStart(3, "0") }}
                  </span>
                  <span v-else></span>
                  <span v-if="showShopHeader" class="truncate">
                    ร้านมะนาวแซ่บ · ปี {{ selectedYear + 543 }}
                  </span>
                </div>

                <!-- Customer Name -->
                <div class="my-1.5 px-1 space-y-1">
                  <p
                    class="font-black text-gray-900 break-words leading-snug"
                    :class="currentLayout.key === 'large' ? 'text-lg' : 'text-base'"
                  >
                    {{ ticket.name }}
                  </p>
                  <span
                    v-if="ticket.isBlacklisted"
                    :title="ticket.blacklistReason || 'ติดแบล็กลิสต์ใน v4'"
                    class="inline-block rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700"
                  >
                    🚫 Blacklist
                  </span>
                </div>

                <!-- Customer Phone -->
                <div class="pt-1 border-t border-dashed border-gray-200 flex items-center justify-center">
                  <span
                    v-if="ticket.formattedPhone"
                    class="font-mono font-bold text-gray-700"
                    :class="currentLayout.key === 'large' ? 'text-sm' : 'text-xs'"
                  >
                    ☎ {{ ticket.formattedPhone }}
                  </span>
                  <button
                    v-else
                    type="button"
                    @click="quickEditPhone(ticket)"
                    class="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 cursor-pointer"
                  >
                    <Plus class="h-3 w-3" /> เพิ่มเบอร์โทร
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- ========================================== -->
    <!-- PRINT-ONLY A4 SHEET (ALL ACTIVE TICKETS)   -->
    <!-- ========================================== -->
    <div class="hidden print:block print-ticket-sheet" aria-hidden="true">
      <div
        v-for="(pageTickets, pageIndex) in printPages"
        :key="'print-page-' + pageIndex"
        class="print-page"
        :class="'print-layout-' + currentLayout.key"
      >
        <div
          v-for="ticket in pageTickets"
          :key="'print-ticket-' + ticket.name"
          class="print-ticket"
        >
          <div v-if="showShopHeader || showTicketNumber" class="print-ticket-meta">
            <span v-if="showTicketNumber" class="print-ticket-no">
              #{{ String(ticket.ticketNo).padStart(3, "0") }}
            </span>
            <span v-if="showShopHeader" class="print-ticket-shop">
              ร้านมะนาวแซ่บ • ปี {{ selectedYear + 543 }}
            </span>
          </div>

          <div class="print-ticket-name">
            {{ ticket.name }}
          </div>

          <div class="print-ticket-phone">
            {{ ticket.formattedPhone ? `โทร ${ticket.formattedPhone}` : "ไม่มีเบอร์โทร" }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from "vue";
import Swal from "sweetalert2";
import {
  Gift,
  Trophy,
  Ticket,
  Printer,
  Copy,
  Check,
  Download,
  Calendar,
  RefreshCw,
  Search,
  Phone,
  Users,
  Shuffle,
  RotateCcw,
  X,
  Plus,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-vue-next";
import { getAllSales, getCustomersByNames, upsertCustomer } from "../services/salesService.js";
import { useCustomerStore } from "../stores/customerStore.js";
import { formatCurrency, escapeHtml } from "../utils/formatUtils.js";
import { formatThaiShortDate } from "../utils/dateUtils.js";
import {
  TICKET_LAYOUTS,
  extractUniqueCustomerNames,
  aggregateYearlyCustomers,
  getTopSpenders,
  buildRaffleTickets,
  chunkIntoPages,
  shuffleNames,
  formatPhoneDisplay,
  formatTopSpendersText,
} from "../utils/luckyDrawUtils.js";

const customerStore = useCustomerStore();

// --- Year & Data State ---
const currentYear = new Date().getFullYear();
const selectedYear = ref(currentYear);
const yearOptions = computed(() => {
  const list = [];
  for (let y = currentYear + 1; y >= currentYear - 4; y--) {
    list.push(y);
  }
  return list;
});

const loading = ref(false);
const loadError = ref("");
const rawSales = ref([]);
const customerProfiles = ref(new Map());
let fetchGeneration = 0;

// --- UI State ---
const activeTab = ref("top"); // 'top' | 'tickets'
const exportingExcel = ref(false);

// Top Spenders Controls
const topPresets = [
  { value: 5, label: "Top 5" },
  { value: 10, label: "Top 10" },
  { value: 20, label: "Top 20" },
  { value: 50, label: "Top 50" },
  { value: 0, label: "ทั้งหมด" },
];
const topCount = ref(10);
const customTopInput = ref(10);
const topSearchQuery = ref("");
const copiedTop = ref(false);

// Ticket Controls
const selectedLayoutKey = ref("standard");
const ticketSortBy = ref("name"); // 'name' | 'amount' | 'random'
const shuffleOrder = ref([]);
const phoneFilter = ref("all"); // 'all' | 'hasPhone' | 'noPhone'
const showShopHeader = ref(true);
const showTicketNumber = ref(true);
const excludeTopFromTickets = ref(false);
const excludeTopCountInput = ref(10);
const excludeBlacklisted = ref(true);
const excludedNames = ref(new Set());
const ticketSearchQuery = ref("");
const previewPage = ref(1);
const showAllPreviewPages = ref(false);

// --- Computed Aggregation ---
const aggregated = computed(() =>
  aggregateYearlyCustomers(rawSales.value, customerProfiles.value)
);

const rankedCustomers = computed(() => aggregated.value.customers);
const stats = computed(() => aggregated.value.stats);

const maxSpendAmount = computed(() =>
  rankedCustomers.value.length > 0 ? rankedCustomers.value[0].totalAmount : 0
);

const topSpenders = computed(() =>
  getTopSpenders(rankedCustomers.value, topCount.value)
);

const filteredTopSpenders = computed(() => {
  const q = topSearchQuery.value.trim().toLowerCase();
  if (!q) return topSpenders.value;
  return topSpenders.value.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (c.phoneNumber || "").toLowerCase().includes(q)
  );
});

const currentLayout = computed(
  () => TICKET_LAYOUTS[selectedLayoutKey.value] || TICKET_LAYOUTS.standard
);

const blacklistedCount = computed(
  () => rankedCustomers.value.filter((c) => c.isBlacklisted).length
);

const activeTickets = computed(() =>
  buildRaffleTickets(rankedCustomers.value, {
    excludeTopCount: excludeTopFromTickets.value
      ? Math.max(0, Number(excludeTopCountInput.value) || 0)
      : 0,
    excludeBlacklisted: excludeBlacklisted.value,
    excludedNames: excludedNames.value,
    phoneFilter: phoneFilter.value,
    sortBy: ticketSortBy.value,
    shuffleOrder: shuffleOrder.value,
  })
);

const missingPhoneInActiveTickets = computed(
  () => activeTickets.value.filter((t) => !t.phoneNumber).length
);

const previewTickets = computed(() => {
  const q = ticketSearchQuery.value.trim().toLowerCase();
  if (!q) return activeTickets.value;
  return activeTickets.value.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      (t.phoneNumber || "").toLowerCase().includes(q) ||
      String(t.ticketNo).includes(q)
  );
});

const previewTotalPages = computed(() =>
  Math.max(1, Math.ceil(previewTickets.value.length / currentLayout.value.perPage))
);

const visiblePreviewTickets = computed(() => {
  if (showAllPreviewPages.value) return previewTickets.value;
  const page = Math.min(previewPage.value, previewTotalPages.value);
  const start = (page - 1) * currentLayout.value.perPage;
  return previewTickets.value.slice(start, start + currentLayout.value.perPage);
});

const printPages = computed(() =>
  chunkIntoPages(activeTickets.value, currentLayout.value.perPage)
);

// --- Data Loading ---
const loadData = async () => {
  const request = ++fetchGeneration;
  loading.value = true;
  loadError.value = "";

  try {
    const sales = await getAllSales({
      mode: "selectYear",
      year: selectedYear.value,
    });
    if (request !== fetchGeneration) return;

    const uniqueNames = extractUniqueCustomerNames(sales);
    const profiles = await getCustomersByNames(uniqueNames);
    if (request !== fetchGeneration) return;

    rawSales.value = sales;
    customerProfiles.value = profiles;
    excludedNames.value = new Set();
    previewPage.value = 1;
    if (ticketSortBy.value === "random") {
      shuffleOrder.value = shuffleNames(uniqueNames);
    }
  } catch (error) {
    console.error("Error loading lucky draw data:", error);
    if (request === fetchGeneration) {
      rawSales.value = [];
      customerProfiles.value = new Map();
      loadError.value = error.message || "เกิดข้อผิดพลาดในการโหลดข้อมูล";
    }
  } finally {
    if (request === fetchGeneration) {
      loading.value = false;
    }
  }
};

// --- Helpers & Actions ---
const selectTopPreset = (val) => {
  topCount.value = val;
  if (val > 0) {
    customTopInput.value = val;
    excludeTopCountInput.value = val;
  }
};

const applyCustomTop = () => {
  const n = Math.max(1, Math.floor(Number(customTopInput.value) || 1));
  customTopInput.value = n;
  topCount.value = n;
  excludeTopCountInput.value = n;
};

const rankBadgeLabel = (rank) => {
  if (rank === 1) return "🥇 1";
  if (rank === 2) return "🥈 2";
  if (rank === 3) return "🥉 3";
  return `#${rank}`;
};

const rankBadgeClass = (rank) => {
  if (rank === 1) return "bg-amber-100 text-amber-800 border border-amber-300";
  if (rank === 2) return "bg-slate-100 text-slate-700 border border-slate-300";
  if (rank === 3) return "bg-orange-100 text-orange-800 border border-orange-300";
  return "bg-gray-100 text-gray-600";
};

const spendBarPercent = (amount) => {
  if (!maxSpendAmount.value || maxSpendAmount.value <= 0) return 0;
  return Math.max(4, Math.round((amount / maxSpendAmount.value) * 100));
};

const triggerShuffle = () => {
  ticketSortBy.value = "random";
  shuffleOrder.value = shuffleNames(rankedCustomers.value.map((c) => c.name));
  previewPage.value = 1;
};

const jumpToMissingPhones = () => {
  activeTab.value = "tickets";
  phoneFilter.value = "noPhone";
  previewPage.value = 1;
};

const excludeCustomer = (name) => {
  const next = new Set(excludedNames.value);
  next.add(name);
  excludedNames.value = next;
};

const resetExcluded = () => {
  excludedNames.value = new Set();
};

const quickEditPhone = async (customer) => {
  const { value: phone, isConfirmed } = await Swal.fire({
    title: "เพิ่มเบอร์โทรศัพท์ลูกค้า",
    text: customer.name,
    input: "tel",
    inputValue: customer.phoneNumber || "",
    inputPlaceholder: "เช่น 081-234-5678",
    showCancelButton: true,
    confirmButtonText: "บันทึก",
    cancelButtonText: "ยกเลิก",
  });

  if (!isConfirmed) return;
  const cleaned = String(phone || "").trim();

  try {
    await upsertCustomer({ name: customer.name, phoneNumber: cleaned });
    customerStore.invalidateSearchCache();
    const nextMap = new Map(customerProfiles.value);
    const existing = nextMap.get(customer.name) || { id: customer.name, name: customer.name };
    nextMap.set(customer.name, { ...existing, phoneNumber: cleaned });
    customerProfiles.value = nextMap;

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "บันทึกเบอร์โทรเรียบร้อย",
      showConfirmButton: false,
      timer: 1800,
    });
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "บันทึกไม่สำเร็จ",
      text: error.message,
    });
  }
};

const copyTopSpendersList = async () => {
  const text = formatTopSpendersText(topSpenders.value, {
    year: selectedYear.value,
    includePhone: true,
    includeAmount: true,
  });

  try {
    await navigator.clipboard.writeText(text);
    copiedTop.value = true;
    setTimeout(() => {
      copiedTop.value = false;
    }, 2200);
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: `คัดลอกรายชื่อ Top ${topSpenders.value.length} แล้ว`,
      showConfirmButton: false,
      timer: 1800,
    });
  } catch (error) {
    Swal.fire({
      icon: "info",
      title: "คัดลอกรายชื่อด้วยตนเอง",
      html: `<textarea readonly rows="10" style="width:100%;font-size:12px;padding:8px;border:1px solid #d1d5db;border-radius:8px;">${escapeHtml(text)}</textarea>`,
    });
  }
};

const downloadWorkbook = async (workbook, filename) => {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const exportTopSpendersExcel = async () => {
  if (topSpenders.value.length === 0) return;
  exportingExcel.value = true;
  try {
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(`TopSpenders_${selectedYear.value + 543}`);

    sheet.columns = [
      { header: "อันดับ", key: "rank", width: 10 },
      { header: "ชื่อลูกค้า", key: "name", width: 30 },
      { header: "เบอร์โทรศัพท์", key: "phone", width: 18 },
      { header: "จำนวนออเดอร์", key: "orders", width: 15 },
      { header: "จำนวนตัว", key: "items", width: 12 },
      { header: "ยอดซื้อรวม (บาท)", key: "amount", width: 20 },
      { header: "ซื้อล่าสุด", key: "lastDate", width: 16 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFD97706" },
    };

    topSpenders.value.forEach((c) => {
      sheet.addRow({
        rank: c.rank,
        name: c.name,
        phone: formatPhoneDisplay(c.phoneNumber) || "-",
        orders: c.orderCount,
        items: c.totalItems,
        amount: c.totalAmount,
        lastDate: c.lastPurchaseDate ? formatThaiShortDate(c.lastPurchaseDate) : "-",
      });
    });

    sheet.getColumn("amount").numFmt = "#,##0";

    await downloadWorkbook(
      workbook,
      `ลูกค้ายอดซื้อสูงสุด_ปี${selectedYear.value + 543}_Top${topSpenders.value.length}.xlsx`
    );
  } catch (error) {
    Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: error.message });
  } finally {
    exportingExcel.value = false;
  }
};

const exportTicketsExcel = async () => {
  if (activeTickets.value.length === 0) return;
  exportingExcel.value = true;
  try {
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(`RaffleTickets_${selectedYear.value + 543}`);

    sheet.columns = [
      { header: "เลขที่ฉลาก", key: "ticketNo", width: 14 },
      { header: "ชื่อลูกค้า", key: "name", width: 32 },
      { header: "เบอร์โทรศัพท์", key: "phone", width: 20 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF2563EB" },
    };

    activeTickets.value.forEach((t) => {
      sheet.addRow({
        ticketNo: `#${String(t.ticketNo).padStart(3, "0")}`,
        name: t.name,
        phone: t.formattedPhone || "-",
      });
    });

    await downloadWorkbook(
      workbook,
      `ฉลากจับรางวัล_ปี${selectedYear.value + 543}_${activeTickets.value.length}ใบ.xlsx`
    );
  } catch (error) {
    Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: error.message });
  } finally {
    exportingExcel.value = false;
  }
};

const handlePrintTickets = () => {
  if (activeTickets.value.length === 0) return;
  window.print();
};

// --- Watchers & Lifecycle ---
watch(selectedYear, () => {
  loadData();
});

watch([selectedLayoutKey, phoneFilter, excludeTopFromTickets, excludeTopCountInput, ticketSearchQuery], () => {
  previewPage.value = 1;
});

onMounted(() => {
  loadData();
});
</script>

<style scoped>
@media print {
  .print-ticket-sheet {
    display: block !important;
    width: 100%;
    background: #ffffff;
    color: #000000;
  }

  .print-page {
    display: grid;
    width: 100%;
    height: 274mm;
    gap: 0;
    box-sizing: border-box;
    page-break-after: always;
    break-after: page;
  }

  .print-page:last-child {
    page-break-after: auto;
    break-after: auto;
  }

  /* Compact: 3 cols x 8 rows = 24 tickets/page */
  .print-layout-compact {
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(8, 1fr);
  }

  /* Standard: 3 cols x 6 rows = 18 tickets/page */
  .print-layout-standard {
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(6, 1fr);
  }

  /* Large: 2 cols x 5 rows = 10 tickets/page */
  .print-layout-large {
    grid-template-columns: repeat(2, 1fr);
    grid-template-rows: repeat(5, 1fr);
  }

  .print-ticket {
    border: 0.75pt dashed #6b7280;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    text-align: center;
    padding: 2.5mm 3mm;
    box-sizing: border-box;
    overflow: hidden;
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .print-ticket-meta {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.5pt;
    color: #6b7280;
    line-height: 1.1;
  }

  .print-ticket-no {
    font-weight: 700;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  .print-ticket-shop {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .print-ticket-name {
    font-weight: 800;
    color: #111827;
    line-height: 1.2;
    overflow-wrap: anywhere;
    word-break: break-word;
    margin: auto 0;
  }

  .print-layout-compact .print-ticket-name {
    font-size: 12pt;
  }

  .print-layout-standard .print-ticket-name {
    font-size: 14.5pt;
  }

  .print-layout-large .print-ticket-name {
    font-size: 18pt;
  }

  .print-ticket-phone {
    font-weight: 700;
    color: #1f2937;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    line-height: 1.2;
    padding-top: 1.5mm;
    border-top: 0.5pt dotted #d1d5db;
    width: 100%;
  }

  .print-layout-compact .print-ticket-phone {
    font-size: 9.5pt;
  }

  .print-layout-standard .print-ticket-phone {
    font-size: 11.5pt;
  }

  .print-layout-large .print-ticket-phone {
    font-size: 14pt;
  }
}
</style>
