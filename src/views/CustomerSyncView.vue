<template>
  <div class="container mx-auto max-w-7xl py-1 md:py-2 pb-28 space-y-4">
    <!-- 1. Header & Step Guide -->
    <div class="rounded-2xl border border-gray-100 bg-white p-4 md:p-5 shadow-sm space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div class="flex items-center gap-3.5">
          <button
            type="button"
            @click="$router.push('/customers')"
            class="rounded-xl border border-gray-200 bg-gray-50 p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors cursor-pointer shrink-0"
            title="กลับหน้าข้อมูลลูกค้า"
            aria-label="กลับหน้าข้อมูลลูกค้า"
          >
            <ArrowLeft class="h-5 w-5" />
          </button>
          <div
            class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/20 shrink-0"
          >
            <RefreshCw class="h-5 w-5" />
          </div>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                manowzab-v4 Master Sync
              </span>
              <span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                ตรวจก่อนยืนยันทุกครั้ง
              </span>
            </div>
            <h1 class="text-xl md:text-2xl font-black text-gray-900 leading-tight mt-0.5">
              Sync รายชื่อลูกค้าจาก manowzab-v4
            </h1>
            <p class="text-xs text-gray-500 mt-0.5">
              ยึดข้อมูลจาก manowzab-v4 เป็นหลัก เพื่อเติมเบอร์โทร ที่อยู่ ชื่อผู้รับ ช่องทางติดต่อ แบล็กลิสต์ และช่วยแนะนำรวมชื่อซ้ำอย่างปลอดภัย
            </p>
          </div>
        </div>

        <!-- 3-Step Indicator -->
        <div class="flex items-center gap-1.5 text-[11px] font-bold flex-wrap">
          <span
            class="rounded-full px-2.5 py-1"
            :class="analysis ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-600 text-white'"
          >
            1. ดึงข้อมูล
          </span>
          <span class="text-gray-300">→</span>
          <span
            class="rounded-full px-2.5 py-1"
            :class="
              lastRunResult
                ? 'bg-emerald-100 text-emerald-800'
                : analysis
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-500'
            "
          >
            2. ตรวจสอบคำแนะนำ
          </span>
          <span class="text-gray-300">→</span>
          <span
            class="rounded-full px-2.5 py-1"
            :class="lastRunResult ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500'"
          >
            3. ยืนยัน Sync
          </span>
        </div>
      </div>

      <!-- Connection Box -->
      <div class="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5 md:p-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <!-- Direct Bridge Auth Status -->
          <div class="flex-1 space-y-2">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-black text-gray-800">แหล่งข้อมูลหลัก: 🍋 manowzab-v4 (RTDB)</span>
              <span
                v-if="!v4Configured"
                class="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800"
              >
                ยังไม่ได้ตั้งค่าเชื่อมต่อตรง (ใช้ไฟล์ JSON แทนได้)
              </span>
              <span
                v-else-if="v4Auth.authenticated"
                class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
              >
                <CheckCircle2 class="h-3.5 w-3.5" />
                เชื่อมต่อแล้ว ({{ v4Auth.user?.email }})
              </span>
              <span
                v-else
                class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
              >
                ต้องเข้าสู่ระบบบัญชีแอดมิน manowzab-v4 ก่อนดึงข้อมูล
              </span>
            </div>

            <!-- Inline Admin Login Form for manowzab-v4 when not signed in -->
            <form
              v-if="v4Configured && v4Auth.ready && !v4Auth.authenticated"
              @submit.prevent="handleV4Login"
              class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
            >
              <input
                v-model="v4Email"
                type="email"
                required
                placeholder="อีเมลแอดมิน manowzab-v4"
                class="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-900 focus:border-indigo-500 focus:ring-indigo-500 sm:w-56"
              />
              <input
                v-model="v4Password"
                type="password"
                required
                placeholder="รหัสผ่าน manowzab-v4"
                class="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-900 focus:border-indigo-500 focus:ring-indigo-500 sm:w-44"
              />
              <button
                type="submit"
                :disabled="v4LoggingIn"
                class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <Lock class="h-3.5 w-3.5" />
                <span>{{ v4LoggingIn ? "กำลังเชื่อมต่อ..." : "เชื่อมต่อ manowzab-v4" }}</span>
              </button>
            </form>

            <p v-if="v4LoginError" class="text-xs font-semibold text-red-600">
              {{ v4LoginError }}
            </p>
          </div>

          <!-- Action Buttons: Fetch & Analyze + JSON Fallback -->
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button
              v-if="v4Configured && v4Auth.authenticated"
              type="button"
              @click="runLiveAnalysis"
              :disabled="analyzing || executing"
              class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs md:text-sm font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer disabled:opacity-50"
            >
              <Sparkles class="h-4 w-4" :class="{ 'animate-pulse': analyzing }" />
              <span>{{ analyzing ? "กำลังดึงและวิเคราะห์ข้อมูล..." : "ดึงข้อมูล & วิเคราะห์ (ยังไม่แก้ฐานข้อมูล)" }}</span>
            </button>

            <label
              class="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
              title="นำเข้าไฟล์ JSON ที่ส่งออกจาก Firebase RTDB ของ manowzab-v4"
            >
              <Upload class="h-3.5 w-3.5 text-gray-500" />
              <span>ไฟล์ JSON สำรอง</span>
              <input
                type="file"
                accept=".json"
                class="hidden"
                @change="handleJsonImport"
              />
            </label>

            <button
              v-if="v4Configured && v4Auth.authenticated"
              type="button"
              @click="handleV4Logout"
              class="rounded-xl border border-gray-200 bg-white px-2.5 py-2.5 text-xs font-semibold text-gray-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
              title="ออกจากระบบบัญชีเชื่อมต่อ manowzab-v4"
            >
              สลับบัญชี v4
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Error Banner -->
    <div
      v-if="analysisError"
      role="alert"
      class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center justify-between gap-3"
    >
      <span>{{ analysisError }}</span>
      <button
        type="button"
        @click="analysisError = ''"
        class="text-xs font-bold underline cursor-pointer"
      >
        ปิด
      </button>
    </div>

    <!-- Execution Success Summary Banner -->
    <div
      v-if="lastRunResult"
      class="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 md:p-5 space-y-3 animate-fade-in-up"
    >
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <CheckCircle2 class="h-6 w-6 text-emerald-600 shrink-0" />
          <div>
            <h2 class="text-base font-black text-emerald-900">
              ดำเนินการ Sync เรียบร้อยแล้ว!
            </h2>
            <p class="text-xs text-emerald-800">
              เติมข้อมูลลูกค้าเดิม <b>{{ lastRunResult.enrichedCount }} คน</b> ·
              รวมชื่อซ้ำ <b>{{ lastRunResult.mergedCount }} คู่</b> (ย้ายประวัติขาย {{ lastRunResult.totalSalesMoved }} บิล) ·
              เพิ่มรายชื่อใหม่ <b>{{ lastRunResult.createdCount }} คน</b>
              <span v-if="lastRunResult.errors.length > 0" class="text-red-700 font-bold">
                · พบข้อผิดพลาด {{ lastRunResult.errors.length }} รายการ
              </span>
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <router-link
            to="/lucky-draw"
            class="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-600"
          >
            🎟️ ไปหน้าจับฉลากลูกค้า
          </router-link>
          <router-link
            to="/customers"
            class="rounded-xl bg-white border border-emerald-300 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            👥 ดูข้อมูลลูกค้า
          </router-link>
          <button
            v-if="v4Auth.authenticated"
            type="button"
            @click="runLiveAnalysis"
            class="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
          >
            🔄 วิเคราะห์รอบใหม่
          </button>
        </div>
      </div>

      <div v-if="lastRunResult.errors.length > 0" class="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800 space-y-1">
        <p class="font-bold">รายการที่ดำเนินการไม่สำเร็จ:</p>
        <p v-for="(err, idx) in lastRunResult.errors" :key="idx">
          • {{ err.label }} — {{ err.message }}
        </p>
      </div>
    </div>

    <!-- Loading Analysis State -->
    <div v-if="analyzing" class="flex h-64 w-full items-center justify-center rounded-2xl border border-gray-200 bg-white">
      <div class="flex flex-col items-center gap-2.5 text-center px-4">
        <div class="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
        <p class="text-sm font-bold text-gray-800">กำลังเปรียบเทียบรายชื่อ เบอร์โทร ที่อยู่ และประวัติการซื้อ...</p>
        <p class="text-xs text-gray-500">ขั้นตอนนี้เป็นการอ่านข้อมูลเพื่อวิเคราะห์อย่างเดียว ยังไม่แก้ไขฐานข้อมูล</p>
      </div>
    </div>

    <!-- Empty Welcome State before first analysis -->
    <div
      v-else-if="!analysis"
      class="rounded-2xl border border-dashed border-gray-300 bg-white p-8 md:p-12 text-center space-y-3"
    >
      <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <ShieldCheck class="h-7 w-7" />
      </div>
      <h2 class="text-lg font-black text-gray-900">
        พร้อมตรวจสอบข้อมูลก่อน Sync อย่างปลอดภัย
      </h2>
      <p class="mx-auto max-w-xl text-xs md:text-sm text-gray-500 leading-relaxed">
        กดปุ่ม <b>"ดึงข้อมูล & วิเคราะห์"</b> ด้านบน ระบบจะเทียบข้อมูลจาก <b>manowzab-v4</b> กับ <b>SalesPilot</b>
        แล้วแบ่งคำแนะนำเป็น 6 กลุ่มชัดเจน (เติมข้อมูลปลอดภัย / แนะนำรวมชื่อ / ชื่อคล้ายควรตรวจ / ข้อมูลขัดแย้ง / รายชื่อใหม่ / ไม่พบใน v4)
        เพื่อให้คุณตรวจทีละรายการก่อนกดยืนยัน
      </p>
    </div>

    <!-- ========================================== -->
    <!-- MODE SWITCHER (PHASE 1-2 vs PHASE 3)       -->
    <!-- ========================================== -->
    <div
      v-if="analysis && !analyzing"
      class="flex flex-col sm:flex-row gap-2 rounded-2xl bg-white p-1.5 border border-gray-200 shadow-sm"
    >
      <button
        type="button"
        @click="workspaceMode = 'pull'"
        class="flex-1 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs md:text-sm font-black transition-all cursor-pointer"
        :class="
          workspaceMode === 'pull'
            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20'
            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
        "
      >
        <span>📥 ดึงจาก manowzab-v4 ➔ SalesPilot</span>
        <span
          class="rounded-full px-2 py-0.5 text-[11px] font-black"
          :class="workspaceMode === 'pull' ? 'bg-white/25 text-white' : 'bg-blue-100 text-blue-800'"
        >
          {{ analysis.summary.readyEnrichCount + analysis.summary.readyMergeCount + analysis.summary.reviewCount }}
        </span>
      </button>

      <button
        type="button"
        @click="workspaceMode = 'phase3'"
        class="flex-1 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs md:text-sm font-black transition-all cursor-pointer"
        :class="
          workspaceMode === 'phase3'
            ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/20'
            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
        "
      >
        <span>🚀 เฟส 3: ส่งยอด VIP กลับ v4 & เติมจำนวนตัว COD</span>
        <span
          class="rounded-full px-2 py-0.5 text-[11px] font-black"
          :class="workspaceMode === 'phase3' ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-800'"
        >
          {{ (phase3StatsPlan?.updates?.length || 0) + phase3ReverseEnrich.length }}
        </span>
      </button>
    </div>

    <!-- ========================================== -->
    <!-- STEP 2: DRY-RUN REVIEW WORKSPACE (PULL)    -->
    <!-- ========================================== -->
    <div v-else-if="false"></div>
    <div v-if="analysis && !analyzing && workspaceMode === 'pull'" class="space-y-4 animate-fade-in-up">
      <!-- Dry-Run Safety Notice -->
      <div class="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <ShieldCheck class="h-4 w-4 text-blue-600 shrink-0" />
          <span>
            <strong>โหมดตรวจสอบ (Dry-Run)</strong> — พบข้อมูลหลักใน manowzab-v4
            <b>{{ analysis.summary.totalV4Masters }} คน</b> เทียบกับลูกค้าใน SalesPilot
            <b>{{ analysis.summary.totalSPCustomers }} คน</b>
            (ตรงกันสมบูรณ์แล้ว <b>{{ analysis.summary.alreadySyncedCount }} คน</b>)
          </span>
        </div>
        <span class="rounded-full bg-white border border-blue-200 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
          ยังไม่แก้ฐานข้อมูลจนกว่าจะกดยืนยัน
        </span>
      </div>

      <!-- 6 Category Filter Tabs -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <button
          v-for="tab in reviewTabs"
          :key="tab.key"
          type="button"
          @click="activeTab = tab.key"
          class="relative rounded-2xl border p-3 text-left transition-all cursor-pointer"
          :class="
            activeTab === tab.key
              ? tab.activeClass
              : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/60'
          "
        >
          <div class="flex items-center justify-between gap-1">
            <span class="text-base leading-none">{{ tab.emoji }}</span>
            <span
              v-if="tab.selectedCount > 0"
              class="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-black text-white"
            >
              เลือก {{ tab.selectedCount }}
            </span>
          </div>
          <p class="mt-2 text-xs font-bold text-gray-800 leading-tight">{{ tab.label }}</p>
          <p class="mt-0.5 text-xl font-black text-gray-900">{{ tab.count }}</p>
          <p class="text-[10px] text-gray-500 mt-0.5 truncate">{{ tab.hint }}</p>
        </button>
      </div>

      <!-- Active Tab Toolbar -->
      <div class="rounded-2xl border border-gray-200 bg-white p-3.5 md:p-4 shadow-sm space-y-3">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 class="text-sm md:text-base font-black text-gray-900">
              {{ activeTabMeta.emoji }} {{ activeTabMeta.fullTitle }}
            </h2>
            <p class="text-xs text-gray-500 mt-0.5">{{ activeTabMeta.description }}</p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <!-- Bulk Selection helpers (disabled for conflicts to enforce per-item review!) -->
            <template v-if="activeTab !== 'conflicts' && activeTab !== 'unmatchedSP'">
              <button
                type="button"
                @click="selectAllInActiveTab(true)"
                class="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
              >
                เลือกทั้งหมดในแท็บนี้
              </button>
              <button
                type="button"
                @click="selectAllInActiveTab(false)"
                class="rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                ล้างการเลือกแท็บนี้
              </button>
            </template>

            <div class="relative w-full sm:w-64">
              <Search class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                v-model="tabSearch"
                type="text"
                placeholder="ค้นหาชื่อ / ผู้รับ / เบอร์โทร..."
                class="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 py-1.5 text-xs focus:border-blue-500 focus:bg-white focus:ring-blue-500"
              />
              <button
                v-if="tabSearch"
                type="button"
                @click="tabSearch = ''"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <!-- Empty state for current tab -->
        <div v-if="filteredCurrentItems.length === 0" class="py-10 text-center text-sm text-gray-500">
          ไม่มีรายการในกลุ่มนี้{{ tabSearch ? "ตามคำค้นหา" : "" }}
        </div>

        <!-- TAB: NEW FROM V4 (Compact Table/Grid for easy batch import) -->
        <div v-else-if="activeTab === 'newFromV4'" class="space-y-2">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <label
              v-for="item in visibleItems"
              :key="item.id"
              class="flex items-start gap-3 rounded-xl border p-3 transition-all cursor-pointer"
              :class="
                isItemSelected(item.id)
                  ? 'border-blue-400 bg-blue-50/40'
                  : item.v4Master.ambiguousName
                    ? 'border-amber-300 bg-amber-50/30'
                    : 'border-gray-200 bg-white hover:bg-gray-50'
              "
            >
              <input
                type="checkbox"
                :checked="isItemSelected(item.id)"
                @change="toggleSelect(item.id, $event.target.checked, 'prefer_v4')"
                class="mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-sm font-bold text-gray-900 truncate">{{ item.v4Master.name }}</span>
                  <div class="flex items-center gap-1 shrink-0">
                    <span
                      v-if="item.v4Master.ambiguousName"
                      title="ชื่อนี้มีหลายบัญชี YouTube ใน manowzab-v4 โปรดตรวจสอบก่อนเลือก"
                      class="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"
                    >
                      ⚠️ ชื่อซ้ำใน v4
                    </span>
                    <span
                      v-if="item.v4Master.isBlacklisted"
                      class="rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700"
                    >
                      🚫 Blacklist
                    </span>
                  </div>
                </div>
                <p v-if="item.v4Master.recipientName && item.v4Master.recipientName !== item.v4Master.name" class="text-[11px] text-gray-500 truncate">
                  ผู้รับ: {{ item.v4Master.recipientName }}
                </p>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span v-if="item.v4Master.primaryPhone" class="font-mono font-semibold text-emerald-700">
                    📞 {{ item.v4Master.primaryPhone }}
                  </span>
                  <span v-else class="text-gray-400">ไม่มีเบอร์โทร</span>
                  <span v-if="item.v4Master.contactChannel" class="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">
                    {{ item.v4Master.contactChannel }}
                  </span>
                  <span v-if="item.v4Master.totalBookings > 0" class="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                    จอง {{ item.v4Master.totalBookings }}
                  </span>
                </div>
              </div>
            </label>
          </div>
        </div>

        <!-- SIDE-BY-SIDE COMPARISON CARDS (Enrich / Merge / Review / Conflicts / Unmatched) -->
        <div v-else class="space-y-3">
          <div
            v-for="item in visibleItems"
            :key="item.id"
            class="rounded-2xl border p-4 transition-all space-y-3"
            :class="cardBorderClass(item)"
          >
            <!-- Card Top Header: Selection + Reasons + Action Badge -->
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 flex-wrap">
                <!-- Standard Checkbox for Enrich / Merge / Review / Manually Paired Unmatched -->
                <label
                  v-if="activeTab !== 'conflicts' && effectiveV4(item)"
                  class="inline-flex items-center gap-2 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    :checked="isItemSelected(item.id)"
                    @change="toggleSelect(item.id, $event.target.checked, 'fill_empty')"
                    class="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span class="text-xs font-black" :class="isItemSelected(item.id) ? 'text-blue-700' : 'text-gray-600'">
                    {{ isItemSelected(item.id) ? "เลือก Sync รายการนี้" : "ยังไม่เลือก" }}
                  </span>
                </label>

                <!-- Conflict Explicit Resolution Picker -->
                <div v-if="activeTab === 'conflicts'" class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-xs font-black text-red-700">วิธีจัดการ:</span>
                  <select
                    :value="decisions[item.id]?.mode || 'skip'"
                    @change="setDecisionMode(item.id, $event.target.value)"
                    class="rounded-lg border border-red-300 bg-white px-2.5 py-1 text-xs font-bold text-gray-800 focus:border-red-500 focus:ring-red-500 cursor-pointer"
                  >
                    <option value="skip">⏭️ ข้ามไว้ก่อน (ไม่เปลี่ยนแปลง)</option>
                    <option value="fill_empty">
                      {{
                        effectiveAction(item) === "merge"
                          ? "🔀 รวมชื่อเข้า v4 + เติมเฉพาะช่องว่าง (ไม่ทับเดิม)"
                          : "✅ เติมเฉพาะช่องที่ว่าง (ไม่ทับเบอร์/ที่อยู่เดิม)"
                      }}
                    </option>
                    <option value="prefer_v4">
                      {{
                        effectiveAction(item) === "merge"
                          ? "🔀 รวมชื่อเข้า v4 + ใช้ข้อมูลจาก v4 แทน"
                          : "🔄 ใช้ข้อมูลจาก manowzab-v4 แทน"
                      }}
                    </option>
                  </select>
                </div>

                <!-- Action Type Pill -->
                <span
                  v-if="effectiveAction(item) === 'merge'"
                  class="inline-flex items-center gap-1 rounded-full bg-purple-100 border border-purple-200 px-2.5 py-0.5 text-[11px] font-black text-purple-800"
                >
                  🔀 รวมชื่อ + ย้ายยอดขาย {{ item.spCustomer.salesStats.totalOrders }} บิล
                </span>
                <span
                  v-else-if="effectiveAction(item) === 'enrich'"
                  class="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-black text-emerald-800"
                >
                  ✨ เติมข้อมูล (ไม่เปลี่ยนชื่อ)
                </span>

                <!-- Match Reason Badges -->
                <span
                  v-for="r in effectiveReasons(item)"
                  :key="r"
                  class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  :class="reasonPillClass(r)"
                >
                  {{ REASON_LABELS[r] || r }}
                </span>
              </div>

              <!-- Card Right Tools -->
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  @click="openManualPicker(item)"
                  class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  <Link2 class="h-3 w-3" />
                  <span>{{ effectiveV4(item) ? "เปลี่ยนคู่ v4" : "เลือกจับคู่กับ v4" }}</span>
                </button>
                <button
                  v-if="decisions[item.id]?.manualV4Key"
                  type="button"
                  @click="clearManualPair(item.id)"
                  class="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-gray-500 hover:text-red-600 cursor-pointer"
                >
                  ล้างคู่ที่เลือก
                </button>
              </div>
            </div>

            <!-- 2-Column Side-by-Side Comparison -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <!-- LEFT: SalesPilot Current Record -->
              <div class="rounded-xl border border-gray-200 bg-gray-50/70 p-3 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-black uppercase tracking-wider text-gray-500">
                    📊 SalesPilot (ปัจจุบัน)
                  </span>
                  <div class="flex items-center gap-1.5 text-[11px]">
                    <span class="rounded-full bg-blue-100 px-2 py-0.5 font-bold text-blue-800">
                      {{ item.spCustomer.salesStats.totalOrders }} บิล · ฿{{ formatCurrency(item.spCustomer.salesStats.totalAmount) }}
                    </span>
                    <span
                      v-if="item.spCustomer.salesStats.yearAmount > 0"
                      class="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800"
                    >
                      ปีนี้ ฿{{ formatCurrency(item.spCustomer.salesStats.yearAmount) }}
                    </span>
                  </div>
                </div>

                <p class="text-sm font-black text-gray-900">
                  {{ item.spCustomer.name }}
                  <span v-if="item.spCustomer.missingProfileDoc" class="ml-1 text-[10px] font-semibold text-amber-600">
                    (มีเฉพาะในบิลขาย ยังไม่มีโปรไฟล์)
                  </span>
                </p>

                <div class="text-xs text-gray-600 space-y-0.5">
                  <p>
                    <span class="text-gray-400">เบอร์โทร:</span>
                    <span v-if="item.spCustomer.phoneNumber" class="font-mono font-bold text-gray-800 ml-1">
                      {{ item.spCustomer.phoneNumber }}
                    </span>
                    <span v-else class="text-amber-600 font-semibold ml-1">ยังไม่มีเบอร์</span>
                  </p>
                  <p class="line-clamp-2">
                    <span class="text-gray-400">ที่อยู่:</span>
                    <span class="ml-1">{{ item.spCustomer.address || "-" }}</span>
                  </p>
                </div>
              </div>

              <!-- RIGHT: manowzab-v4 Master Record -->
              <div
                v-if="effectiveV4(item)"
                class="rounded-xl border border-indigo-200 bg-indigo-50/30 p-3 space-y-1.5"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-black uppercase tracking-wider text-indigo-700">
                    🍋 manowzab-v4 (ข้อมูลหลัก Master)
                  </span>
                  <div class="flex items-center gap-1 flex-wrap">
                    <span
                      v-if="effectiveV4(item).contactChannel"
                      class="rounded-full bg-white border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700"
                    >
                      {{ effectiveV4(item).contactChannel }}
                    </span>
                    <span
                      v-if="effectiveV4(item).paymentType"
                      class="rounded-full bg-white border border-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-700"
                    >
                      {{ effectiveV4(item).paymentType === "cod" ? "COD" : "โอนเงิน" }}
                    </span>
                    <span
                      v-if="effectiveV4(item).isBlacklisted"
                      class="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-black text-red-700"
                    >
                      🚫 Blacklist
                    </span>
                    <span
                      v-if="effectiveV4(item).isSpecialArea"
                      class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800"
                    >
                      🏝️ พื้นที่พิเศษ
                    </span>
                  </div>
                </div>

                <p class="text-sm font-black text-indigo-950">
                  {{ effectiveV4(item).name }}
                  <span
                    v-if="effectiveV4(item).recipientName && effectiveV4(item).recipientName !== effectiveV4(item).name"
                    class="ml-1.5 text-xs font-semibold text-indigo-700"
                  >
                    (ผู้รับ: {{ effectiveV4(item).recipientName }})
                  </span>
                </p>

                <div class="text-xs text-gray-700 space-y-0.5">
                  <p>
                    <span class="text-gray-400">เบอร์โทร:</span>
                    <span v-if="effectiveV4(item).phones.length > 0" class="font-mono font-bold text-emerald-700 ml-1">
                      {{ effectiveV4(item).phones.join(", ") }}
                    </span>
                    <span v-else class="text-gray-400 ml-1">ไม่มีเบอร์</span>
                  </p>
                  <p class="line-clamp-2">
                    <span class="text-gray-400">ที่อยู่:</span>
                    <span class="ml-1">{{ effectiveV4(item).address || "-" }}</span>
                  </p>
                </div>
              </div>

              <!-- RIGHT: Unmatched Placeholder -->
              <div
                v-else
                class="rounded-xl border border-dashed border-gray-300 bg-gray-50/40 p-3 flex flex-col items-center justify-center text-center gap-1.5"
              >
                <p class="text-xs font-semibold text-gray-500">ไม่พบรายชื่อที่ตรงกันใน manowzab-v4</p>
                <button
                  type="button"
                  @click="openManualPicker(item)"
                  class="rounded-lg bg-white border border-indigo-200 px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                >
                  🔍 ค้นหาและจับคู่กับคนใน v4 เอง
                </button>
              </div>
            </div>

            <!-- Bottom Exact Diff Strip -->
            <div
              v-if="effectiveV4(item)"
              class="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] flex flex-wrap items-center gap-1.5"
            >
              <span class="font-bold text-slate-600">สิ่งที่จะเปลี่ยนแปลง:</span>

              <span
                v-if="effectiveAction(item) === 'merge'"
                class="rounded-md bg-purple-100 px-2 py-0.5 font-bold text-purple-900"
              >
                รวมชื่อ "{{ item.spCustomer.name }}" → "{{ effectiveV4(item).name }}" (ย้าย {{ item.spCustomer.salesStats.totalOrders }} บิล + เก็บชื่อเดิมไว้ใน aliases)
              </span>

              <span
                v-for="diff in effectiveDiffs(item)"
                :key="diff.field"
                class="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700"
              >
                <b>{{ diff.label }}:</b>
                <span class="text-gray-400 line-through mx-1">{{ truncate(diff.before, 28) }}</span>
                <span>→</span>
                <span class="text-emerald-700 font-bold ml-1">{{ truncate(diff.after, 36) }}</span>
              </span>

              <span
                v-if="effectiveAction(item) !== 'merge' && effectiveDiffs(item).length === 0"
                class="text-slate-500"
              >
                ผูกคีย์อ้างอิง v4 (ข้อมูลหลักตรงกันอยู่แล้ว)
              </span>
            </div>
          </div>
        </div>

        <!-- Pagination for large tabs -->
        <div
          v-if="filteredCurrentItems.length > itemsPerPage"
          class="flex items-center justify-between pt-3 border-t border-gray-100 text-xs"
        >
          <span class="text-gray-500">
            แสดง {{ (currentPage - 1) * itemsPerPage + 1 }}–{{ Math.min(currentPage * itemsPerPage, filteredCurrentItems.length) }}
            จาก {{ filteredCurrentItems.length }} รายการ
          </span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              @click="currentPage = Math.max(1, currentPage - 1)"
              :disabled="currentPage <= 1"
              class="rounded-lg border border-gray-200 px-2.5 py-1 font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
            >
              ก่อนหน้า
            </button>
            <span class="font-bold text-gray-800 px-2">
              {{ currentPage }} / {{ totalTabPages }}
            </span>
            <button
              type="button"
              @click="currentPage = Math.min(totalTabPages, currentPage + 1)"
              :disabled="currentPage >= totalTabPages"
              class="rounded-lg border border-gray-200 px-2.5 py-1 font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
            >
              ถัดไป
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================== -->
    <!-- PHASE 3 WORKSPACE: TWO-WAY VALUE           -->
    <!-- ========================================== -->
    <div v-if="analysis && !analyzing && workspaceMode === 'phase3'" class="space-y-4 animate-fade-in-up">
      <!-- Phase 3 Sub-Tabs -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <button
          type="button"
          @click="phase3Tab = 'vipStats'"
          class="rounded-2xl border p-3.5 text-left transition-all cursor-pointer"
          :class="
            phase3Tab === 'vipStats'
              ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20'
              : 'border-gray-200 bg-white hover:bg-gray-50'
          "
        >
          <div class="flex items-center justify-between">
            <span class="text-lg">👑</span>
            <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800">
              พร้อมส่ง {{ phase3StatsPlan?.updates?.length || 0 }} คน
            </span>
          </div>
          <p class="mt-1.5 text-sm font-black text-gray-900">ส่งยอดซื้อจริง & ป้าย VIP ➔ v4</p>
          <p class="text-[11px] text-gray-500 mt-0.5">
            โชว์ป้าย 💎/👑 ยอดซื้อจริงบนหน้าไลฟ์สดและสมุดที่อยู่ manowzab-v4
          </p>
        </button>

        <button
          type="button"
          @click="phase3Tab = 'reverseEnrich'"
          class="rounded-2xl border p-3.5 text-left transition-all cursor-pointer"
          :class="
            phase3Tab === 'reverseEnrich'
              ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
              : 'border-gray-200 bg-white hover:bg-gray-50'
          "
        >
          <div class="flex items-center justify-between">
            <span class="text-lg">📞</span>
            <span class="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-black text-emerald-800">
              เติมได้ {{ phase3ReverseEnrich.length }} คน
            </span>
          </div>
          <p class="mt-1.5 text-sm font-black text-gray-900">เติมเบอร์/ที่อยู่จาก COD ➔ v4</p>
          <p class="text-[11px] text-gray-500 mt-0.5">
            เติมเฉพาะช่องที่ยังว่างใน manowzab-v4 ไม่เขียนทับข้อมูลเดิมเด็ดขาด
          </p>
        </button>

        <button
          type="button"
          @click="phase3Tab = 'codItems'"
          class="rounded-2xl border p-3.5 text-left transition-all cursor-pointer"
          :class="
            phase3Tab === 'codItems'
              ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20'
              : 'border-gray-200 bg-white hover:bg-gray-50'
          "
        >
          <div class="flex items-center justify-between">
            <span class="text-lg">👕</span>
            <span class="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-black text-indigo-800">
              {{ codItemScanned ? `พบ ${codItemSuggestions.length} บิล` : "กดสแกนไลฟ์" }}
            </span>
          </div>
          <p class="mt-1.5 text-sm font-black text-gray-900">เติมจำนวนตัวบิล COD จากไลฟ์ v4</p>
          <p class="text-[11px] text-gray-500 mt-0.5">
            เทียบประวัติไลฟ์ย้อนหลังกับบิล COD ที่ยังไม่ระบุจำนวนตัว
          </p>
        </button>
      </div>

      <!-- Phase 3.1: Push Real Spend & VIP Badges to manowzab-v4 -->
      <div v-if="phase3Tab === 'vipStats'" class="rounded-2xl border border-gray-200 bg-white p-4 md:p-5 shadow-sm space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <h2 class="text-base font-black text-gray-900">👑 ส่งยอดซื้อจริง & ป้าย VIP ขึ้น manowzab-v4</h2>
            <p class="text-xs text-gray-500 mt-0.5">
              อัปเดตเฉพาะฟิลด์ <code>salesStats</code> ใต้ <code>address_book</code> (อัปเดตล่าสุดอยู่แล้ว {{ phase3StatsPlan?.alreadyUpToDateCount || 0 }} คน)
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="toggleAllPhase3Stats(true)"
              class="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              เลือกทั้งหมด
            </button>
            <button
              type="button"
              @click="toggleAllPhase3Stats(false)"
              class="rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
            >
              ล้างการเลือก
            </button>
            <button
              type="button"
              @click="handlePushVipStats"
              :disabled="!v4Auth.authenticated || selectedVipStatsCount === 0 || phase3Busy"
              class="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-black text-white shadow-sm hover:from-amber-600 hover:to-orange-700 disabled:opacity-40 cursor-pointer"
            >
              <span>{{ phase3Busy ? "กำลังส่งข้อมูล..." : `👑 ส่งยอด VIP ขึ้น v4 (${selectedVipStatsCount} คน)` }}</span>
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
          <div class="flex items-center gap-2.5 text-xs">
            <span
              class="h-2.5 w-2.5 rounded-full shrink-0"
              :class="
                v4AutoSyncState.syncing
                  ? 'bg-blue-500 animate-pulse'
                  : v4AutoSyncState.enabled && v4Auth.authenticated
                    ? 'bg-emerald-500'
                    : 'bg-gray-400'
              "
            ></span>
            <div>
              <span class="font-bold text-emerald-950">Auto-Sync อัตโนมัติขึ้น manowzab-v4</span>
              <span class="text-emerald-800 ml-1.5">
                {{
                  v4AutoSyncState.syncing
                    ? "กำลังซิงค์ยอดซื้อล่าสุด..."
                    : v4AutoSyncState.lastSyncAt
                      ? `ซิงค์อัตโนมัติล่าสุด ${formatThaiDateTime(new Date(v4AutoSyncState.lastSyncAt))} (อัปเดต ${v4AutoSyncState.lastUpdatedCount} คน)`
                      : "ซิงค์ให้อัตโนมัติทันทีหลังบันทึก/แก้/ลบ/นำเข้ายอดขาย"
                }}
              </span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <label class="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 cursor-pointer select-none">
              <input
                type="checkbox"
                :checked="v4AutoSyncState.enabled"
                @change="setV4AutoSyncEnabled($event.target.checked)"
                class="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
              />
              <span>เปิด Auto-Sync</span>
            </label>
            <button
              v-if="v4Auth.authenticated"
              type="button"
              @click="handleAutoSyncQuickRun"
              :disabled="v4AutoSyncState.syncing"
              class="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
            >
              {{ v4AutoSyncState.syncing ? "กำลังซิงค์..." : "ซิงค์ทันที" }}
            </button>
          </div>
        </div>

        <p v-if="!v4Auth.authenticated" class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-semibold text-amber-900">
          ⚠️ ต้องเชื่อมต่อบัญชีแอดมิน manowzab-v4 ด้านบนก่อนจึงจะเปิด Auto-Sync และส่งข้อมูลขึ้น RTDB ได้
        </p>

        <div v-if="!phase3StatsPlan?.updates?.length" class="py-10 text-center text-sm text-gray-500">
          ยอดซื้อจริงและป้าย VIP ของลูกค้าใน manowzab-v4 อัปเดตเป็นปัจจุบันหมดแล้ว!
        </div>

        <div v-else class="overflow-x-auto max-h-[460px] overflow-y-auto rounded-xl border border-gray-100">
          <table class="min-w-full divide-y divide-gray-200 text-xs">
            <thead class="bg-gray-50 sticky top-0">
              <tr>
                <th class="px-3 py-2.5 text-center w-10">เลือก</th>
                <th class="px-3 py-2.5 text-center w-14">อันดับ</th>
                <th class="px-3 py-2.5 text-left">ลูกค้า (ใน v4)</th>
                <th class="px-3 py-2.5 text-center">ระดับ VIP</th>
                <th class="px-3 py-2.5 text-right">ยอดซื้อจริงสะสม</th>
                <th class="px-3 py-2.5 text-right">ยอดปีนี้</th>
                <th class="px-3 py-2.5 text-center">ออเดอร์</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 bg-white">
              <tr
                v-for="item in phase3StatsPlan.updates"
                :key="item.id"
                class="hover:bg-amber-50/30"
              >
                <td class="px-3 py-2.5 text-center">
                  <input
                    type="checkbox"
                    :checked="Boolean(phase3VipSelected[item.id])"
                    @change="phase3VipSelected = { ...phase3VipSelected, [item.id]: $event.target.checked }"
                    class="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                  />
                </td>
                <td class="px-3 py-2.5 text-center font-black text-gray-700">#{{ item.nextStats.spendRank }}</td>
                <td class="px-3 py-2.5 font-bold text-gray-900">{{ item.customerName }}</td>
                <td class="px-3 py-2.5 text-center">
                  <span
                    class="rounded-full px-2 py-0.5 text-[10px] font-black"
                    :class="vipTierBadgeClass(item.nextStats.vipTier)"
                  >
                    {{ vipTierLabel(item.nextStats.vipTier) }}
                  </span>
                </td>
                <td class="px-3 py-2.5 text-right font-black text-gray-900">
                  ฿{{ formatCurrency(item.nextStats.totalSpent) }}
                  <span v-if="item.prevStats" class="block text-[10px] font-normal text-gray-400">
                    เดิม ฿{{ formatCurrency(item.prevStats.totalSpent) }}
                  </span>
                </td>
                <td class="px-3 py-2.5 text-right font-semibold text-indigo-700">
                  ฿{{ formatCurrency(item.nextStats.yearSpent) }}
                </td>
                <td class="px-3 py-2.5 text-center text-gray-600 font-semibold">
                  {{ item.nextStats.orderCount }} บิล
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Phase 3.2: Reverse Enrich Empty Fields in manowzab-v4 -->
      <div v-if="phase3Tab === 'reverseEnrich'" class="rounded-2xl border border-gray-200 bg-white p-4 md:p-5 shadow-sm space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <h2 class="text-base font-black text-gray-900">📞 เติมเบอร์โทร / ที่อยู่ / วิธีชำระ เข้าช่องที่ว่างใน manowzab-v4</h2>
            <p class="text-xs text-gray-500 mt-0.5">
              ระบบตรวจซ้ำจาก RTDB สดก่อนเขียนทุกครั้ง — ไม่มีวันเขียนทับเบอร์หรือที่อยู่ที่มีอยู่แล้วใน manowzab-v4
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="toggleAllReverseEnrich(true)"
              class="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              เลือกทั้งหมด
            </button>
            <button
              type="button"
              @click="toggleAllReverseEnrich(false)"
              class="rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
            >
              ล้างการเลือก
            </button>
            <button
              type="button"
              @click="handlePushReverseEnrich"
              :disabled="!v4Auth.authenticated || selectedReverseCount === 0 || phase3Busy"
              class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
            >
              <span>{{ phase3Busy ? "กำลังส่งข้อมูล..." : `📞 เติมช่องว่างใน v4 (${selectedReverseCount} คน)` }}</span>
            </button>
          </div>
        </div>

        <div v-if="phase3ReverseEnrich.length === 0" class="py-10 text-center text-sm text-gray-500">
          ไม่พบช่องว่างใน manowzab-v4 ที่ SalesPilot มีข้อมูลเติมให้เพิ่มได้
        </div>

        <div v-else class="space-y-2.5 max-h-[460px] overflow-y-auto">
          <label
            v-for="item in phase3ReverseEnrich"
            :key="item.id"
            class="flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-all"
            :class="phase3ReverseSelected[item.id] ? 'border-emerald-400 bg-emerald-50/30' : 'border-gray-200 bg-white'"
          >
            <input
              type="checkbox"
              :checked="Boolean(phase3ReverseSelected[item.id])"
              @change="phase3ReverseSelected = { ...phase3ReverseSelected, [item.id]: $event.target.checked }"
              class="mt-0.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
            />
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-black text-gray-900">{{ item.customerName }}</span>
                <span v-if="item.totalSpent > 0" class="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                  {{ item.orderCount }} บิล · ฿{{ formatCurrency(item.totalSpent) }}
                </span>
              </div>
              <div class="flex flex-wrap gap-1.5 text-[11px]">
                <span
                  v-for="d in item.diffs"
                  :key="d.field"
                  class="rounded-md bg-white border border-emerald-200 px-2 py-0.5 text-gray-700"
                >
                  <b>{{ d.label }}:</b>
                  <span class="text-gray-400 mx-1">ว่าง</span>→
                  <span class="font-bold text-emerald-700 ml-1">{{ truncate(d.after, 50) }}</span>
                </span>
              </div>
            </div>
          </label>
        </div>
      </div>

      <!-- Phase 3.3: Match Live History Item Counts to Unset COD Bills -->
      <div v-if="phase3Tab === 'codItems'" class="rounded-2xl border border-gray-200 bg-white p-4 md:p-5 shadow-sm space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <h2 class="text-base font-black text-gray-900">👕 เติมจำนวนตัวให้บิล COD จากประวัติไลฟ์ manowzab-v4</h2>
            <p class="text-xs text-gray-500 mt-0.5">
              จับคู่บิล COD ใน SalesPilot ที่ยังไม่ได้ระบุจำนวนตัว (isItemCountSet = false) กับประวัติการจองในไลฟ์ย้อนหลัง 60 วัน
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="scanLiveHistoryForCod"
              :disabled="!v4Auth.authenticated || codItemScanning || phase3Busy"
              class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 cursor-pointer"
            >
              <Sparkles class="h-3.5 w-3.5" :class="{ 'animate-spin': codItemScanning }" />
              <span>{{ codItemScanning ? "กำลังสแกนไลฟ์ย้อนหลัง..." : "🔍 สแกนไลฟ์ย้อนหลัง 60 วัน" }}</span>
            </button>
            <button
              v-if="codItemSuggestions.length > 0"
              type="button"
              @click="handleApplyCodItemCounts"
              :disabled="selectedCodItemCount === 0 || phase3Busy"
              class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-black text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
            >
              <span>{{ phase3Busy ? "กำลังอัปเดต..." : `✅ อัปเดตจำนวนตัว (${selectedCodItemCount} บิล)` }}</span>
            </button>
          </div>
        </div>

        <div v-if="!codItemScanned && !codItemScanning" class="py-10 text-center text-xs md:text-sm text-gray-500">
          กดปุ่ม <b>"🔍 สแกนไลฟ์ย้อนหลัง 60 วัน"</b> ด้านบนเพื่อเทียบจำนวนตัวจากประวัติไลฟ์ manowzab-v4 กับบิล COD ที่ค้างอยู่
        </div>

        <div v-else-if="codItemScanning" class="py-10 text-center space-y-2">
          <div class="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
          <p class="text-xs font-semibold text-gray-500">กำลังอ่านประวัติไลฟ์และสต็อกจาก manowzab-v4...</p>
        </div>

        <div v-else-if="codItemSuggestions.length === 0" class="py-10 text-center text-sm text-gray-500">
          ไม่พบบิล COD ที่ยังไม่ระบุจำนวนตัวซึ่งตรงกับประวัติไลฟ์ในช่วง 60 วันที่ผ่านมา
        </div>

        <div v-else class="space-y-2.5 max-h-[460px] overflow-y-auto">
          <div
            v-for="item in codItemSuggestions"
            :key="item.id"
            class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5"
            :class="codItemSelected[item.id] ? 'border-indigo-400 bg-indigo-50/30' : 'border-gray-200 bg-white'"
          >
            <label class="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
              <input
                type="checkbox"
                :checked="Boolean(codItemSelected[item.id])"
                @change="codItemSelected = { ...codItemSelected, [item.id]: $event.target.checked }"
                class="mt-1 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-black text-gray-900">{{ item.customerName }}</span>
                  <span class="font-mono text-[11px] text-gray-500">{{ item.orderNo }}</span>
                  <span
                    class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    :class="item.confidence === 'high' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'"
                  >
                    {{ item.confidence === "high" ? "🟢 ราคาตรงใกล้เคียง" : "🟡 ช่วงวันตรงกัน" }}
                  </span>
                </div>
                <p class="text-xs text-gray-600">
                  บิล COD วันที่ <b>{{ formatThaiShortDate(item.saleDate) }}</b> ยอด <b>฿{{ formatCurrency(item.saleAmount) }}</b>
                  <span class="mx-1.5 text-gray-400">⇄</span>
                  ไลฟ์ <b>{{ formatThaiShortDate(item.liveDate) }}</b>
                  (จอง <b>{{ item.suggestedItemCount }} ตัว</b><span v-if="item.liveTotalPrice > 0"> · ราคาของ ฿{{ formatCurrency(item.liveTotalPrice) }}</span>)
                </p>
              </div>
            </label>

            <div class="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
              <span class="text-xs text-gray-500">จำนวนตัว:</span>
              <input
                type="number"
                min="1"
                max="200"
                :value="codItemOverride[item.id] ?? item.suggestedItemCount"
                @input="codItemOverride = { ...codItemOverride, [item.id]: Math.max(1, Math.floor(Number($event.target.value) || 1)) }"
                class="w-16 rounded-lg border border-indigo-300 bg-white px-2 py-1 text-center text-sm font-black text-indigo-800"
              />
              <span class="text-xs text-gray-500">ตัว</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Recent Sync Audit Logs -->
    <div
      v-if="recentLogs.length > 0 && !analyzing"
      class="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm space-y-2.5"
    >
      <h3 class="text-xs font-black uppercase tracking-wider text-gray-500">
        🕒 ประวัติการ Sync ล่าสุด
      </h3>
      <div class="divide-y divide-gray-100 text-xs">
        <div
          v-for="log in recentLogs"
          :key="log.id"
          class="py-2 flex flex-wrap items-center justify-between gap-2"
        >
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-bold text-gray-700">{{ formatThaiDateTime(log.createdAt) }}</span>
            <span class="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">{{ log.source || "manowzab-v4" }}</span>
          </div>
          <div class="flex items-center gap-2 flex-wrap text-[11px]">
            <span class="text-emerald-700 font-bold">เติม {{ log.enrichedCount || 0 }}</span>
            <span class="text-purple-700 font-bold">รวม {{ log.mergedCount || 0 }} คู่ ({{ log.totalSalesMoved || 0 }} บิล)</span>
            <span class="text-blue-700 font-bold">ใหม่ {{ log.createdCount || 0 }}</span>
            <span v-if="log.errorCount > 0" class="text-red-600 font-bold">พลาด {{ log.errorCount }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================== -->
    <!-- STICKY BOTTOM CONFIRMATION BAR             -->
    <!-- ========================================== -->
    <div
      v-if="analysis && !analyzing && workspaceMode === 'pull'"
      class="fixed bottom-16 md:bottom-0 left-0 md:left-64 right-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur-md px-4 py-3 shadow-[0_-6px_20px_rgba(0,0,0,0.08)]"
    >
      <div class="container mx-auto max-w-7xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="font-black text-gray-900">รายการที่เลือกไว้:</span>
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
            เติมข้อมูล {{ selectedBreakdown.enrich.length }} คน
          </span>
          <span
            class="rounded-full px-2.5 py-0.5 font-bold"
            :class="selectedBreakdown.merge.length > 0 ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-500'"
          >
            รวมชื่อ {{ selectedBreakdown.merge.length }} คู่
          </span>
          <span
            class="rounded-full px-2.5 py-0.5 font-bold"
            :class="selectedBreakdown.create.length > 0 ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-500'"
          >
            เพิ่มใหม่ {{ selectedBreakdown.create.length }} คน
          </span>
        </div>

        <button
          type="button"
          @click="showConfirmModal = true"
          :disabled="totalSelectedCount === 0 || executing"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-sm font-black text-white shadow-md shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ShieldCheck class="h-4 w-4" />
          <span>ตรวจสอบสรุปและยืนยัน Sync ({{ totalSelectedCount }} รายการ)</span>
        </button>
      </div>
    </div>

    <!-- ========================================== -->
    <!-- MANUAL V4 MASTER PICKER MODAL              -->
    <!-- ========================================== -->
    <Teleport to="body">
      <div
        v-if="manualPickerItem"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div class="absolute inset-0 bg-black/50 backdrop-blur-xs" @click="manualPickerItem = null"></div>
        <div class="relative w-full max-w-xl rounded-2xl bg-white p-5 shadow-2xl space-y-4 animate-fade-in-up">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-base font-black text-gray-900">
                เลือกจับคู่กับลูกค้าใน manowzab-v4
              </h3>
              <p class="text-xs text-gray-500 mt-0.5">
                กำลังจับคู่ให้: <b class="text-blue-700">{{ manualPickerItem.spCustomer.name }}</b>
                <span v-if="manualPickerItem.spCustomer.phoneNumber"> ({{ manualPickerItem.spCustomer.phoneNumber }})</span>
              </p>
            </div>
            <button
              type="button"
              @click="manualPickerItem = null"
              class="rounded-full p-1 text-gray-400 hover:bg-gray-100 cursor-pointer"
            >
              <X class="h-5 w-5" />
            </button>
          </div>

          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              v-model="manualPickerSearch"
              type="text"
              placeholder="พิมพ์ชื่อเล่น, ชื่อผู้รับ, เบอร์โทร หรือที่อยู่ใน manowzab-v4..."
              class="w-full rounded-xl border border-gray-300 pl-9 pr-4 py-2 text-sm focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>

          <div class="max-h-80 overflow-y-auto divide-y divide-gray-100 rounded-xl border border-gray-200">
            <div v-if="manualPickerCandidates.length === 0" class="p-6 text-center text-xs text-gray-500">
              ไม่พบลูกค้าใน manowzab-v4 ที่ตรงกับคำค้นหา
            </div>
            <button
              v-for="v4 in manualPickerCandidates"
              :key="v4.v4Key"
              type="button"
              @click="applyManualPair(v4)"
              class="w-full p-3 text-left hover:bg-indigo-50 transition-colors cursor-pointer space-y-0.5"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-sm font-bold text-gray-900 truncate">{{ v4.name }}</span>
                  <span
                    v-if="v4.ambiguousName"
                    class="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 shrink-0"
                  >
                    ⚠️ ชื่อซ้ำหลายบัญชี
                  </span>
                </div>
                <span v-if="v4.primaryPhone" class="text-xs font-mono font-bold text-emerald-700 shrink-0">
                  📞 {{ v4.primaryPhone }}
                </span>
              </div>
              <p v-if="v4.recipientName && v4.recipientName !== v4.name" class="text-xs text-indigo-700">
                ผู้รับ: {{ v4.recipientName }}
              </p>
              <p v-if="v4.address" class="text-[11px] text-gray-500 truncate">
                📍 {{ v4.address }}
              </p>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ========================================== -->
    <!-- PRE-FLIGHT SAFETY CONFIRMATION MODAL       -->
    <!-- ========================================== -->
    <Teleport to="body">
      <div
        v-if="showConfirmModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div class="absolute inset-0 bg-black/50 backdrop-blur-xs" @click="!executing && (showConfirmModal = false)"></div>
        <div class="relative w-full max-w-2xl rounded-2xl bg-white p-5 md:p-6 shadow-2xl space-y-4 animate-fade-in-up max-h-[88vh] flex flex-col">
          <div class="flex items-center justify-between border-b border-gray-100 pb-3">
            <div class="flex items-center gap-2">
              <ShieldCheck class="h-5 w-5 text-emerald-600" />
              <h3 class="text-lg font-black text-gray-900">
                ยืนยันรายการก่อน Sync จริง
              </h3>
            </div>
            <button
              v-if="!executing"
              type="button"
              @click="showConfirmModal = false"
              class="rounded-full p-1 text-gray-400 hover:bg-gray-100 cursor-pointer"
            >
              <X class="h-5 w-5" />
            </button>
          </div>

          <!-- Progress State -->
          <div v-if="executing" class="py-8 space-y-4 text-center">
            <div class="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></div>
            <div>
              <p class="text-sm font-black text-gray-900">
                กำลังดำเนินการ {{ progress.completed }} / {{ progress.total }}
              </p>
              <p class="text-xs text-gray-500 mt-1">{{ progress.currentLabel }}</p>
            </div>
            <div class="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div
                class="h-full rounded-full bg-emerald-600 transition-all duration-200"
                :style="{ width: (progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0) + '%' }"
              ></div>
            </div>
            <p class="text-[11px] text-amber-700 font-semibold">
              กรุณาอย่าปิดหน้าต่างนี้จนกว่าจะดำเนินการเสร็จสิ้น
            </p>
          </div>

          <!-- Pre-Flight Checklist -->
          <div v-else class="space-y-4 overflow-y-auto pr-1">
            <div class="grid grid-cols-3 gap-2.5 text-center">
              <div class="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <p class="text-[11px] font-bold text-emerald-700">เติมข้อมูลเดิม</p>
                <p class="text-2xl font-black text-emerald-900">{{ selectedBreakdown.enrich.length }}</p>
                <p class="text-[10px] text-emerald-600">ไม่เปลี่ยนชื่อ</p>
              </div>
              <div class="rounded-xl bg-purple-50 border border-purple-200 p-3">
                <p class="text-[11px] font-bold text-purple-700">รวมชื่อ + ย้ายบิล</p>
                <p class="text-2xl font-black text-purple-900">{{ selectedBreakdown.merge.length }}</p>
                <p class="text-[10px] text-purple-600">ใช้ Transaction ปลอดภัย</p>
              </div>
              <div class="rounded-xl bg-blue-50 border border-blue-200 p-3">
                <p class="text-[11px] font-bold text-blue-700">เพิ่มรายชื่อใหม่</p>
                <p class="text-2xl font-black text-blue-900">{{ selectedBreakdown.create.length }}</p>
                <p class="text-[10px] text-blue-600">สำหรับ Autocomplete</p>
              </div>
            </div>

            <!-- Explicit Merge Pairs Sanity Check List -->
            <div
              v-if="selectedBreakdown.merge.length > 0"
              class="rounded-xl border border-purple-200 bg-purple-50/50 p-3.5 space-y-2"
            >
              <p class="text-xs font-black text-purple-900">
                🔀 ตรวจทานรายชื่อคู่ที่จะรวมและย้ายประวัติยอดขาย ({{ selectedBreakdown.merge.length }} คู่):
              </p>
              <div class="max-h-48 overflow-y-auto space-y-1.5 text-xs">
                <div
                  v-for="op in selectedBreakdown.merge"
                  :key="op.sourceName + '->' + op.targetName"
                  class="flex items-center justify-between gap-2 rounded-lg bg-white border border-purple-100 px-3 py-2"
                >
                  <div class="min-w-0">
                    <span class="font-bold text-gray-800">{{ op.sourceName }}</span>
                    <span class="mx-1.5 text-purple-600 font-black">→</span>
                    <span class="font-black text-indigo-700">{{ op.targetName }}</span>
                  </div>
                  <span class="shrink-0 rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                    {{ op.spCustomer.salesStats.totalOrders }} บิล (฿{{ formatCurrency(op.spCustomer.salesStats.totalAmount) }})
                  </span>
                </div>
              </div>
            </div>

            <div class="rounded-xl bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 space-y-1">
              <p>• ระบบ <b>ไม่ลบประวัติการขาย</b> และ <b>ไม่เขียนทับหมายเหตุ (note) เดิม</b> ของคุณ</p>
              <p>• ทุกชื่อเดิมที่ถูกรวมจะถูกเก็บไว้ใน <code>aliases</code> เพื่อให้ค้นหาและจับคู่ไฟล์ COD รอบหน้าอัตโนมัติ</p>
              <p>• ข้อมูลใน <b>manowzab-v4</b> จะไม่ถูกแก้ไขใดๆ ทั้งสิ้น (อ่านอย่างเดียว)</p>
            </div>

            <div class="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
              <button
                type="button"
                @click="showConfirmModal = false"
                class="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                กลับไปตรวจอีกครั้ง
              </button>
              <button
                type="button"
                @click="executeApprovedSync"
                class="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs md:text-sm font-black text-white shadow-md hover:bg-emerald-700 cursor-pointer"
              >
                ✅ ยืนยันดำเนินการ Sync ({{ totalSelectedCount }} รายการ)
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import Swal from "sweetalert2";
import {
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  Lock,
  Sparkles,
  Upload,
  ShieldCheck,
  Search,
  X,
  Link2,
} from "lucide-vue-next";
import {
  isV4Configured,
  subscribeV4Auth,
  loginV4Admin,
  logoutV4Admin,
  fetchV4MasterSnapshot,
  pushSalesStatsToV4,
  pushReverseEnrichToV4,
  fetchV4RecentLiveSessions,
} from "../firebase/manowzabV4.js";
import { getAllSales } from "../services/salesService.js";
import {
  fetchAllSalesPilotCustomers,
  fetchRecentSyncLogs,
  executeCustomerSyncPlan,
} from "../services/customerSyncService.js";
import { useSalesStore } from "../stores/salesStore.js";
import { useCustomerStore } from "../stores/customerStore.js";
import { formatCurrency } from "../utils/formatUtils.js";
import { formatThaiDateTime, formatThaiShortDate } from "../utils/dateUtils.js";
import {
  REASON_LABELS,
  buildV4MasterCustomers,
  analyzeCustomerSync,
  computeCustomerFieldDiffs,
  dedupeSyncOperations,
} from "../utils/customerSyncUtils.js";
import {
  buildV4SalesStatsPlan,
  buildReverseEnrichPlan,
  buildCodItemCountSuggestions,
} from "../utils/phase3SyncUtils.js";
import {
  v4AutoSyncState,
  setV4AutoSyncEnabled,
  triggerV4AutoSyncNow,
} from "../services/v4AutoSyncService.js";

const salesStore = useSalesStore();
const customerStore = useCustomerStore();

// --- V4 Connection Auth State ---
const v4Configured = isV4Configured();
const v4Auth = ref({ ready: false, authenticated: false, user: null });
const v4Email = ref("");
const v4Password = ref("");
const v4LoggingIn = ref(false);
const v4LoginError = ref("");
let unsubV4Auth = null;

// --- Analysis & Review State ---
const analyzing = ref(false);
const analysisError = ref("");
const sourceLabel = ref("manowzab-v4");
const v4Masters = ref([]);
const analysis = ref(null);

// Unified per-item decision state:
// decisions[item.id] = { mode: 'skip' | 'fill_empty' | 'prefer_v4', manualV4Key: string | null }
const decisions = ref({});
const recentLogs = ref([]);

const activeTab = ref("readyEnrich");
const workspaceMode = ref("pull"); // 'pull' | 'phase3'
const phase3Tab = ref("vipStats"); // 'vipStats' | 'reverseEnrich' | 'codItems'
const phase3Busy = ref(false);
const phase3StatsPlan = ref(null);
const phase3VipSelected = ref({});
const phase3ReverseEnrich = ref([]);
const phase3ReverseSelected = ref({});
const cachedSpCustomers = ref([]);
const cachedSpSales = ref([]);
const codItemScanned = ref(false);
const codItemScanning = ref(false);
const codItemSuggestions = ref([]);
const codItemSelected = ref({});
const codItemOverride = ref({});
const tabSearch = ref("");
const currentPage = ref(1);
const itemsPerPage = 25;

// Manual Picker Modal
const manualPickerItem = ref(null);
const manualPickerSearch = ref("");

// Execution Modal
const showConfirmModal = ref(false);
const executing = ref(false);
const progress = ref({ completed: 0, total: 0, currentLabel: "" });
const lastRunResult = ref(null);

// --- Auth Handlers ---
const handleV4Login = async () => {
  v4LoggingIn.value = true;
  v4LoginError.value = "";
  try {
    await loginV4Admin(v4Email.value, v4Password.value);
    v4Password.value = "";
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "เชื่อมต่อ manowzab-v4 สำเร็จ",
      showConfirmButton: false,
      timer: 1800,
    });
  } catch (error) {
    v4LoginError.value = error.message || "อีเมลหรือรหัสผ่าน manowzab-v4 ไม่ถูกต้อง";
  } finally {
    v4LoggingIn.value = false;
  }
};

const handleV4Logout = async () => {
  await logoutV4Admin();
  Swal.fire({
    toast: true,
    position: "top-end",
    icon: "info",
    title: "ออกจากบัญชีเชื่อมต่อ manowzab-v4 แล้ว",
    showConfirmButton: false,
    timer: 1500,
  });
};

// --- Initialize Review Decisions from Dry-Run Result ---
const initDecisionsFromAnalysis = (result) => {
  const next = {};
  for (const item of result.readyEnrich) {
    next[item.id] = { mode: "fill_empty", manualV4Key: null };
  }
  for (const item of result.readyMerge) {
    next[item.id] = { mode: "skip", manualV4Key: null };
  }
  for (const item of result.review) {
    next[item.id] = { mode: "skip", manualV4Key: null };
  }
  for (const item of result.conflicts) {
    next[item.id] = { mode: "skip", manualV4Key: null };
  }
  for (const item of result.newFromV4) {
    next[item.id] = { mode: "skip", manualV4Key: null };
  }
  for (const item of result.unmatchedSP) {
    next[item.id] = { mode: "skip", manualV4Key: null };
  }
  decisions.value = next;

  // Pick the most actionable non-empty tab automatically
  if (result.readyEnrich.length > 0) activeTab.value = "readyEnrich";
  else if (result.readyMerge.length > 0) activeTab.value = "readyMerge";
  else if (result.review.length > 0) activeTab.value = "review";
  else if (result.conflicts.length > 0) activeTab.value = "conflicts";
  else if (result.newFromV4.length > 0) activeTab.value = "newFromV4";
  else activeTab.value = "unmatchedSP";
};

const runAnalysisWithSnapshot = async (snapshot, label) => {
  analyzing.value = true;
  analysisError.value = "";
  lastRunResult.value = null;
  sourceLabel.value = label;

  try {
    const [spCustomers, spSales] = await Promise.all([
      fetchAllSalesPilotCustomers(),
      getAllSales({ mode: "all" }),
    ]);

    const masters = buildV4MasterCustomers({
      addressBook: snapshot.addressBook || snapshot.address_book || {},
      deliveryCustomers: snapshot.deliveryCustomers || snapshot.delivery_customers || {},
      nicknames: snapshot.nicknames || {},
      blacklist: snapshot.blacklist || snapshot.settings?.blacklist || {},
    });

    if (masters.length === 0) {
      throw new Error("ไม่พบข้อมูลลูกค้าใน manowzab-v4 (ตรวจสอบว่ามี address_book หรือ delivery_customers)");
    }

    const result = analyzeCustomerSync({
      v4Masters: masters,
      salesPilotCustomers: spCustomers,
      salesList: spSales,
      currentYear: new Date().getFullYear(),
    });

    v4Masters.value = masters;
    cachedSpCustomers.value = spCustomers;
    cachedSpSales.value = spSales;
    analysis.value = result;
    initDecisionsFromAnalysis(result);
    currentPage.value = 1;

    // Build Phase 3 plans from the same snapshot (zero extra DB reads)
    const rawAddressBook = snapshot.addressBook || snapshot.address_book || {};
    const statsPlan = buildV4SalesStatsPlan({
      salesList: spSales,
      addressBook: rawAddressBook,
      currentYear: new Date().getFullYear(),
    });
    phase3StatsPlan.value = statsPlan;
    const vipSel = {};
    for (const u of statsPlan.updates) vipSel[u.id] = u.defaultSelected;
    phase3VipSelected.value = vipSel;

    const revPlan = buildReverseEnrichPlan({
      salesPilotCustomers: spCustomers,
      salesList: spSales,
      addressBook: rawAddressBook,
    });
    phase3ReverseEnrich.value = revPlan;
    const revSel = {};
    for (const u of revPlan) revSel[u.id] = u.defaultSelected;
    phase3ReverseSelected.value = revSel;

    codItemScanned.value = false;
    codItemSuggestions.value = [];
    codItemSelected.value = {};
    codItemOverride.value = {};
  } catch (error) {
    console.error("Analysis failed:", error);
    analysisError.value = error.message || "เกิดข้อผิดพลาดระหว่างวิเคราะห์ข้อมูล";
  } finally {
    analyzing.value = false;
  }
};

const runLiveAnalysis = async () => {
  analyzing.value = true;
  analysisError.value = "";
  try {
    const snapshot = await fetchV4MasterSnapshot();
    await runAnalysisWithSnapshot(snapshot, "manowzab-v4 (RTDB Live)");
  } catch (error) {
    analyzing.value = false;
    analysisError.value = error.message || "ไม่สามารถดึงข้อมูลจาก manowzab-v4 ได้";
  }
};

const handleJsonImport = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    await runAnalysisWithSnapshot(parsed, `JSON (${file.name})`);
  } catch (error) {
    analysisError.value = `อ่านไฟล์ JSON ไม่สำเร็จ: ${error.message}`;
  }
};

// --- Item Helpers (Supporting Manual Re-Pairing) ---
const v4MasterByKey = computed(() => {
  const map = new Map();
  for (const m of v4Masters.value) map.set(m.v4Key, m);
  return map;
});

const effectiveV4 = (item) => {
  const manualKey = decisions.value[item.id]?.manualV4Key;
  if (manualKey && v4MasterByKey.value.has(manualKey)) {
    return v4MasterByKey.value.get(manualKey);
  }
  return item.v4Master || null;
};

const effectiveAction = (item) => {
  if (item.category === "newFromV4") return "create";
  const v4 = effectiveV4(item);
  if (!v4 || !item.spCustomer) return "none";
  return item.spCustomer.name === v4.name ? "enrich" : "merge";
};

const effectiveReasons = (item) => {
  if (decisions.value[item.id]?.manualV4Key) {
    return ["เลือกจับคู่ด้วยตนเอง"];
  }
  return item.reasons || [];
};

const isItemSelected = (id) => {
  const mode = decisions.value[id]?.mode;
  return Boolean(mode && mode !== "skip");
};

const effectiveDiffs = (item) => {
  const v4 = effectiveV4(item);
  if (!v4) return [];
  const rawMode = decisions.value[item.id]?.mode;
  const mode = rawMode === "prefer_v4" ? "prefer_v4" : "fill_empty";
  return computeCustomerFieldDiffs(item.spCustomer, v4, mode);
};

// --- Tabs & Counts ---
const countSelectedIn = (items = []) => {
  let n = 0;
  for (const item of items) {
    if (isItemSelected(item.id) && effectiveV4(item)) n++;
  }
  return n;
};

const reviewTabs = computed(() => {
  if (!analysis.value) return [];
  return [
    {
      key: "readyEnrich",
      emoji: "🟢",
      label: "เติมข้อมูลตรงกัน",
      fullTitle: "ตรงกันชัดเจน — เติมข้อมูลที่ขาด (ปลอดภัยสูงสุด)",
      description: "ชื่อตรงกัน 100% ไม่มีข้อมูลขัดแย้ง ระบบจะเติมเฉพาะเบอร์โทร ที่อยู่ ชื่อผู้รับ ช่องทาง และแบล็กลิสต์ โดยไม่เปลี่ยนชื่อลูกค้า",
      hint: "ไม่เปลี่ยนชื่อ · ปลอดภัย",
      count: analysis.value.readyEnrich.length,
      selectedCount: countSelectedIn(analysis.value.readyEnrich),
      activeClass: "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20",
    },
    {
      key: "readyMerge",
      emoji: "🔀",
      label: "แนะนำรวมชื่อ",
      fullTitle: "แนะนำรวมชื่อเข้าหาชื่อหลัก manowzab-v4",
      description: "พบเบอร์โทรหรือชื่อผู้รับตรงกับ manowzab-v4 เป๊ะ (เช่น ชื่อจริงจาก COD ↔ ชื่อเล่นจากโอน) ตรวจสอบแล้วติ๊กเพื่อรวมยอดขายเป็นคนเดียวกัน",
      hint: "ย้ายบิลเข้าชื่อหลัก v4",
      count: analysis.value.readyMerge.length,
      selectedCount: countSelectedIn(analysis.value.readyMerge),
      activeClass: "border-purple-500 bg-purple-50/70 ring-2 ring-purple-500/20",
    },
    {
      key: "review",
      emoji: "🟡",
      label: "ชื่อคล้าย ควรตรวจ",
      fullTitle: "ชื่อคล้ายกัน — กรุณาตรวจสอบก่อนเลือก",
      description: "จับคู่จากการตัดคำนำหน้า (คุณ/พี่) ชื่อผู้รับ หรือที่อยู่คล้ายกัน กรุณาเทียบซ้าย-ขวาก่อนติ๊กเลือก",
      hint: "ต้องตรวจก่อนเลือก",
      count: analysis.value.review.length,
      selectedCount: countSelectedIn(analysis.value.review),
      activeClass: "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20",
    },
    {
      key: "conflicts",
      emoji: "🔴",
      label: "ข้อมูลขัดแย้ง",
      fullTitle: "ระวัง! ข้อมูลขัดแย้ง (เบอร์หรือที่อยู่ต่างกัน)",
      description: "ชื่อตรงกันแต่พบเบอร์โทรหรือที่อยู่ไม่ตรงกัน หรือมีหลาย YouTube ID ระบบล็อกไว้ให้คุณเลือกวิธีจัดการทีละราย",
      hint: "ตรวจทีละรายเท่านั้น",
      count: analysis.value.conflicts.length,
      selectedCount: countSelectedIn(analysis.value.conflicts),
      activeClass: "border-red-500 bg-red-50/70 ring-2 ring-red-500/20",
    },
    {
      key: "newFromV4",
      emoji: "🔵",
      label: "รายชื่อใหม่จาก v4",
      fullTitle: "รายชื่อลูกค้าใหม่จาก manowzab-v4",
      description: "มีอยู่ในสมุดที่อยู่ manowzab-v4 แต่ยังไม่มีใน SalesPilot (แนะนำให้นำเข้าเพื่อให้หน้าบันทึกยอดโอนมี Autocomplete ครบ ชื่อจะได้ไม่แตกซ้ำ)",
      hint: "นำเข้าไว้ใช้ Autocomplete",
      count: analysis.value.newFromV4.length,
      selectedCount: countSelectedIn(analysis.value.newFromV4),
      activeClass: "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20",
    },
    {
      key: "unmatchedSP",
      emoji: "🟣",
      label: "ไม่พบใน v4",
      fullTitle: "มีเฉพาะใน SalesPilot (ไม่พบใน manowzab-v4)",
      description: "รายชื่อที่ยังไม่พบคู่ใน manowzab-v4 เรียงตามยอดซื้อมากไปน้อย สามารถกด 'เลือกจับคู่กับ v4' เองได้หากสะกดชื่อต่างกัน",
      hint: "จับคู่เองได้ถ้าพิมพ์ผิด",
      count: analysis.value.unmatchedSP.length,
      selectedCount: countSelectedIn(analysis.value.unmatchedSP),
      activeClass: "border-slate-500 bg-slate-100/80 ring-2 ring-slate-500/20",
    },
  ];
});

const activeTabMeta = computed(
  () => reviewTabs.value.find((t) => t.key === activeTab.value) || reviewTabs.value[0] || {}
);

const currentTabItems = computed(() => {
  if (!analysis.value) return [];
  return analysis.value[activeTab.value] || [];
});

const filteredCurrentItems = computed(() => {
  const q = tabSearch.value.trim().toLowerCase();
  if (!q) return currentTabItems.value;
  return currentTabItems.value.filter((item) => {
    const sp = item.spCustomer;
    const v4 = effectiveV4(item);
    return (
      (sp?.name || "").toLowerCase().includes(q) ||
      (sp?.phoneNumber || "").toLowerCase().includes(q) ||
      (v4?.name || "").toLowerCase().includes(q) ||
      (v4?.recipientName || "").toLowerCase().includes(q) ||
      (v4?.primaryPhone || "").toLowerCase().includes(q)
    );
  });
});

const totalTabPages = computed(() =>
  Math.max(1, Math.ceil(filteredCurrentItems.value.length / itemsPerPage))
);

const visibleItems = computed(() => {
  const page = Math.min(currentPage.value, totalTabPages.value);
  const start = (page - 1) * itemsPerPage;
  return filteredCurrentItems.value.slice(start, start + itemsPerPage);
});

// --- Build Approved Operations List (Unified + Deduplicated) ---
const approvedOperations = computed(() => {
  if (!analysis.value) return [];
  const allItems = [
    ...analysis.value.readyEnrich,
    ...analysis.value.readyMerge,
    ...analysis.value.review,
    ...analysis.value.conflicts,
    ...analysis.value.newFromV4,
    ...analysis.value.unmatchedSP,
  ];

  const ops = [];
  for (const item of allItems) {
    const d = decisions.value[item.id];
    if (!d || !d.mode || d.mode === "skip") continue;
    const v4 = effectiveV4(item);
    if (!v4) continue;

    ops.push({
      type: effectiveAction(item),
      sourceName: item.spCustomer?.name || "",
      targetName: v4.name,
      spCustomer: item.spCustomer,
      v4Master: v4,
      mode: d.mode === "prefer_v4" ? "prefer_v4" : "fill_empty",
    });
  }
  return dedupeSyncOperations(ops);
});

const selectedBreakdown = computed(() => {
  const enrich = [];
  const merge = [];
  const create = [];
  for (const op of approvedOperations.value) {
    if (op.type === "merge") merge.push(op);
    else if (op.type === "create") create.push(op);
    else enrich.push(op);
  }
  return { enrich, merge, create };
});

const totalSelectedCount = computed(() => approvedOperations.value.length);

// --- Selection & Manual Pairing Actions ---
const toggleSelect = (id, checked, checkedMode = "fill_empty") => {
  const prev = decisions.value[id] || { mode: "skip", manualV4Key: null };
  decisions.value = {
    ...decisions.value,
    [id]: { ...prev, mode: checked ? checkedMode : "skip" },
  };
};

const setDecisionMode = (id, mode) => {
  const prev = decisions.value[id] || { mode: "skip", manualV4Key: null };
  decisions.value = {
    ...decisions.value,
    [id]: { ...prev, mode: mode || "skip" },
  };
};

const selectAllInActiveTab = (checked) => {
  const next = { ...decisions.value };
  const targetMode = activeTab.value === "newFromV4" ? "prefer_v4" : "fill_empty";
  for (const item of filteredCurrentItems.value) {
    const v4 = effectiveV4(item);
    if (!v4) continue;
    // Never bulk-select ambiguous multi-account v4 entries in newFromV4
    if (checked && activeTab.value === "newFromV4" && v4.ambiguousName) continue;
    const prev = next[item.id] || { mode: "skip", manualV4Key: null };
    next[item.id] = { ...prev, mode: checked ? targetMode : "skip" };
  }
  decisions.value = next;
};

const openManualPicker = (item) => {
  manualPickerItem.value = item;
  manualPickerSearch.value = item.spCustomer?.name || "";
};

const manualPickerCandidates = computed(() => {
  const q = manualPickerSearch.value.trim().toLowerCase();
  const list = v4Masters.value;
  if (!q) return list.slice(0, 40);
  return list
    .filter(
      (v4) =>
        v4.name.toLowerCase().includes(q) ||
        (v4.recipientName || "").toLowerCase().includes(q) ||
        (v4.primaryPhone || "").toLowerCase().includes(q) ||
        (v4.address || "").toLowerCase().includes(q)
    )
    .slice(0, 40);
});

const applyManualPair = (v4) => {
  const item = manualPickerItem.value;
  if (!item) return;
  const prev = decisions.value[item.id] || { mode: "skip", manualV4Key: null };
  decisions.value = {
    ...decisions.value,
    [item.id]: {
      ...prev,
      manualV4Key: v4.v4Key,
      mode: prev.mode && prev.mode !== "skip" ? prev.mode : "fill_empty",
    },
  };
  manualPickerItem.value = null;
};

const clearManualPair = (id) => {
  const prev = decisions.value[id];
  if (!prev) return;
  decisions.value = {
    ...decisions.value,
    [id]: { mode: "skip", manualV4Key: null },
  };
};

// --- Execute Approved Sync ---
const executeApprovedSync = async () => {
  const ops = approvedOperations.value;
  if (ops.length === 0 || executing.value) return;

  executing.value = true;
  progress.value = { completed: 0, total: ops.length, currentLabel: "กำลังเริ่มต้น..." };

  try {
    const res = await executeCustomerSyncPlan(ops, {
      sourceLabel: sourceLabel.value,
      onProgress: (p) => {
        progress.value = p;
      },
    });

    lastRunResult.value = res;
    showConfirmModal.value = false;
    analysis.value = null;

    // Refresh SalesPilot stores & audit logs so other pages see fresh data immediately
    salesStore.invalidateCache();
    customerStore.fetchCustomers(true);
    fetchRecentSyncLogs(6).then((logs) => {
      recentLogs.value = logs;
    });

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: res.errors.length === 0 ? "success" : "warning",
      title: `Sync สำเร็จ (${res.enrichedCount + res.mergedCount + res.createdCount} รายการ)`,
      showConfirmButton: false,
      timer: 2500,
    });
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "ดำเนินการ Sync ไม่สำเร็จ",
      text: error.message,
    });
  } finally {
    executing.value = false;
  }
};

// --- Phase 3 Computed & Handlers ---
const selectedVipStatsItems = computed(() =>
  (phase3StatsPlan.value?.updates || []).filter((u) => phase3VipSelected.value[u.id])
);
const selectedVipStatsCount = computed(() => selectedVipStatsItems.value.length);

const selectedReverseItems = computed(() =>
  phase3ReverseEnrich.value.filter((u) => phase3ReverseSelected.value[u.id])
);
const selectedReverseCount = computed(() => selectedReverseItems.value.length);

const selectedCodItemUpdates = computed(() =>
  codItemSuggestions.value
    .filter((u) => codItemSelected.value[u.id])
    .map((u) => ({
      id: u.saleId,
      itemCount: codItemOverride.value[u.id] ?? u.suggestedItemCount,
    }))
);
const selectedCodItemCount = computed(() => selectedCodItemUpdates.value.length);

const vipTierLabel = (tier) => {
  if (tier === "diamond") return "💎 Diamond VIP";
  if (tier === "gold") return "👑 Gold VIP";
  if (tier === "silver") return "⭐ ลูกค้าประจำ";
  return "ลูกค้าทั่วไป";
};

const vipTierBadgeClass = (tier) => {
  if (tier === "diamond") return "bg-sky-100 text-sky-800 border border-sky-200";
  if (tier === "gold") return "bg-amber-100 text-amber-800 border border-amber-300";
  if (tier === "silver") return "bg-purple-100 text-purple-800 border border-purple-200";
  return "bg-gray-100 text-gray-600";
};

const toggleAllPhase3Stats = (checked) => {
  const next = {};
  for (const u of phase3StatsPlan.value?.updates || []) next[u.id] = checked;
  phase3VipSelected.value = next;
};

const toggleAllReverseEnrich = (checked) => {
  const next = {};
  for (const u of phase3ReverseEnrich.value) next[u.id] = checked;
  phase3ReverseSelected.value = next;
};

const handleAutoSyncQuickRun = async () => {
  await triggerV4AutoSyncNow("sync_view_quick");
};

const handlePushVipStats = async () => {
  const items = selectedVipStatsItems.value;
  if (!items.length || phase3Busy.value) return;

  const confirm = await Swal.fire({
    icon: "question",
    title: "ยืนยันส่งยอดซื้อจริงขึ้น manowzab-v4?",
    html: `จะอัปเดตยอดซื้อจริงและป้าย VIP ให้ลูกค้า <b>${items.length} คน</b> ในสมุดที่อยู่ <b>manowzab-v4</b><br><span style="font-size:12px;color:#6b7280">(เขียนเฉพาะฟิลด์ salesStats ไม่กระทบชื่อ เบอร์ หรือที่อยู่เดิม)</span>`,
    showCancelButton: true,
    confirmButtonText: "ยืนยันส่งข้อมูล",
    cancelButtonText: "ยกเลิก",
  });
  if (!confirm.isConfirmed) return;

  phase3Busy.value = true;
  try {
    const res = await pushSalesStatsToV4(items);
    const pushedIds = new Set(items.map((i) => i.id));
    if (phase3StatsPlan.value) {
      phase3StatsPlan.value = {
        ...phase3StatsPlan.value,
        updates: phase3StatsPlan.value.updates.filter((u) => !pushedIds.has(u.id)),
        alreadyUpToDateCount: (phase3StatsPlan.value.alreadyUpToDateCount || 0) + res.updatedCount,
      };
    }
    Swal.fire({
      icon: "success",
      title: "ส่งยอดซื้อจริงขึ้น manowzab-v4 แล้ว!",
      text: `อัปเดตป้าย VIP สำเร็จ ${res.updatedCount} คน`,
      timer: 2200,
      showConfirmButton: false,
    });
  } catch (error) {
    Swal.fire({ icon: "error", title: "ส่งข้อมูลไม่สำเร็จ", text: error.message });
  } finally {
    phase3Busy.value = false;
  }
};

const handlePushReverseEnrich = async () => {
  const items = selectedReverseItems.value;
  if (!items.length || phase3Busy.value) return;

  const confirm = await Swal.fire({
    icon: "question",
    title: "ยืนยันเติมข้อมูลเข้าช่องว่างใน manowzab-v4?",
    html: `จะเติมเบอร์โทร / ที่อยู่ / วิธีชำระที่ว่างอยู่ให้ลูกค้า <b>${items.length} คน</b> ใน <b>manowzab-v4</b><br><span style="font-size:12px;color:#6b7280">(ตรวจซ้ำก่อนเขียน ไม่ทับข้อมูลที่มีอยู่แล้วเด็ดขาด)</span>`,
    showCancelButton: true,
    confirmButtonText: "ยืนยันเติมข้อมูล",
    cancelButtonText: "ยกเลิก",
  });
  if (!confirm.isConfirmed) return;

  phase3Busy.value = true;
  try {
    const res = await pushReverseEnrichToV4(items);
    const pushedIds = new Set(items.map((i) => i.id));
    phase3ReverseEnrich.value = phase3ReverseEnrich.value.filter((u) => !pushedIds.has(u.id));
    Swal.fire({
      icon: "success",
      title: "เติมข้อมูลกลับ manowzab-v4 สำเร็จ!",
      text: `อัปเดตช่องที่ว่าง ${res.updatedCount} คน (ข้าม ${res.skippedCount} คนที่มีข้อมูลอยู่แล้ว)`,
      timer: 2400,
      showConfirmButton: false,
    });
  } catch (error) {
    Swal.fire({ icon: "error", title: "เติมข้อมูลไม่สำเร็จ", text: error.message });
  } finally {
    phase3Busy.value = false;
  }
};

const scanLiveHistoryForCod = async () => {
  if (codItemScanning.value) return;
  codItemScanning.value = true;
  try {
    const sessions = await fetchV4RecentLiveSessions(60, 40);
    const suggestions = buildCodItemCountSuggestions({
      salesList: cachedSpSales.value,
      salesPilotCustomers: cachedSpCustomers.value,
      liveSessions: sessions,
      maxLookbackDays: 10,
    });
    codItemSuggestions.value = suggestions;
    const sel = {};
    const ovr = {};
    for (const s of suggestions) {
      sel[s.id] = s.defaultSelected;
      ovr[s.id] = s.suggestedItemCount;
    }
    codItemSelected.value = sel;
    codItemOverride.value = ovr;
    codItemScanned.value = true;
  } catch (error) {
    Swal.fire({ icon: "error", title: "สแกนประวัติไลฟ์ไม่สำเร็จ", text: error.message });
  } finally {
    codItemScanning.value = false;
  }
};

const handleApplyCodItemCounts = async () => {
  const updates = selectedCodItemUpdates.value;
  if (!updates.length || phase3Busy.value) return;

  const confirm = await Swal.fire({
    icon: "question",
    title: "ยืนยันอัปเดตจำนวนตัวบิล COD?",
    html: `จะอัปเดตจำนวนตัว (<code>itemCount</code>) ให้บิล COD จำนวน <b>${updates.length} บิล</b> ใน SalesPilot`,
    showCancelButton: true,
    confirmButtonText: "ยืนยันอัปเดต",
    cancelButtonText: "ยกเลิก",
  });
  if (!confirm.isConfirmed) return;

  phase3Busy.value = true;
  try {
    const count = await salesStore.batchUpdateItemCounts(updates);
    const updatedIds = new Set(updates.map((u) => u.id));
    codItemSuggestions.value = codItemSuggestions.value.filter((s) => !updatedIds.has(s.saleId));
    Swal.fire({
      icon: "success",
      title: "อัปเดตจำนวนตัว COD สำเร็จ!",
      text: `อัปเดตแล้ว ${count} บิล`,
      timer: 2000,
      showConfirmButton: false,
    });
  } catch (error) {
    Swal.fire({ icon: "error", title: "อัปเดตไม่สำเร็จ", text: error.message });
  } finally {
    phase3Busy.value = false;
  }
};

// --- Visual Helpers ---
const cardBorderClass = (item) => {
  const selected = isItemSelected(item.id);
  if (item.category === "conflicts") {
    return selected
      ? "border-amber-400 bg-amber-50/20"
      : "border-red-200 bg-red-50/15";
  }
  if (selected && effectiveV4(item)) {
    return effectiveAction(item) === "merge"
      ? "border-purple-400 bg-purple-50/20 shadow-xs"
      : "border-emerald-400 bg-emerald-50/20 shadow-xs";
  }
  return "border-gray-200 bg-white";
};

const reasonPillClass = (reason) => {
  if (reason === "diff_phone" || reason === "diff_address" || reason === "ambiguous_v4") {
    return "bg-red-100 text-red-700";
  }
  if (reason === "same_phone" || reason === "linked_v4" || reason === "same_name") {
    return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  }
  return "bg-amber-50 text-amber-800 border border-amber-200";
};

const truncate = (str, len = 30) => {
  const s = String(str || "");
  return s.length > len ? s.slice(0, len) + "…" : s;
};

watch([activeTab, tabSearch], () => {
  currentPage.value = 1;
});

onMounted(() => {
  unsubV4Auth = subscribeV4Auth((state) => {
    v4Auth.value = state;
  });
  fetchRecentSyncLogs(6).then((logs) => {
    recentLogs.value = logs;
  });
});

onUnmounted(() => {
  unsubV4Auth?.();
});
</script>
