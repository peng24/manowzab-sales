<template>
  <div class="container mx-auto max-w-6xl py-1 md:py-2">
    <p v-if="expenseStore.loadError" role="alert" class="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">โหลดรายจ่ายไม่สำเร็จ: {{ expenseStore.loadError }}</p>
    <!-- Header -->
    <div class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div class="flex items-center gap-3">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/20 shrink-0"
        >
          <component :is="Receipt" class="h-5 w-5" />
        </div>
        <div>
          <h1 class="text-xl md:text-2xl font-black text-gray-900 leading-tight">
            บันทึกรายจ่าย (Expenses)
          </h1>
          <p class="text-xs md:text-sm text-gray-500 mt-0.5">
            บันทึกและติดตามรายจ่ายแยกตามหมวดหมู่ พร้อมระบุหลักฐานหักภาษี
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <!-- Overhead Setting Button -->
        <button
          type="button"
          @click="openOverheadModal"
          class="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs md:text-sm font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 transition-colors cursor-pointer"
        >
          <component :is="Sparkles" class="mr-1.5 h-4 w-4 text-rose-600" />
          ต้นทุนแฝงซัก-รีด
          <span
            class="ml-2 rounded-full px-2 py-0.5 text-xs font-bold"
            :class="expenseStore.autoOverheadEnabled ? 'bg-rose-600 text-white' : 'bg-gray-200 text-gray-600'"
          >
            {{ expenseStore.autoOverheadEnabled ? `฿${expenseStore.autoOverheadRate.toFixed(2)}/ตัว` : 'ปิดใช้งาน' }}
          </span>
        </button>

        <button
          type="button"
          @click="showCategoryModal = true"
          class="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs md:text-sm font-semibold text-gray-700 shadow-2xs hover:bg-gray-50 transition-colors cursor-pointer"
        >
          <component :is="FolderPlus" class="mr-1.5 h-4 w-4 text-purple-600" />
          จัดการหมวดหมู่
        </button>
      </div>
    </div>

    <!-- Section 1: Form Add/Edit Expense -->
    <div
      ref="expenseFormRef"
      class="mb-6 rounded-2xl bg-white p-5 md:p-6 shadow-sm border transition-all"
      :class="isEditing ? 'border-amber-300 ring-2 ring-amber-100' : 'border-gray-100'"
    >
      <div class="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
        <h2 class="text-base md:text-lg font-bold text-gray-800 flex items-center gap-2">
          <component :is="isEditing ? Edit3 : PlusCircle" class="h-5 w-5" :class="isEditing ? 'text-amber-500' : 'text-rose-500'" />
          <span>{{ isEditing ? "แก้ไขรายการรายจ่าย" : "บันทึกรายจ่ายใหม่" }}</span>
        </h2>
        <button
          v-if="isEditing"
          type="button"
          @click="resetForm"
          class="rounded-lg bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
        >
          ยกเลิกการแก้ไข
        </button>
      </div>

      <form @submit.prevent="handleSaveExpense" class="grid gap-4 md:gap-5 grid-cols-1 md:grid-cols-3">
        <!-- Quick Category Pills -->
        <div class="md:col-span-3 space-y-1.5">
          <label class="block text-sm font-semibold text-gray-700">
            หมวดหมู่รายจ่าย <span class="text-rose-500">*</span>
          </label>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="cat in expenseStore.categories"
              :key="'pill-' + cat.id"
              type="button"
              @click="formData.category = cat.name"
              class="rounded-xl px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5"
              :class="
                formData.category === cat.name
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-rose-50 hover:border-rose-200'
              "
            >
              <span
                class="h-2 w-2 rounded-full"
                :class="formData.category === cat.name ? 'bg-white' : getCategoryColor(cat.name).dot"
              ></span>
              <span>{{ cat.name }}</span>
            </button>
          </div>
        </div>

        <!-- Amount -->
        <div class="space-y-1.5">
          <label class="block text-sm font-semibold text-gray-700">
            จำนวนเงิน (บาท) <span class="text-rose-500">*</span>
          </label>
          <div class="relative">
            <input
              ref="expenseAmountRef"
              type="number"
              inputmode="decimal"
              step="0.01"
              min="0.01"
              v-model.number="formData.amount"
              placeholder="0.00"
              required
              class="w-full rounded-xl border border-gray-300 pl-3.5 pr-9 py-2.5 text-base font-bold text-gray-900 shadow-2xs focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
            <span class="pointer-events-none absolute right-3.5 top-2.5 text-sm font-bold text-gray-400">฿</span>
          </div>
        </div>

        <!-- Title / Description -->
        <div class="space-y-1.5 md:col-span-2">
          <label class="block text-sm font-semibold text-gray-700">
            รายละเอียด / ชื่อรายการ <span class="text-rose-500">*</span>
          </label>
          <input
            type="text"
            v-model="formData.title"
            placeholder="เช่น ค่าโฆษณา Facebook, ซื้อกล่องพัสดุ 100 ใบ"
            required
            class="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm font-medium text-gray-900 shadow-2xs focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>

        <!-- Date -->
        <div class="space-y-1.5">
          <label class="block text-sm font-semibold text-gray-700">วันที่</label>
          <ThaiDatePicker v-model="formData.date" />
        </div>

        <!-- Payment Method -->
        <div class="space-y-1.5">
          <label class="block text-sm font-semibold text-gray-700">ช่องทางการชำระ</label>
          <select
            v-model="formData.paymentMethod"
            class="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm font-medium text-gray-900 shadow-2xs focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          >
            <option value="Transfer">โอนเงิน (Transfer)</option>
            <option value="Cash">เงินสด (Cash)</option>
            <option value="CreditCard">บัตรเครดิต (Credit Card)</option>
            <option value="Other">อื่นๆ</option>
          </select>
        </div>

        <!-- Note -->
        <div class="space-y-1.5">
          <label class="block text-sm font-semibold text-gray-700">หมายเหตุ (ถ้ามี)</label>
          <input
            type="text"
            v-model="formData.note"
            placeholder="หมายเหตุเพิ่มเติม..."
            class="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm shadow-2xs focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>

        <!-- Submit Button -->
        <div class="col-span-full rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
          <label class="flex items-start gap-2"><input type="checkbox" v-model="formData.taxDeductible" class="mt-0.5 rounded" /><span>ยืนยันว่าเป็นรายจ่ายที่หักภาษีตามจริงได้ มีหลักฐาน ไม่ซ้ำรายการอื่น และปรับต้นทุนสินค้า/สินทรัพย์ตามเกณฑ์แล้ว</span></label>
          <label v-if="formData.taxDeductible" class="mt-2 block">เลขที่เอกสารหรือที่เก็บหลักฐาน<input type="text" v-model="formData.taxEvidence" required class="mt-1 w-full rounded-lg border-gray-300" placeholder="เช่น ใบเสร็จเลขที่ / ชื่อไฟล์เอกสาร" /></label>
        </div>
        <div class="md:col-span-3 flex justify-end gap-3 mt-2">
          <button
            v-if="isEditing"
            type="button"
            @click="resetForm"
            class="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            :disabled="submitting"
            class="inline-flex items-center justify-center rounded-lg bg-rose-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 disabled:opacity-50 transition-all shadow-sm"
          >
            <component
              :is="submitting ? Loader2 : (isEditing ? CheckCircle : Save)"
              class="mr-2 h-4 w-4"
              :class="{ 'animate-spin': submitting }"
            />
            {{ isEditing ? "บันทึกการแก้ไข" : "บันทึกรายจ่าย" }}
          </button>
        </div>
      </form>
    </div>

    <!-- Section 2: Summary Stats -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      <div class="rounded-xl bg-gradient-to-br from-rose-500 to-red-600 p-5 text-white shadow-md">
        <p class="text-xs uppercase font-medium tracking-wider text-rose-100">รายจ่ายรวม (ช่วงเวลาที่เลือก)</p>
        <h3 class="text-3xl font-bold mt-1">฿{{ formatCurrency(expenseStore.totalExpenses) }}</h3>
        <div class="flex items-center justify-between mt-2 text-xs text-rose-100">
          <span>จำนวน {{ expenseStore.totalCount }} รายการ</span>
          <span
            v-if="expenseStore.autoOverheadEnabled && expenseStore.totalOverheadCost > 0"
            class="font-semibold bg-black/20 px-2 py-0.5 rounded-md"
          >
            รวมต้นทุนแฝง ฿{{ formatCurrency(expenseStore.totalOverheadCost) }}
          </span>
        </div>
      </div>

      <div class="rounded-xl bg-white p-5 border border-gray-100 shadow-sm flex flex-col justify-between">
        <p class="text-xs uppercase font-medium text-gray-400">หมวดหมู่ที่มีรายจ่ายสูงสุด</p>
        <div>
          <h4 class="text-xl font-bold text-gray-800 mt-1">
            {{ topCategory ? topCategory.category : '-' }}
          </h4>
          <p class="text-sm font-semibold text-rose-600 mt-1">
            {{ topCategory ? `฿${formatCurrency(topCategory.total)} (${topCategory.percentage.toFixed(1)}%)` : 'ไม่มีข้อมูล' }}
          </p>
        </div>
      </div>

      <div class="rounded-xl bg-white p-5 border border-gray-100 shadow-sm flex flex-col justify-between">
        <p class="text-xs uppercase font-medium text-gray-400">หมวดหมู่ทั้งหมดที่มีการบันทึก</p>
        <div>
          <h4 class="text-xl font-bold text-gray-800 mt-1">
            {{ expenseStore.expensesByCategory.length }} หมวดหมู่
          </h4>
          <p class="text-xs text-gray-500 mt-1">
            แบ่งสัดส่วนเรียบร้อย
          </p>
        </div>
      </div>
    </div>

    <!-- Section 3: Filters & Breakdown -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
      <!-- Breakdown by Category (Left 1 col) -->
      <div class="rounded-2xl bg-white p-5 md:p-6 border border-gray-100 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-gray-800 flex items-center gap-2">
            <component :is="PieChart" class="h-5 w-5 text-rose-500" />
            สัดส่วนรายจ่ายตามหมวดหมู่
          </h3>
          <button
            v-if="selectedCategoryFilter !== 'all'"
            type="button"
            @click="setCategoryFilter('all')"
            class="text-xs font-bold text-rose-600 hover:text-rose-800 hover:underline cursor-pointer"
          >
            แสดงทั้งหมด
          </button>
        </div>

        <div v-if="expenseStore.expensesByCategory.length === 0" class="text-center py-6 text-gray-400 text-sm">
          ไม่มีข้อมูลรายจ่ายในโหมดที่เลือก
        </div>

        <div v-else class="space-y-3">
          <div
            v-for="item in expenseStore.expensesByCategory"
            :key="item.category"
            class="space-y-1 cursor-pointer p-2 rounded-lg hover:bg-gray-50 transition-colors"
            @click="setCategoryFilter(item.category)"
          >
            <div class="flex justify-between text-sm">
              <span class="font-medium text-gray-700 flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-full" :class="getCategoryColor(item.category).dot"></span>
                {{ item.category }}
              </span>
              <span class="font-semibold text-gray-900">
                ฿{{ formatCurrency(item.total) }}
                <span class="text-xs font-normal text-gray-400 ml-1">({{ item.percentage.toFixed(1) }}%)</span>
              </span>
            </div>
            <div class="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-500"
                :class="getCategoryColor(item.category).bar"
                :style="{ width: `${item.percentage}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Expense List & Filters (Right 2 cols) -->
      <div class="lg:col-span-2 rounded-xl bg-white p-6 border border-gray-100 shadow-sm space-y-6">
        <!-- Filter Bar -->
        <div class="space-y-3 pb-4 border-b border-gray-100">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <!-- Time Filter Mode Buttons -->
            <div class="flex flex-wrap items-center gap-1.5 bg-gray-100 p-1 rounded-lg">
              <button
                v-for="m in filterModes"
                :key="m.value"
                @click="setFilterMode(m.value)"
                class="px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer"
                :class="expenseStore.filters.mode === m.value ? 'bg-white text-rose-600 shadow-sm font-semibold' : 'text-gray-600 hover:text-gray-900'"
              >
                {{ m.label }}
              </button>
            </div>

            <!-- Category Filter Dropdown -->
            <div class="flex items-center gap-2">
              <label class="text-xs text-gray-500 font-medium whitespace-nowrap">หมวดหมู่:</label>
              <select
                v-model="selectedCategoryFilter"
                @change="onCategoryFilterChange"
                class="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium focus:border-rose-500 focus:outline-none bg-white cursor-pointer"
              >
                <option value="all">ทั้งหมด</option>
                <option
                  v-for="cat in expenseStore.categories"
                  :key="cat.id"
                  :value="cat.name"
                >
                  {{ cat.name }}
                </option>
              </select>
            </div>
          </div>

          <!-- Extended Filter Inputs: Month/Year Selector -->
          <div
            v-if="expenseStore.filters.mode === 'selectMonth'"
            class="flex flex-col sm:flex-row items-center gap-3 bg-rose-50/50 p-3 rounded-lg border border-rose-100"
          >
            <span class="text-xs font-semibold text-rose-700 flex items-center gap-1.5">
              <component :is="Calendar" class="h-4 w-4 text-rose-500" />
              เลือกเดือนและปีที่ต้องการดู:
            </span>
            <div class="flex items-center gap-2 w-full sm:w-auto">
              <select
                v-model="selectedMonth"
                @change="onSelectMonthChange"
                class="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 focus:border-rose-500 focus:outline-none cursor-pointer flex-1"
              >
                <option v-for="(name, index) in monthNames" :key="index" :value="index">
                  {{ name }}
                </option>
              </select>
              <select
                v-model="selectedYear"
                @change="onSelectMonthChange"
                class="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 focus:border-rose-500 focus:outline-none cursor-pointer flex-1"
              >
                <option v-for="yr in yearRange" :key="yr" :value="yr">
                  พ.ศ. {{ yr + 543 }}
                </option>
              </select>
            </div>
          </div>

          <!-- Extended Filter Inputs: Custom Date Range Pickers -->
          <div
            v-if="expenseStore.filters.mode === 'custom'"
            class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-rose-50/50 p-3 rounded-lg border border-rose-100"
          >
            <span class="text-xs font-semibold text-rose-700 flex items-center gap-1.5 shrink-0">
              <component :is="CalendarRange" class="h-4 w-4 text-rose-500" />
              กำหนดช่วงวันที่แสดง:
            </span>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              <div>
                <label class="block text-[11px] font-medium text-gray-500 mb-1">วันที่เริ่มต้น</label>
                <ThaiDatePicker v-model="customStartDate" @change="onCustomDateChange" />
              </div>
              <div>
                <label class="block text-[11px] font-medium text-gray-500 mb-1">วันที่สิ้นสุด</label>
                <ThaiDatePicker v-model="customEndDate" @change="onCustomDateChange" />
              </div>
            </div>
          </div>
        </div>

        <!-- Detailed Range Indicator & View Mode Switcher -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100">
          <div class="flex items-center gap-2 text-xs font-semibold text-gray-700">
            <component :is="Calendar" class="h-4 w-4 text-rose-500 shrink-0" />
            <span>แสดงข้อมูล:</span>
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
              {{ formattedDateRangeLabel }}
            </span>
          </div>

          <!-- View Mode Tabs -->
          <div class="flex items-center gap-1 bg-white p-1 rounded-lg border border-gray-200 self-start sm:self-auto">
            <button
              @click="viewMode = 'list'"
              class="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer"
              :class="viewMode === 'list' ? 'bg-rose-600 text-white shadow-xs font-semibold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'"
            >
              <component :is="List" class="h-3.5 w-3.5" />
              รายการทั้งหมด
            </button>
            <button
              @click="viewMode = 'daily'"
              class="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer"
              :class="viewMode === 'daily' ? 'bg-rose-600 text-white shadow-xs font-semibold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'"
            >
              <component :is="CalendarDays" class="h-3.5 w-3.5" />
              สรุปจำแนกตามวัน
            </button>
          </div>
        </div>

        <!-- Auto Overhead Alert Banner -->
        <div
          v-if="expenseStore.autoOverheadEnabled && expenseStore.totalOverheadCost > 0"
          class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-rose-50 via-pink-50 to-orange-50 border border-rose-200 p-3.5 rounded-xl text-xs text-rose-900 shadow-2xs"
        >
          <div class="flex items-center gap-2.5">
            <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-white font-bold shrink-0 shadow-xs text-xs">
              ⚡
            </span>
            <div>
              <span class="font-bold text-gray-900">รวมต้นทุนแฝงซัก-รีดอัตโนมัติแล้ว:</span>
              <span class="ml-1 text-gray-700">
                ยอดขาย <strong class="text-rose-700">{{ expenseStore.totalOverheadCount }} ตัว</strong> × ฿{{ expenseStore.autoOverheadRate.toFixed(2) }} = <strong class="text-rose-700">฿{{ formatCurrency(expenseStore.totalOverheadCost) }}</strong>
              </span>
            </div>
          </div>
          <button
            @click="openOverheadModal"
            class="inline-flex items-center gap-1 font-semibold text-rose-700 hover:text-rose-900 bg-white border border-rose-200 px-3 py-1.5 rounded-lg shadow-2xs hover:bg-rose-50/70 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <component :is="Settings" class="h-3.5 w-3.5 text-rose-600" />
            ปรับอัตราต่อตัว
          </button>
        </div>

        <!-- Search input -->
        <div class="relative">
          <input
            type="text"
            v-model="searchQuery"
            placeholder="ค้นหาชื่อรายการ หรือ หมายเหตุ..."
            class="w-full rounded-lg border border-gray-300 pl-9 pr-4 py-2 text-sm focus:border-rose-500 focus:outline-none"
          />
          <component :is="Search" class="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
        </div>

        <!-- Loading State -->
        <div v-if="expenseStore.loading" class="flex justify-center items-center py-12 text-rose-500">
          <component :is="Loader2" class="h-8 w-8 animate-spin mr-2" />
          <span class="text-sm font-medium">กำลังโหลดข้อมูลรายจ่าย...</span>
        </div>

        <!-- Empty State -->
        <div v-else-if="filteredExpenses.length === 0" class="text-center py-12 text-gray-400">
          <component :is="FileQuestion" class="h-12 w-12 mx-auto text-gray-300 mb-2" />
          <p class="text-sm font-medium">ไม่พบรายการรายจ่ายตามเงื่อนไขที่เลือก</p>
        </div>

        <!-- View 1: List View (Mobile Cards + Desktop Table) -->
        <div v-else-if="viewMode === 'list'">
          <!-- Mobile Card List (< md) -->
          <div class="divide-y divide-gray-100 md:hidden -mx-2">
            <div
              v-for="item in filteredExpenses"
              :key="'mob-' + item.id"
              class="p-3.5 space-y-2 rounded-xl transition-colors"
              :class="{ 'bg-rose-50/40': item.isAuto }"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span
                      class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold border"
                      :class="[
                        getCategoryColor(item.category).bg,
                        getCategoryColor(item.category).text,
                        getCategoryColor(item.category).border
                      ]"
                    >
                      {{ item.category }}
                    </span>
                    <span
                      v-if="item.isAuto"
                      class="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600 border border-rose-200/60"
                    >
                      ⚡ อัตโนมัติ
                    </span>
                    <span
                      v-if="!item.isAuto && item.taxDeductible && item.taxEvidence"
                      class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200"
                      :title="'หลักฐานภาษี: ' + item.taxEvidence"
                    >
                      ✓ หักภาษีได้
                    </span>
                  </div>
                  <p class="text-sm font-bold text-gray-900 mt-1">{{ item.title }}</p>
                  <p v-if="item.note && !item.isAuto" class="text-xs text-gray-400 mt-0.5">{{ item.note }}</p>
                </div>
                <div class="text-right shrink-0">
                  <p class="text-base font-black text-gray-900">฿{{ formatCurrency(item.amount) }}</p>
                  <p class="text-[11px] text-gray-400 mt-0.5">{{ formatThaiShortDate(item.dateTime) }}</p>
                </div>
              </div>
              <div class="flex items-center justify-end gap-2 pt-1">
                <button
                  v-if="item.isAuto"
                  type="button"
                  @click="openOverheadModal"
                  class="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 border border-rose-200 cursor-pointer"
                >
                  <component :is="Settings" class="h-3.5 w-3.5" />
                  ตั้งค่า
                </button>
                <template v-else>
                  <button
                    type="button"
                    @click="startEdit(item)"
                    class="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 border border-blue-200 cursor-pointer"
                  >
                    <component :is="Edit3" class="h-3.5 w-3.5" />
                    แก้ไข
                  </button>
                  <button
                    type="button"
                    @click="confirmDelete(item)"
                    class="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 border border-red-200 cursor-pointer"
                  >
                    <component :is="Trash2" class="h-3.5 w-3.5" />
                    ลบ
                  </button>
                </template>
              </div>
            </div>
          </div>

          <!-- Desktop Table (>= md) -->
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-left text-sm text-gray-600">
              <thead class="bg-gray-50 text-xs font-semibold uppercase text-gray-500 border-b">
                <tr>
                  <th class="px-4 py-3">วันที่</th>
                  <th class="px-4 py-3">หมวดหมู่</th>
                  <th class="px-4 py-3">รายการ / หมายเหตุ</th>
                  <th class="px-4 py-3 text-right">จำนวนเงิน</th>
                  <th class="px-4 py-3 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr
                  v-for="item in filteredExpenses"
                  :key="item.id"
                  class="hover:bg-gray-50/80 transition-colors"
                  :class="{ 'bg-rose-50/30': item.isAuto }"
                >
                  <td class="px-4 py-3 whitespace-nowrap text-xs text-gray-500">
                    {{ formatThaiShortDate(item.dateTime) }}
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    <span
                      class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium border"
                      :class="[
                        getCategoryColor(item.category).bg,
                        getCategoryColor(item.category).text,
                        getCategoryColor(item.category).border
                      ]"
                    >
                      {{ item.category }}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="font-medium text-gray-900 flex items-center gap-2 flex-wrap">
                      <span>{{ item.title }}</span>
                      <span
                        v-if="item.isAuto"
                        class="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600 border border-rose-200/60 shrink-0"
                      >
                        ⚡ อัตโนมัติ
                      </span>
                      <span
                        v-if="!item.isAuto && item.taxDeductible && item.taxEvidence"
                        class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200 shrink-0"
                        :title="'หลักฐานภาษี: ' + item.taxEvidence"
                      >
                        ✓ หักภาษีได้
                      </span>
                    </div>
                    <div v-if="item.note && !item.isAuto" class="text-xs text-gray-400 mt-0.5">{{ item.note }}</div>
                  </td>
                  <td class="px-4 py-3 text-right font-bold text-gray-900 whitespace-nowrap">
                    ฿{{ formatCurrency(item.amount) }}
                  </td>
                  <td class="px-4 py-3 text-center whitespace-nowrap">
                    <!-- Virtual Auto Item Action -->
                    <div v-if="item.isAuto" class="flex items-center justify-center">
                      <button
                        type="button"
                        @click="openOverheadModal"
                        class="text-gray-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                        title="ตั้งค่าต้นทุนแฝง"
                      >
                        <component :is="Settings" class="h-4 w-4" />
                      </button>
                    </div>
                    <!-- Normal Items Actions -->
                    <div v-else class="flex items-center justify-center space-x-2">
                      <button
                        type="button"
                        @click="startEdit(item)"
                        class="text-blue-600 hover:text-blue-800 p-1 rounded hover:bg-blue-50 cursor-pointer"
                        title="แก้ไข"
                      >
                        <component :is="Edit3" class="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        @click="confirmDelete(item)"
                        class="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 cursor-pointer"
                        title="ลบ"
                      >
                        <component :is="Trash2" class="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- View 2: Daily Breakdown View -->
        <div v-else-if="viewMode === 'daily'" class="space-y-4">
          <div
            v-for="group in sortedDailySummary"
            :key="group.dateKey"
            class="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-2xs transition-all hover:border-rose-200"
          >
            <!-- Daily Group Header -->
            <div class="flex items-center justify-between bg-gray-50 px-4 py-3 border-b border-gray-100">
              <div class="flex items-center gap-2">
                <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                  <component :is="Calendar" class="h-4 w-4" />
                </span>
                <div>
                  <h4 class="text-sm font-bold text-gray-800">
                    {{ formatThaiDateDisplay(group.date) }}
                  </h4>
                  <p class="text-[11px] text-gray-500">
                    รวม {{ group.count }} รายการ
                  </p>
                </div>
              </div>
              <div class="text-right">
                <span class="text-xs text-gray-400 font-medium block">ยอดรวมประจำวัน</span>
                <span class="text-base font-black text-rose-600">
                  ฿{{ formatCurrency(group.totalAmount) }}
                </span>
              </div>
            </div>

            <!-- Daily Items List -->
            <div class="divide-y divide-gray-100">
              <div
                v-for="item in group.expenses"
                :key="item.id"
                class="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-rose-50/30 transition-colors"
                :class="{ 'bg-rose-50/20': item.isAuto }"
              >
                <div class="flex items-start gap-3">
                  <span
                    class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium border shrink-0 mt-0.5"
                    :class="[
                      getCategoryColor(item.category).bg,
                      getCategoryColor(item.category).text,
                      getCategoryColor(item.category).border
                    ]"
                  >
                    {{ item.category }}
                  </span>
                  <div>
                    <div class="text-sm font-semibold text-gray-900 flex items-center gap-2">
                      <span>{{ item.title }}</span>
                      <span
                        v-if="item.isAuto"
                        class="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600 border border-rose-200/60 shrink-0"
                      >
                        ⚡ อัตโนมัติ
                      </span>
                    </div>
                    <div v-if="item.note && !item.isAuto" class="text-xs text-gray-500 mt-0.5">{{ item.note }}</div>
                  </div>
                </div>

                <div class="flex items-center justify-between sm:justify-end gap-4">
                  <span class="text-sm font-bold text-gray-900">
                    ฿{{ formatCurrency(item.amount) }}
                  </span>
                  <div v-if="item.isAuto" class="flex items-center justify-center">
                    <button
                      @click="openOverheadModal"
                      class="text-gray-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                      title="ตั้งค่าต้นทุนแฝง"
                    >
                      <component :is="Settings" class="h-4 w-4" />
                    </button>
                  </div>
                  <div v-else class="flex items-center space-x-1">
                    <button
                      @click="startEdit(item)"
                      class="text-blue-600 hover:text-blue-800 p-1.5 rounded hover:bg-blue-50 transition-colors cursor-pointer"
                      title="แก้ไข"
                    >
                      <component :is="Edit3" class="h-4 w-4" />
                    </button>
                    <button
                      @click="confirmDelete(item)"
                      class="text-red-600 hover:text-red-800 p-1.5 rounded hover:bg-red-50 transition-colors cursor-pointer"
                      title="ลบ"
                    >
                      <component :is="Trash2" class="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Category Management Modal -->
    <Teleport to="body">
      <div
        v-if="showCategoryModal"
        role="dialog"
        aria-modal="true"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        @click.self="showCategoryModal = false"
      >
        <div class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 space-y-5 animate-fade-in-up">
        <div class="flex items-center justify-between border-b pb-3">
          <h3 class="text-lg font-bold text-gray-800 flex items-center gap-2">
            <component :is="FolderPlus" class="h-5 w-5 text-purple-600" />
            จัดการหมวดหมู่รายจ่าย
          </h3>
          <button @click="showCategoryModal = false" class="text-gray-400 hover:text-gray-600">
            <component :is="X" class="h-5 w-5" />
          </button>
        </div>

        <!-- Add Category Form -->
        <form @submit.prevent="handleAddCategory" class="flex gap-2">
          <input
            type="text"
            v-model="newCategoryName"
            placeholder="ชื่อหมวดหมู่ใหม่..."
            required
            class="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
          />
          <button
            type="submit"
            :disabled="addingCategory"
            class="inline-flex items-center rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
          >
            <component :is="addingCategory ? Loader2 : Plus" class="mr-1 h-4 w-4" :class="{ 'animate-spin': addingCategory }" />
            เพิ่ม
          </button>
        </form>

        <!-- Existing Categories List -->
        <div class="space-y-2 max-h-60 overflow-y-auto pt-2">
          <p class="text-xs font-semibold text-gray-400 uppercase tracking-wider">หมวดหมู่ทั้งหมด</p>
          <div
            v-for="(cat, index) in expenseStore.categories"
            :key="cat.id"
            class="flex items-center justify-between p-2.5 rounded-lg border border-gray-100 bg-gray-50 text-sm hover:bg-gray-100/80 transition-colors"
          >
            <span class="font-medium text-gray-700">{{ cat.name }}</span>
            <div class="flex items-center space-x-1">
              <!-- Reorder Up -->
              <button
                @click="moveCategory(index, 'up')"
                :disabled="index === 0"
                class="text-gray-400 hover:text-gray-700 p-1 rounded hover:bg-gray-200/60 disabled:opacity-20 disabled:hover:bg-transparent transition-colors"
                title="เลื่อนขึ้น"
              >
                <component :is="ChevronUp" class="h-4 w-4" />
              </button>

              <!-- Reorder Down -->
              <button
                @click="moveCategory(index, 'down')"
                :disabled="index === expenseStore.categories.length - 1"
                class="text-gray-400 hover:text-gray-700 p-1 rounded hover:bg-gray-200/60 disabled:opacity-20 disabled:hover:bg-transparent transition-colors"
                title="เลื่อนลง"
              >
                <component :is="ChevronDown" class="h-4 w-4" />
              </button>

              <!-- Edit -->
              <button
                @click="handleEditCategory(cat)"
                class="text-blue-600 hover:text-blue-800 p-1 rounded hover:bg-blue-50 transition-colors"
                title="แก้ไขชื่อหมวดหมู่"
              >
                <component :is="Edit3" class="h-4 w-4" />
              </button>

              <!-- Delete -->
              <button
                @click="handleDeleteCategory(cat)"
                class="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 transition-colors"
                title="ลบหมวดหมู่"
              >
                <component :is="Trash2" class="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div class="pt-2 text-right">
          <button
            type="button"
            @click="showCategoryModal = false"
            class="rounded-xl bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200 cursor-pointer"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
    </Teleport>

    <!-- Overhead Cost Settings Modal -->
    <Teleport to="body">
      <div
        v-if="showOverheadModal"
        role="dialog"
        aria-modal="true"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        @click.self="showOverheadModal = false"
      >
        <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 space-y-5 animate-fade-in-up">
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-gray-100 pb-3">
          <div class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/20">
              <component :is="Sparkles" class="h-5 w-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-gray-900">ตั้งค่าต้นทุนแฝง (ซัก-รีด)</h3>
              <p class="text-xs text-gray-500">ระบบคำนวณจากยอดขายให้อัตโนมัติ</p>
            </div>
          </div>
          <button @click="showOverheadModal = false" class="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 cursor-pointer">
            <component :is="X" class="h-5 w-5" />
          </button>
        </div>

        <!-- Toggle Enable/Disable -->
        <div class="flex items-center justify-between p-3.5 rounded-xl bg-gray-50 border border-gray-200">
          <div>
            <p class="text-sm font-bold text-gray-800">เปิดใช้งานการคำนวณต้นทุนแฝงอัตโนมัติ</p>
            <p class="text-xs text-gray-500">นำยอดขายมาคำนวณและลงในรายจ่าย/แดชบอร์ดทันที</p>
          </div>
          <label class="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" v-model="tempOverheadEnabled" class="sr-only peer" />
            <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
          </label>
        </div>

        <!-- Rate Input -->
        <div class="space-y-2">
          <label class="block text-sm font-semibold text-gray-700">
            อัตราต้นทุนแฝงต่อชิ้น/ตัว (บาท)
          </label>
          <div class="relative">
            <input
              type="number"
              step="0.05"
              min="0"
              v-model.number="tempOverheadRate"
              :disabled="!tempOverheadEnabled"
              class="w-full rounded-xl border border-gray-300 pl-4 pr-16 py-2.5 text-base font-bold text-gray-900 focus:border-rose-500 focus:ring-1 focus:ring-rose-500 disabled:bg-gray-100 disabled:text-gray-400"
            />
            <span class="absolute right-4 top-3 text-xs font-bold text-gray-400">บาท/ตัว</span>
          </div>

          <!-- Quick Presets -->
          <div class="flex flex-wrap items-center gap-2 pt-1">
            <span class="text-xs text-gray-400 font-medium">ค่าแนะนำ:</span>
            <button
              type="button"
              @click="tempOverheadRate = 1.70"
              :disabled="!tempOverheadEnabled"
              class="px-2.5 py-1 text-xs font-semibold rounded-lg border border-gray-200 bg-gray-50 hover:bg-rose-50 hover:border-rose-200 text-gray-700 hover:text-rose-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              1.70 บ. (เฉพาะซักรีด)
            </button>
            <button
              type="button"
              @click="tempOverheadRate = 2.00"
              :disabled="!tempOverheadEnabled"
              class="px-2.5 py-1 text-xs font-semibold rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors disabled:opacity-50 cursor-pointer"
            >
              ⭐ 2.00 บ. (แนะนำ)
            </button>
            <button
              type="button"
              @click="tempOverheadRate = 3.00"
              :disabled="!tempOverheadEnabled"
              class="px-2.5 py-1 text-xs font-semibold rounded-lg border border-gray-200 bg-gray-50 hover:bg-rose-50 hover:border-rose-200 text-gray-700 hover:text-rose-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              3.00 บ. (รวมถุง/ป้าย)
            </button>
          </div>
        </div>

        <!-- Details Card -->
        <div class="rounded-xl bg-blue-50/70 p-3.5 border border-blue-100/80 text-xs text-blue-900 space-y-1.5">
          <div class="font-bold flex items-center gap-1.5 text-blue-800">
            <span>💡</span> รายละเอียดต้นทุนแฝงที่คิด (ต่อ 1 ตัว):
          </div>
          <ul class="list-disc list-inside space-y-0.5 text-blue-800/80 pl-1 text-[11px]">
            <li>ค่าน้ำประปา (~0.12 บ.) + ค่าไฟเครื่องซักผ้า (~0.18 บ.)</li>
            <li>น้ำยาซักผ้า + น้ำยาปรับผ้านุ่ม + น้ำยาป้ายคราบ (~0.63 บ.)</li>
            <li>ค่าไฟเตารีดไอน้ำ (~0.70 บ.)</li>
          </ul>
          <p class="text-[11px] font-semibold text-blue-700 pt-1 border-t border-blue-200/60">
            สูตรคำนวณ: ยอดขาย {{ expenseStore.totalOverheadCount }} ตัว × ฿{{ (tempOverheadRate || 0).toFixed(2) }} = ฿{{ formatCurrency(expenseStore.totalOverheadCount * (tempOverheadRate || 0)) }}
          </p>
        </div>

        <!-- Actions -->
        <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
          <button
            @click="showOverheadModal = false"
            class="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            @click="saveOverheadSettings"
            class="rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-rose-500/20 hover:from-rose-700 hover:to-red-700 transition-all cursor-pointer"
          >
            บันทึกการตั้งค่า
          </button>
        </div>
      </div>
    </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import { format } from "date-fns";
import { useExpenseStore } from "../stores/expenseStore";
import { formatThaiDateTime, formatThaiDate, formatThaiShortDate, toDate } from "../utils/dateUtils";
import Swal from "sweetalert2";
import {
  Receipt,
  PlusCircle,
  Edit3,
  CheckCircle,
  Save,
  Loader2,
  FolderPlus,
  PieChart,
  Search,
  FileQuestion,
  Trash2,
  X,
  Plus,
  ChevronUp,
  ChevronDown,
  Calendar,
  List,
  CalendarDays,
  CalendarRange,
  Sparkles,
  Settings,
} from "lucide-vue-next";
import ThaiDatePicker from "../components/ThaiDatePicker.vue";

const expenseStore = useExpenseStore();
const expenseFormRef = ref(null);
const expenseAmountRef = ref(null);

const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 1800,
  timerProgressBar: false,
});

const todayStr = format(new Date(), "yyyy-MM-dd");

const formData = reactive({
  id: null,
  date: todayStr,
  title: "",
  category: "",
  amount: null,
  paymentMethod: "Transfer",
  note: "",
  taxDeductible: false,
  taxEvidence: "",
});

const isEditing = computed(() => !!formData.id);
const submitting = ref(false);
const searchQuery = ref("");
const selectedCategoryFilter = ref("all");

// View mode state: 'list' or 'daily'
const viewMode = ref("list");

// Month/Year Selector states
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

const selectedMonth = ref(new Date().getMonth());
const selectedYear = ref(new Date().getFullYear());

// Custom Date Range states
const customStartDate = ref(todayStr);
const customEndDate = ref(todayStr);

const yearRange = computed(() => {
  const cy = new Date().getFullYear();
  const list = [];
  for (let y = cy - 5; y <= cy + 1; y++) {
    list.push(y);
  }
  return list;
});

// Category Modal states
const showCategoryModal = ref(false);
const newCategoryName = ref("");
const addingCategory = ref(false);

// Overhead Modal states
const showOverheadModal = ref(false);
const tempOverheadRate = ref(expenseStore.autoOverheadRate);
const tempOverheadEnabled = ref(expenseStore.autoOverheadEnabled);

const openOverheadModal = () => {
  tempOverheadRate.value = expenseStore.autoOverheadRate;
  tempOverheadEnabled.value = expenseStore.autoOverheadEnabled;
  showOverheadModal.value = true;
};

const saveOverheadSettings = () => {
  const rate = Number(tempOverheadRate.value);
  if (isNaN(rate) || rate < 0) {
    Swal.fire({
      icon: "error",
      title: "ข้อมูลไม่ถูกต้อง",
      text: "กรุณาระบุอัตราต้นทุนแฝงเป็นตัวเลขที่มากกว่าหรือเท่ากับ 0",
    });
    return;
  }

  expenseStore.updateOverheadSettings({
    rate,
    enabled: tempOverheadEnabled.value,
  });

  showOverheadModal.value = false;
  Swal.fire({
    icon: "success",
    title: "บันทึกการตั้งค่าสำเร็จ",
    text: `ตั้งค่าต้นทุนแฝง ฿${rate.toFixed(2)}/ตัว (${tempOverheadEnabled.value ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}) เรียบร้อยแล้ว`,
    timer: 1500,
    showConfirmButton: false,
  });
};

const filterModes = [
  { value: "thisMonth", label: "เดือนนี้" },
  { value: "lastMonth", label: "เดือนก่อน" },
  { value: "selectMonth", label: "เลือกเดือน" },
  { value: "today", label: "วันนี้" },
  { value: "thisWeek", label: "สัปดาห์นี้" },
  { value: "thisYear", label: "ปีนี้" },
  { value: "custom", label: "กำหนดเอง" },
  { value: "all", label: "ทั้งหมด" },
];

const topCategory = computed(() => {
  return expenseStore.expensesByCategory.length > 0
    ? expenseStore.expensesByCategory[0]
    : null;
});

watch(
  () => formData.category,
  (newCat) => {
    if (!isEditing.value && newCat === "ค่าขนส่ง/บรรจุภัณฑ์") {
      formData.title = "ค่าส่งของ Flash Express";
    }
  }
);

const CATEGORY_COLORS = [
  {
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
  },
  {
    bg: "bg-blue-50",
    text: "text-blue-800",
    border: "border-blue-200",
    dot: "bg-blue-500",
    bar: "bg-blue-500",
  },
  {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  {
    bg: "bg-purple-50",
    text: "text-purple-800",
    border: "border-purple-200",
    dot: "bg-purple-500",
    bar: "bg-purple-500",
  },
  {
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
  },
  {
    bg: "bg-cyan-50",
    text: "text-cyan-800",
    border: "border-cyan-200",
    dot: "bg-cyan-500",
    bar: "bg-cyan-500",
  },
  {
    bg: "bg-indigo-50",
    text: "text-indigo-800",
    border: "border-indigo-200",
    dot: "bg-indigo-500",
    bar: "bg-indigo-500",
  },
  {
    bg: "bg-orange-50",
    text: "text-orange-800",
    border: "border-orange-200",
    dot: "bg-orange-500",
    bar: "bg-orange-500",
  },
  {
    bg: "bg-teal-50",
    text: "text-teal-800",
    border: "border-teal-200",
    dot: "bg-teal-500",
    bar: "bg-teal-500",
  },
  {
    bg: "bg-fuchsia-50",
    text: "text-fuchsia-800",
    border: "border-fuchsia-200",
    dot: "bg-fuchsia-500",
    bar: "bg-fuchsia-500",
  },
];

const getCategoryColor = (categoryName) => {
  if (!categoryName) return CATEGORY_COLORS[0];

  const idx = expenseStore.categories.findIndex((c) => c.name === categoryName);
  if (idx !== -1) {
    return CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
  }

  let hash = 0;
  for (let i = 0; i < categoryName.length; i++) {
    hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const colorIndex = Math.abs(hash) % CATEGORY_COLORS.length;
  return CATEGORY_COLORS[colorIndex];
};

const filteredExpenses = computed(() => {
  let list = [...expenseStore.expenses];

  // Prepend auto overhead item if enabled and matches category filter
  if (
    expenseStore.autoOverheadEnabled &&
    expenseStore.autoOverheadItem &&
    (selectedCategoryFilter.value === "all" ||
      selectedCategoryFilter.value === expenseStore.autoOverheadCategory)
  ) {
    list.unshift(expenseStore.autoOverheadItem);
  }

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase();
    list = list.filter(
      (item) =>
        (item.title && item.title.toLowerCase().includes(q)) ||
        (item.note && item.note.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q))
    );
  }

  return list;
});

const formatThaiDateDisplay = (dateStr) => {
  if (!dateStr) return "-";
  return formatThaiDate(new Date(dateStr));
};

const formatCurrency = (val) => {
  return (Number(val) || 0).toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const resetForm = () => {
  const keepDate = formData.date;
  const keepCategory = formData.category;
  formData.id = null;
  formData.date = keepDate || format(new Date(), "yyyy-MM-dd");
  formData.category = keepCategory || (expenseStore.categories.length > 0 ? expenseStore.categories[0].name : "");
  formData.title = formData.category === "ค่าขนส่ง/บรรจุภัณฑ์" ? "ค่าส่งของ Flash Express" : "";
  formData.amount = null;
  formData.paymentMethod = "Transfer";
  formData.note = "";
  formData.taxDeductible = false; formData.taxEvidence = "";
};

const startEdit = (item) => {
  formData.id = item.id;
  const d = toDate(item.dateTime);
  formData.date = d ? format(d, "yyyy-MM-dd") : todayStr;
  formData.title = item.title || "";
  formData.category = item.category || "";
  formData.amount = item.amount;
  formData.paymentMethod = item.paymentMethod || "Transfer";
  formData.note = item.note || "";
  formData.taxDeductible = item.taxDeductible === true;
  formData.taxEvidence = item.taxEvidence || "";

  nextTick(() => {
    expenseFormRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
    expenseAmountRef.value?.focus();
  });
};

const handleSaveExpense = async () => {
  if (submitting.value) return;
  submitting.value = true;
  try {
    const expenseData = {
      dateTime: toDate(formData.date) || new Date(),
      title: formData.title,
      category: formData.category,
      amount: formData.amount,
      paymentMethod: formData.paymentMethod,
      note: formData.note,
      taxDeductible: formData.taxDeductible,
      taxEvidence: formData.taxEvidence,
    };

    if (isEditing.value) {
      await expenseStore.editExpense(formData.id, expenseData);
      Toast.fire({
        icon: "success",
        title: "แก้ไขรายการรายจ่ายเรียบร้อยแล้ว",
      });
    } else {
      await expenseStore.createExpense(expenseData);
      Toast.fire({
        icon: "success",
        title: `บันทึกรายจ่าย ฿${formatCurrency(expenseData.amount)} สำเร็จ`,
      });
    }

    resetForm();
    nextTick(() => {
      expenseAmountRef.value?.focus();
    });
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "เกิดข้อผิดพลาด",
      text: error.message || "ไม่สามารถบันทึกข้อมูลได้",
    });
  } finally {
    submitting.value = false;
  }
};

const confirmDelete = async (item) => {
  const result = await Swal.fire({
    title: "ยืนยันการลบ?",
    text: `ต้องการลบรายการ "${item.title}" จำนวน ฿${formatCurrency(item.amount)} ใช่หรือไม่?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    cancelButtonColor: "#6b7280",
    confirmButtonText: "ลบรายการ",
    cancelButtonText: "ยกเลิก",
  });

  if (result.isConfirmed) {
    try {
      await expenseStore.removeExpense(item.id);
      Toast.fire({
        icon: "success",
        title: "ลบรายการรายจ่ายเรียบร้อยแล้ว",
      });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: error.message || "ไม่สามารถลบรายการได้",
      });
    }
  }
};

const formattedDateRangeLabel = computed(() => {
  const mode = expenseStore.filters.mode;
  const now = new Date();

  if (mode === "thisMonth") {
    return `เดือนนี้ (${monthNames[now.getMonth()]} ${now.getFullYear() + 543})`;
  }
  if (mode === "lastMonth") {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return `เดือนก่อน (${monthNames[prev.getMonth()]} ${prev.getFullYear() + 543})`;
  }
  if (mode === "selectMonth") {
    return `${monthNames[selectedMonth.value]} พ.ศ. ${selectedYear.value + 543}`;
  }
  if (mode === "today") {
    return `วันนี้ (${formatThaiShortDate(now)})`;
  }
  if (mode === "thisWeek") {
    return "สัปดาห์นี้";
  }
  if (mode === "thisYear") {
    return `ปีนี้ (พ.ศ. ${now.getFullYear() + 543})`;
  }
  if (mode === "custom") {
    const startText = customStartDate.value ? formatThaiShortDate(customStartDate.value) : "-";
    const endText = customEndDate.value ? formatThaiShortDate(customEndDate.value) : "-";
    return `${startText} ถึง ${endText}`;
  }
  return "รายการทั้งหมด";
});

const sortedDailySummary = computed(() => {
  const summaryObj = expenseStore.summaryByDate;
  if (!summaryObj) return [];

  const keys = Object.keys(summaryObj).sort((a, b) => b.localeCompare(a));

  return keys
    .map((key) => {
      let dayExpenses = summaryObj[key].expenses;

      if (searchQuery.value.trim()) {
        const q = searchQuery.value.trim().toLowerCase();
        dayExpenses = dayExpenses.filter(
          (item) =>
            (item.title && item.title.toLowerCase().includes(q)) ||
            (item.note && item.note.toLowerCase().includes(q)) ||
            (item.category && item.category.toLowerCase().includes(q))
        );
      }

      if (selectedCategoryFilter.value && selectedCategoryFilter.value !== "all") {
        dayExpenses = dayExpenses.filter((item) => item.category === selectedCategoryFilter.value);
      }

      const totalAmount = dayExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

      return {
        dateKey: key,
        date: summaryObj[key].date,
        expenses: dayExpenses,
        totalAmount,
        count: dayExpenses.length,
      };
    })
    .filter((group) => group.count > 0);
});

const validateCustomDateRange = () => {
  const sObj = toDate(customStartDate.value);
  const eObj = toDate(customEndDate.value);
  if (sObj && eObj && sObj > eObj) {
    Swal.fire({
      icon: "warning",
      title: "ช่วงวันที่ไม่ถูกต้อง",
      text: "วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด",
    });
    return false;
  }
  return true;
};

const setFilterMode = async (mode) => {
  try {
  if (mode === "selectMonth") {
    await expenseStore.setFilter({
      mode,
      month: selectedMonth.value,
      year: selectedYear.value,
      category: selectedCategoryFilter.value,
    });
  } else if (mode === "custom") {
    if (!validateCustomDateRange()) return;
    await expenseStore.setFilter({
      mode,
      startDate: customStartDate.value,
      endDate: customEndDate.value,
      category: selectedCategoryFilter.value,
    });
  } else {
    await expenseStore.setFilter({
      mode,
      category: selectedCategoryFilter.value,
    });
  }
  } catch { /* The load error is displayed above the expense list. */ }
};

const onSelectMonthChange = async () => {
  try {
  if (expenseStore.filters.mode === "selectMonth") {
    await expenseStore.setFilter({
      mode: "selectMonth",
      month: selectedMonth.value,
      year: selectedYear.value,
      category: selectedCategoryFilter.value,
    });
  }
  } catch { /* Shared load error is visible above. */ }
};

const onCustomDateChange = async () => {
  try {
  if (expenseStore.filters.mode === "custom") {
    if (!validateCustomDateRange()) return;
    await expenseStore.setFilter({
      mode: "custom",
      startDate: customStartDate.value,
      endDate: customEndDate.value,
      category: selectedCategoryFilter.value,
    });
  }
  } catch { /* Shared load error is visible above. */ }
};

const onCategoryFilterChange = async () => {
  await expenseStore.setCategoryFilter(selectedCategoryFilter.value).catch(() => {});
};

const setCategoryFilter = async (categoryName) => {
  selectedCategoryFilter.value = categoryName;
  await expenseStore.setCategoryFilter(categoryName).catch(() => {});
};

const moveCategory = async (index, direction) => {
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= expenseStore.categories.length) return;

  const list = [...expenseStore.categories];
  const [movedItem] = list.splice(index, 1);
  list.splice(targetIndex, 0, movedItem);

  await expenseStore.reorderCategories(list);
};

const handleAddCategory = async () => {
  if (!newCategoryName.value.trim()) return;
  addingCategory.value = true;
  try {
    await expenseStore.createCategory(newCategoryName.value);
    newCategoryName.value = "";
    Swal.fire({
      icon: "success",
      title: "เพิ่มหมวดหมู่สำเร็จ",
      timer: 1200,
      showConfirmButton: false,
    });
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "เกิดข้อผิดพลาด",
      text: error.message || "ไม่สามารถเพิ่มหมวดหมู่ได้",
    });
  } finally {
    addingCategory.value = false;
  }
};

const handleEditCategory = async (cat) => {
  const { value: newName } = await Swal.fire({
    title: "แก้ไขชื่อหมวดหมู่",
    input: "text",
    inputLabel: "ระบุชื่อหมวดหมู่ใหม่",
    inputValue: cat.name,
    showCancelButton: true,
    confirmButtonText: "บันทึกการแก้ไข",
    cancelButtonText: "ยกเลิก",
    inputValidator: (val) => {
      if (!val || !val.trim()) {
        return "กรุณาระบุชื่อหมวดหมู่";
      }
    },
  });

  if (newName && newName.trim() !== cat.name) {
    try {
      const trimmed = newName.trim();
      await expenseStore.editCategory(cat.id, trimmed, cat.name);
      if (selectedCategoryFilter.value === cat.name) {
        selectedCategoryFilter.value = trimmed;
      }
      if (formData.category === cat.name) {
        formData.category = trimmed;
      }
      Swal.fire({
        icon: "success",
        title: "แก้ไขหมวดหมู่สำเร็จ",
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: error.message || "ไม่สามารถแก้ไขหมวดหมู่ได้",
      });
    }
  }
};

const handleDeleteCategory = async (cat) => {
  const result = await Swal.fire({
    title: "ยืนยันการลบหมวดหมู่?",
    text: `ต้องการลบหมวดหมู่ "${cat.name}" ใช่หรือไม่?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    confirmButtonText: "ลบหมวดหมู่",
    cancelButtonText: "ยกเลิก",
  });

  if (result.isConfirmed) {
    try {
      await expenseStore.removeCategory(cat.id, cat.name);
      if (selectedCategoryFilter.value === cat.name) {
        selectedCategoryFilter.value = "all";
        await expenseStore.fetchExpenses().catch(() => {});
      }
      if (formData.category === cat.name) {
        formData.category = expenseStore.categories.length > 0 ? expenseStore.categories[0].name : "";
      }
      Swal.fire({
        icon: "success",
        title: "ลบหมวดหมู่สำเร็จ",
        timer: 1200,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: error.message,
      });
    }
  }
};

const handleGlobalKeydown = (e) => {
  if (e.key === "Escape") {
    if (showCategoryModal.value) showCategoryModal.value = false;
    else if (showOverheadModal.value) showOverheadModal.value = false;
  }
};

onMounted(async () => {
  window.addEventListener("keydown", handleGlobalKeydown);
  selectedCategoryFilter.value = "all";
  expenseStore.selectedCategory = "all";

  // Sync local filter controls with shared expenseStore filters (e.g. after visiting DashboardView)
  const supportedModes = filterModes.map((m) => m.value);
  if (!supportedModes.includes(expenseStore.filters.mode)) {
    expenseStore.filters.mode = "thisMonth";
  } else {
    if (expenseStore.filters.month !== null && expenseStore.filters.month !== undefined) {
      selectedMonth.value = Number(expenseStore.filters.month);
    }
    if (expenseStore.filters.year !== null && expenseStore.filters.year !== undefined) {
      selectedYear.value = Number(expenseStore.filters.year);
    }
    if (expenseStore.filters.mode === "custom") {
      const sObj = toDate(expenseStore.filters.startDate);
      const eObj = toDate(expenseStore.filters.endDate);
      if (sObj) customStartDate.value = format(sObj, "yyyy-MM-dd");
      if (eObj) customEndDate.value = format(eObj, "yyyy-MM-dd");
    }
  }

  await expenseStore.fetchCategories();
  if (expenseStore.categories.length > 0 && !formData.category) {
    formData.category = expenseStore.categories[0].name;
  }
  await expenseStore.fetchExpenses().catch(() => {});
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleGlobalKeydown);
  expenseStore.selectedCategory = "all";
});
</script>
