<template>
  <div class="flex h-screen bg-gray-50 font-sans print:block print:h-auto print:bg-white">
    <!-- Skip to main content link for keyboard / screen reader users -->
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-600 focus:text-white focus:rounded-lg focus:shadow-lg focus:font-bold focus:outline-none focus:ring-2 focus:ring-white"
    >
      ข้ามไปยังเนื้อหาหลัก (Skip to Content)
    </a>

    <!-- ========================================== -->
    <!-- SIDEBAR (DESKTOP ONLY > 768px)         -->
    <!-- ========================================== -->
    <aside
      class="hidden w-64 flex-col bg-slate-900 text-white md:flex transition-all duration-300 print:hidden"
    >
      <!-- App Logo/Name -->
      <div
        class="flex h-16 items-center justify-center border-b border-slate-800 bg-slate-900"
      >
        <h1
          class="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent"
        >
          ManowZab Sales
        </h1>
      </div>

      <!-- Desktop Navigation Links -->
      <nav class="flex-1 space-y-2 px-4 py-6" aria-label="เมนูหลักแถบข้าง">
        <router-link
          to="/"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          exact-active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="LayoutDashboard" class="mr-3 h-5 w-5" aria-hidden="true" />
          Dashboard
        </router-link>

        <router-link
          to="/transfer"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="CreditCard" class="mr-3 h-5 w-5" aria-hidden="true" />
          บันทึกยอดโอน
        </router-link>

        <router-link
          to="/import-cod"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="FileSpreadsheet" class="mr-3 h-5 w-5" aria-hidden="true" />
          นำเข้า COD
        </router-link>

        <router-link to="/all-sales" 
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="History" class="mr-3 h-5 w-5" aria-hidden="true" />
          ประวัติการขาย
        </router-link>

        <router-link
          to="/expenses"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="Receipt" class="mr-3 h-5 w-5" aria-hidden="true" />
          บันทึกรายจ่าย
        </router-link>

        <router-link
          to="/compare"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="TrendingUp" class="mr-3 h-5 w-5" aria-hidden="true" />
          เปรียบเทียบยอดขาย
        </router-link>

        <router-link
          to="/tax"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="Calculator" class="mr-3 h-5 w-5" aria-hidden="true" />
          วางแผนภาษี
        </router-link>

        <router-link
          to="/customers"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="User" class="mr-3 h-5 w-5" aria-hidden="true" />
          ข้อมูลลูกค้า
        </router-link>

        <router-link
          to="/lucky-draw"
          class="flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-white"
          active-class="bg-blue-600 text-white shadow-md"
        >
          <component :is="Gift" class="mr-3 h-5 w-5" aria-hidden="true" />
          จับฉลากลูกค้า
        </router-link>
      </nav>

      <!-- Version & Last Updated Display (Desktop) -->
      <div class="px-4 py-2 text-center space-y-0.5">
        <p class="text-xs text-slate-400 font-semibold">Version {{ appVersion }}</p>
        <p v-if="buildTimeFormatted" class="text-[10px] text-slate-500">
          อัปเดตเมื่อ: {{ buildTimeFormatted }}
        </p>
      </div>

      <!-- Logout (Desktop) -->
      <div class="border-t border-slate-800 p-4">
        <button
          @click="handleLogout"
          class="flex w-full items-center justify-center rounded-lg bg-red-500/10 py-2 text-sm font-medium text-red-400 hover:bg-red-500 hover:text-white transition-all"
        >
          <component :is="LogOut" class="mr-2 h-4 w-4" />
          ออกจากระบบ
        </button>
      </div>
    </aside>

    <!-- ========================================== -->
    <!-- MAIN CONTENT AREA                          -->
    <!-- ========================================== -->
    <div class="flex flex-1 flex-col h-full overflow-hidden relative print:block print:h-auto print:overflow-visible">
      <!-- Header -->
      <header
        class="flex h-16 items-center justify-between border-b bg-white px-4 shadow-sm md:px-6 z-10 print:hidden"
      >
        <div class="flex items-center">
          <!-- Mobile Logo (Visible only on small screens) -->
          <div class="md:hidden flex flex-col">
            <span
              class="text-base font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent leading-tight"
            >
              ManowZab
            </span>
            <span v-if="buildTimeFormatted" class="text-[9px] text-gray-400 font-medium">
              v{{ appVersion }} • {{ buildTimeFormatted }}
            </span>
          </div>
          <!-- Desktop Title (Visible only on large screens) -->
          <h2 class="hidden text-xl font-bold text-gray-800 md:block">
            ยอดขายร้านมะนาวแซ่บ 🍋🌶️
          </h2>
        </div>

        <!-- Right Side: Auto-Sync v4 Chip / Date / Logout (Mobile) -->
        <div class="flex items-center gap-2 md:gap-3">
          <button
            v-if="v4AutoSyncState.configured && v4AutoSyncState.v4Authenticated"
            type="button"
            @click="handleQuickV4Sync"
            :disabled="v4AutoSyncState.syncing"
            :title="v4SyncTooltip"
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-70"
            :class="
              v4AutoSyncState.syncing
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : v4AutoSyncState.lastError
                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : v4AutoSyncState.enabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'border-gray-200 bg-gray-100 text-gray-500 hover:bg-gray-200'
            "
          >
            <span
              class="h-2 w-2 rounded-full shrink-0"
              :class="
                v4AutoSyncState.syncing
                  ? 'bg-blue-500 animate-pulse'
                  : v4AutoSyncState.lastError
                    ? 'bg-amber-500'
                    : v4AutoSyncState.enabled
                      ? 'bg-emerald-500'
                      : 'bg-gray-400'
              "
            ></span>
            <span class="hidden sm:inline">
              {{
                v4AutoSyncState.syncing
                  ? 'ซิงค์ v4...'
                  : v4AutoSyncState.enabled
                    ? 'Auto-Sync v4'
                    : 'Auto-Sync ปิด'
              }}
            </span>
            <span class="sm:hidden">{{ v4AutoSyncState.syncing ? 'ซิงค์...' : 'v4' }}</span>
          </button>
          <router-link
            v-else-if="v4AutoSyncState.configured"
            to="/customer-sync"
            title="เข้าสู่ระบบบัญชีแอดมิน manowzab-v4 ครั้งเดียวเพื่อเปิด Auto-Sync ยอดซื้ออัตโนมัติ"
            class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <span>🔗</span>
            <span class="hidden sm:inline">เชื่อม Auto-Sync v4</span>
            <span class="sm:hidden">เชื่อม v4</span>
          </router-link>

          <div class="hidden md:flex flex-col items-end">
            <span class="text-sm font-semibold text-gray-700">
              📅 {{ todayThaiDate }}
            </span>
            <span v-if="buildTimeFormatted" class="text-[10px] text-gray-400">
              อัปเดตล่าสุด: {{ buildTimeFormatted }}
            </span>
          </div>
          <button
            @click="handleLogout"
            aria-label="ออกจากระบบ"
            title="ออกจากระบบ"
            class="md:hidden rounded-full p-2.5 text-gray-500 hover:bg-gray-100 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <component :is="LogOut" class="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <!-- Scrollable Page Content -->
      <main
        id="main-content"
        tabindex="-1"
        class="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 px-4 md:px-6 pt-2.5 md:pt-3 pb-24 md:pb-6 focus:outline-none print:overflow-visible print:bg-white print:p-0"
      >
        <router-view />
      </main>
    </div>

    <!-- ========================================== -->
    <!-- BOTTOM NAVIGATION (MOBILE ONLY < 768px)    -->
    <!-- ========================================== -->
    <nav
      class="fixed bottom-0 left-0 right-0 z-40 flex min-h-16 w-full items-center justify-around border-t border-gray-200 bg-white shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] md:hidden pb-safe print:hidden"
      aria-label="เมนูหลักแถบล่าง"
    >
      <router-link
        to="/"
        class="flex flex-1 flex-col items-center justify-center py-1.5 text-gray-500 transition-colors"
        exact-active-class="text-blue-600 font-semibold"
      >
        <component :is="LayoutDashboard" class="h-5 w-5 mb-0.5" aria-hidden="true" />
        <span class="text-[11px]">ภาพรวม</span>
      </router-link>

      <router-link
        to="/transfer"
        class="flex flex-1 flex-col items-center justify-center py-1.5 text-gray-500 transition-colors"
        active-class="text-blue-600 font-semibold"
      >
        <component :is="CreditCard" class="h-5 w-5 mb-0.5" aria-hidden="true" />
        <span class="text-[11px]">โอนเงิน</span>
      </router-link>

      <router-link
        to="/expenses"
        class="flex flex-1 flex-col items-center justify-center py-1.5 text-gray-500 transition-colors"
        active-class="text-blue-600 font-semibold"
      >
        <component :is="Receipt" class="h-5 w-5 mb-0.5" aria-hidden="true" />
        <span class="text-[11px]">รายจ่าย</span>
      </router-link>

      <router-link
        to="/all-sales"
        class="flex flex-1 flex-col items-center justify-center py-1.5 text-gray-500 transition-colors"
        active-class="text-blue-600 font-semibold"
      >
        <component :is="History" class="h-5 w-5 mb-0.5" aria-hidden="true" />
        <span class="text-[11px]">ประวัติ</span>
      </router-link>

      <button
        type="button"
        @click="showMoreMenu = !showMoreMenu"
        aria-label="เปิดเมนูเพิ่มเติม"
        :aria-expanded="showMoreMenu"
        class="flex flex-1 flex-col items-center justify-center py-1.5 transition-colors cursor-pointer"
        :class="isMoreMenuActive || showMoreMenu ? 'text-blue-600 font-semibold' : 'text-gray-500'"
      >
        <component :is="LayoutGrid" class="h-5 w-5 mb-0.5" aria-hidden="true" />
        <span class="text-[11px]">เมนูอื่น</span>
      </button>
    </nav>

    <!-- Mobile More Menu Bottom Sheet -->
    <Teleport to="body">
      <div
        v-if="showMoreMenu"
        role="dialog"
        aria-modal="true"
        aria-label="เมนูเพิ่มเติม"
        class="fixed inset-0 z-50 md:hidden flex flex-col justify-end"
      >
        <div
          class="absolute inset-0 bg-black/40 backdrop-blur-xs"
          @click="showMoreMenu = false"
          aria-hidden="true"
        ></div>
        <div class="relative rounded-t-3xl bg-white p-5 pb-safe shadow-2xl animate-fade-in-up space-y-4">
          <div class="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 class="text-base font-bold text-gray-900">เมนูเพิ่มเติม</h3>
            <button
              type="button"
              @click="showMoreMenu = false"
              aria-label="ปิดเมนูเพิ่มเติม"
              class="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
            >
              <component :is="X" class="h-5 w-5" />
            </button>
          </div>
          <div class="grid grid-cols-2 gap-3 pb-2">
            <router-link
              to="/import-cod"
              @click="showMoreMenu = false"
              class="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3.5 text-sm font-semibold text-gray-800 hover:bg-blue-50 hover:border-blue-200 transition-colors"
              active-class="bg-blue-50 border-blue-300 text-blue-700"
            >
              <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 shrink-0">
                <component :is="FileSpreadsheet" class="h-5 w-5" />
              </div>
              <span>นำเข้า COD</span>
            </router-link>

            <router-link
              to="/compare"
              @click="showMoreMenu = false"
              class="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3.5 text-sm font-semibold text-gray-800 hover:bg-blue-50 hover:border-blue-200 transition-colors"
              active-class="bg-blue-50 border-blue-300 text-blue-700"
            >
              <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700 shrink-0">
                <component :is="TrendingUp" class="h-5 w-5" />
              </div>
              <span>เปรียบเทียบ</span>
            </router-link>

            <router-link
              to="/tax"
              @click="showMoreMenu = false"
              class="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3.5 text-sm font-semibold text-gray-800 hover:bg-blue-50 hover:border-blue-200 transition-colors"
              active-class="bg-blue-50 border-blue-300 text-blue-700"
            >
              <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 shrink-0">
                <component :is="Calculator" class="h-5 w-5" />
              </div>
              <span>วางแผนภาษี</span>
            </router-link>

            <router-link
              to="/customers"
              @click="showMoreMenu = false"
              class="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3.5 text-sm font-semibold text-gray-800 hover:bg-blue-50 hover:border-blue-200 transition-colors"
              active-class="bg-blue-50 border-blue-300 text-blue-700"
            >
              <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-100 text-purple-700 shrink-0">
                <component :is="User" class="h-5 w-5" />
              </div>
              <span>ข้อมูลลูกค้า</span>
            </router-link>

            <router-link
              to="/lucky-draw"
              @click="showMoreMenu = false"
              class="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3.5 text-sm font-semibold text-gray-800 hover:bg-blue-50 hover:border-blue-200 transition-colors"
              active-class="bg-blue-50 border-blue-300 text-blue-700"
            >
              <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-700 shrink-0">
                <component :is="Gift" class="h-5 w-5" />
              </div>
              <span>จับฉลากลูกค้า</span>
            </router-link>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* Support for iPhone safe area (Home Indicator) */
.pb-safe {
  padding-bottom: env(safe-area-inset-bottom, 0px);
}
</style>

<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { useSalesStore } from "../stores/salesStore.js";
import { useCustomerStore } from "../stores/customerStore.js";
import { useExpenseStore } from "../stores/expenseStore.js";
import {
  v4AutoSyncState,
  initV4AutoSync,
  triggerV4AutoSyncNow,
} from "../services/v4AutoSyncService.js";
import { formatThaiDate, formatThaiDateTime } from "../utils/dateUtils.js";
import Swal from "sweetalert2";
import {
  LayoutDashboard,
  LayoutGrid,
  CreditCard,
  FileSpreadsheet,
  LogOut,
  History,
  User,
  Receipt,
  TrendingUp,
  Calculator,
  Gift,
  X,
} from "lucide-vue-next";

const router = useRouter();
const route = useRoute();
const salesStore = useSalesStore();
const customerStore = useCustomerStore();
const expenseStore = useExpenseStore();

const showMoreMenu = ref(false);
const moreMenuPaths = ["/import-cod", "/compare", "/tax", "/customers", "/customer", "/lucky-draw", "/customer-sync"];
const isMoreMenuActive = computed(() =>
  moreMenuPaths.some((p) => route.path.startsWith(p))
);

watch(
  () => route.path,
  () => {
    showMoreMenu.value = false;
  }
);

const todayThaiDate = computed(() => formatThaiDate(new Date()));

onMounted(() => {
  initV4AutoSync();
});

const v4SyncTooltip = computed(() => {
  if (v4AutoSyncState.syncing) return "กำลังซิงค์ยอดซื้อจริงขึ้น manowzab-v4 อัตโนมัติ...";
  if (v4AutoSyncState.lastError) return `ซิงค์ล่าสุดไม่สำเร็จ: ${v4AutoSyncState.lastError} (คลิกเพื่อลองใหม่)`;
  const lastText = v4AutoSyncState.lastSyncAt
    ? formatThaiDateTime(new Date(v4AutoSyncState.lastSyncAt))
    : "ยังไม่เคยซิงค์";
  const countText =
    v4AutoSyncState.lastUpdatedCount > 0
      ? ` • อัปเดต ${v4AutoSyncState.lastUpdatedCount} คน`
      : " • ข้อมูลตรงกันแล้ว";
  return `Auto-Sync ยอดซื้อจริงขึ้น manowzab-v4 (${v4AutoSyncState.enabled ? "เปิดอยู่" : "ปิดอยู่"}) • ล่าสุด: ${lastText}${countText} — คลิกเพื่อซิงค์ทันที`;
});

const handleQuickV4Sync = async () => {
  await triggerV4AutoSyncNow("header_click");
};

// Access global version and build time constants
const appVersion = computed(() => {
  return typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0";
});

const buildTimeFormatted = computed(() => {
  if (typeof __BUILD_TIME__ !== "undefined" && __BUILD_TIME__) {
    const d = new Date(__BUILD_TIME__);
    return !isNaN(d.getTime()) ? formatThaiDateTime(d) : "";
  }
  return "";
});

const handleLogout = async () => {
  const result = await Swal.fire({
    icon: "question",
    title: "ออกจากระบบ?",
    text: "ต้องการออกจากระบบร้านมะนาวแซ่บใช่หรือไม่",
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    cancelButtonColor: "#6b7280",
    confirmButtonText: "ออกจากระบบ",
    cancelButtonText: "ยกเลิก",
  });
  if (!result.isConfirmed) return;

  try {
    // Clean up store data and unsubscribe listeners
    customerStore.unsubscribeCustomers();
    salesStore.clearSales();
    expenseStore.clearExpenses();

    await signOut(auth);
    router.replace("/login");
  } catch (error) {
    console.error("Logout error:", error);
    Swal.fire({
      icon: "error",
      title: "ออกจากระบบไม่สำเร็จ",
      text: error.message,
    });
  }
};
</script>
