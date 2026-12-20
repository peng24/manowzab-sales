<template>
  <div class="container mx-auto max-w-5xl py-1 md:py-2 space-y-5">
    <!-- Header Card -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div class="flex items-center gap-3">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20 shrink-0"
        >
          <CreditCard class="h-5 w-5" />
        </div>
        <div>
          <h1 class="text-xl md:text-2xl font-black text-gray-900 leading-tight">
            บันทึกยอดโอน (Transfer)
          </h1>
          <p class="text-xs md:text-sm text-gray-500">
            บันทึกยอดโอนเงินลูกค้าแบบต่อเนื่อง รวดเร็ว และตรวจสอบยอดโอนวันนี้ได้ทันที
          </p>
        </div>
      </div>
    </div>

    <!-- Today's Transfer Summary Strip -->
    <div class="grid grid-cols-3 gap-2.5 md:gap-4">
      <div class="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-3.5 md:p-4 text-white shadow-sm">
        <p class="text-[11px] font-semibold text-blue-100 uppercase tracking-wider">ยอดโอนวันนี้</p>
        <p class="mt-1 text-lg md:text-2xl font-black leading-tight">
          ฿{{ formatCurrency(todayStats.totalAmount) }}
        </p>
      </div>
      <div class="rounded-2xl border border-gray-100 bg-white p-3.5 md:p-4 shadow-sm">
        <p class="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">ออเดอร์วันนี้</p>
        <p class="mt-1 text-lg md:text-2xl font-black text-gray-900 leading-tight">
          {{ todayStats.totalOrders.toLocaleString() }}
          <span class="text-xs font-semibold text-gray-400">รายการ</span>
        </p>
      </div>
      <div class="rounded-2xl border border-gray-100 bg-white p-3.5 md:p-4 shadow-sm">
        <p class="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">จำนวนตัววันนี้</p>
        <p class="mt-1 text-lg md:text-2xl font-black text-indigo-700 leading-tight">
          {{ todayStats.totalItems.toLocaleString() }}
          <span class="text-xs font-semibold text-gray-400">ตัว</span>
        </p>
      </div>
    </div>

    <!-- Section 1: Input Form -->
    <div class="rounded-2xl bg-white p-5 md:p-6 shadow-sm border border-gray-100">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3.5">
        <h2 class="text-base md:text-lg font-bold text-gray-800 flex items-center gap-2">
          <PlusCircle class="h-5 w-5 text-blue-600" />
          <span>เพิ่มรายการโอนใหม่</span>
        </h2>
        <span
          class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-mono font-semibold text-slate-600 border border-slate-200/80"
          title="เลขออเดอร์สร้างอัตโนมัติ"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
          {{ formData.orderNo }}
        </span>
      </div>

      <form @submit.prevent="saveTransfer" class="grid gap-4 md:gap-5 grid-cols-1 md:grid-cols-2">
        <!-- Customer Name (Autocomplete) -->
        <div class="space-y-1.5 relative" ref="customerInputRef">
          <label for="transfer-customer-name" class="block text-sm font-semibold text-gray-700">
            ชื่อลูกค้า <span class="text-rose-500">*</span>
          </label>
          <div class="relative">
            <input
              id="transfer-customer-name"
              ref="customerInputEl"
              type="text"
              v-model="formData.customerName"
              @focus="showCustomerSuggestions = true"
              @input="filterCustomers"
              @keydown="handleCustomerKeydown"
              placeholder="พิมพ์ชื่อเล่น, ชื่อจริงผู้รับ หรือเบอร์โทร เพื่อค้นหา"
              required
              class="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm font-medium text-gray-900 shadow-2xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
              autocomplete="off"
            />
            <span
              v-if="customerStore.searchLoading"
              class="absolute right-3 top-2.5 text-xs text-blue-500 animate-pulse"
            >
              ค้นหา...
            </span>
          </div>
          <!-- Suggestions Dropdown -->
          <ul
            v-if="showCustomerSuggestions && formData.customerName.trim().length > 0"
            class="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl bg-white py-1 text-sm shadow-xl ring-1 ring-black/10 focus:outline-none"
          >
            <li
              v-for="(customer, idx) in filteredCustomers"
              :key="customer.id"
              @mousedown.prevent="selectCustomer(customer.name)"
              class="relative cursor-pointer select-none py-2.5 px-3.5 transition-colors flex items-center justify-between gap-2"
              :class="idx === activeSuggestionIdx ? 'bg-blue-50 text-blue-800 font-semibold' : 'text-gray-900 hover:bg-blue-50/70'"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="truncate">{{ customer.name }}</span>
                  <span
                    v-if="customer.isBlacklisted"
                    class="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700 shrink-0"
                  >
                    🚫 Blacklist
                  </span>
                </div>
                <p
                  v-if="customer._matchedVia || (customer.recipientName && customer.recipientName !== customer.name)"
                  class="text-[11px] text-indigo-600 truncate"
                >
                  {{ customer._matchedVia || `ผู้รับ: ${customer.recipientName}` }}
                </p>
              </div>
              <span v-if="customer.phoneNumber" class="ml-2 text-xs text-gray-400 font-mono shrink-0">
                {{ customer.phoneNumber }}
              </span>
            </li>
            <li
              v-if="!customerStore.searchLoading && filteredCustomers.length === 0"
              class="px-3.5 py-2.5 text-xs text-emerald-700 bg-emerald-50/60 flex items-center gap-1.5"
            >
              <span class="font-bold">✨ ลูกค้าใหม่:</span>
              <span class="truncate">"{{ formData.customerName.trim() }}" จะถูกสร้างอัตโนมัติเมื่อบันทึก</span>
            </li>
          </ul>
        </div>

        <!-- Amount -->
        <div class="space-y-1.5">
          <label for="transfer-amount" class="block text-sm font-semibold text-gray-700">
            ยอดโอน (บาท) <span class="text-rose-500">*</span>
          </label>
          <div class="relative">
            <input
              id="transfer-amount"
              type="number"
              inputmode="decimal"
              v-model.number="formData.amount"
              placeholder="0.00"
              step="0.01"
              min="0.01"
              required
              :class="[
                'block w-full rounded-xl pl-3.5 pr-10 py-2.5 text-base font-bold text-gray-900 shadow-2xs focus:outline-none focus:ring-2',
                validationErrors.amount
                  ? 'border border-red-300 focus:border-red-500 focus:ring-red-500/20'
                  : 'border border-gray-300 focus:border-blue-500 focus:ring-blue-500/20',
              ]"
              @input="validationErrors.amount = ''"
            />
            <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5">
              <span class="text-gray-400 font-bold text-sm">฿</span>
            </div>
          </div>
          <p v-if="validationErrors.amount" class="text-xs text-red-600 font-medium">
            {{ validationErrors.amount }}
          </p>
        </div>

        <!-- Item Count (Stepper + Quick Pills) -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <label for="transfer-item-count" class="block text-sm font-semibold text-gray-700">
              จำนวนตัว
            </label>
            <span
              v-if="expenseStore.autoOverheadEnabled && expenseStore.autoOverheadRate > 0"
              class="text-[11px] font-semibold text-rose-600"
            >
              ต้นทุนแฝง ฿{{ ((Math.max(1, Number(formData.itemCount) || 1)) * expenseStore.autoOverheadRate).toFixed(2) }}
            </span>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="formData.itemCount = Math.max(1, (Number(formData.itemCount) || 1) - 1)"
              :disabled="(Number(formData.itemCount) || 1) <= 1"
              aria-label="ลดจำนวน 1 ตัว"
              class="h-10 w-10 shrink-0 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 font-black text-lg flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer"
            >
              -
            </button>
            <div class="relative flex-1">
              <input
                id="transfer-item-count"
                type="number"
                inputmode="numeric"
                v-model.number="formData.itemCount"
                placeholder="1"
                step="1"
                min="1"
                required
                :class="[
                  'block w-full rounded-xl pl-3 pr-10 py-2 text-center text-base font-black text-gray-900 shadow-2xs focus:outline-none focus:ring-2',
                  validationErrors.itemCount
                    ? 'border border-red-300 focus:border-red-500 focus:ring-red-500/20'
                    : 'border border-gray-300 focus:border-blue-500 focus:ring-blue-500/20',
                ]"
                @input="validationErrors.itemCount = ''"
              />
              <span class="pointer-events-none absolute right-3 top-2.5 text-xs font-semibold text-gray-400">ตัว</span>
            </div>
            <button
              type="button"
              @click="formData.itemCount = (Number(formData.itemCount) || 1) + 1"
              aria-label="เพิ่มจำนวน 1 ตัว"
              class="h-10 w-10 shrink-0 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 font-black text-lg flex items-center justify-center transition-colors cursor-pointer"
            >
              +
            </button>
          </div>
          <!-- Quick Pills -->
          <div class="flex items-center gap-1.5 pt-0.5 flex-wrap">
            <span class="text-[11px] font-medium text-gray-400">ด่วน:</span>
            <button
              v-for="num in [1, 2, 3, 4, 5, 6]"
              :key="num"
              type="button"
              @click="formData.itemCount = num; validationErrors.itemCount = ''"
              class="px-2.5 py-0.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
              :class="
                Number(formData.itemCount) === num
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              "
            >
              {{ num }}
            </button>
          </div>
          <p v-if="validationErrors.itemCount" class="text-xs text-red-600 font-medium">
            {{ validationErrors.itemCount }}
          </p>
        </div>

        <!-- Date & Time (Compact side-by-side) -->
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="block text-sm font-semibold text-gray-700">วันที่</label>
            <ThaiDatePicker v-model="formData.date" />
          </div>
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label class="block text-sm font-semibold text-gray-700">เวลา</label>
              <button
                type="button"
                @click="setCurrentTime"
                class="text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
              >
                เวลาตอนนี้
              </button>
            </div>
            <ThaiTimePicker v-model="formData.time" />
          </div>
        </div>

        <!-- Optional Slip URL (Collapsible) -->
        <div class="md:col-span-2">
          <button
            v-if="!showSlipInput && !formData.slipUrl"
            type="button"
            @click="showSlipInput = true"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-blue-600 transition-colors cursor-pointer"
          >
            <Link2 class="h-3.5 w-3.5" />
            <span>+ แนบลิงก์สลิป (ไม่บังคับ)</span>
          </button>
          <div v-else class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="transfer-slip-url" class="block text-xs font-semibold text-gray-600">
                ลิงก์สลิป (URL)
              </label>
              <button
                v-if="!formData.slipUrl"
                type="button"
                @click="showSlipInput = false"
                class="text-[11px] text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ซ่อน
              </button>
            </div>
            <input
              id="transfer-slip-url"
              type="url"
              v-model="formData.slipUrl"
              placeholder="https://..."
              class="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm shadow-2xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
            />
          </div>
        </div>

        <!-- Submit Button (Properly aligned to 2-column grid) -->
        <div class="md:col-span-2 pt-1">
          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 text-center text-sm font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Loader2 v-if="isSubmitting" class="h-4 w-4 animate-spin" />
            <CheckCircle2 v-else class="h-4 w-4" />
            <span>{{ isSubmitting ? "กำลังบันทึก..." : "บันทึกข้อมูลการโอน" }}</span>
          </button>
        </div>
      </form>
    </div>

    <!-- Section 2: Recent Transactions -->
    <div class="rounded-2xl bg-white shadow-sm border border-gray-100 overflow-hidden">
      <div class="border-b border-gray-100 bg-gray-50/70 px-5 py-3.5 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <h3 class="text-base font-bold text-gray-900">รายการยอดโอนล่าสุด</h3>
          <span class="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-100">
            {{ requests.length }} รายการ
          </span>
        </div>
        <router-link
          to="/all-sales"
          class="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline"
        >
          ดูทั้งหมด →
        </router-link>
      </div>

      <!-- Loading / Empty -->
      <div v-if="loading" class="py-12 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
        <Loader2 class="h-5 w-5 animate-spin text-blue-500" />
        <span>กำลังโหลดข้อมูล...</span>
      </div>
      <div v-else-if="requests.length === 0" class="py-12 text-center text-sm text-gray-400">
        ยังไม่มีรายการโอนล่าสุด
      </div>

      <template v-else>
        <!-- Mobile Card List (< md) -->
        <div class="divide-y divide-gray-100 md:hidden">
          <div
            v-for="req in requests"
            :key="'mob-' + req.id"
            class="p-4 space-y-2 hover:bg-gray-50/70 transition-colors"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <router-link
                  v-if="req.customerName"
                  :to="{ name: 'CustomerDetail', params: { name: req.customerName } }"
                  class="text-sm font-bold text-blue-600 hover:underline block truncate"
                >
                  {{ req.customerName }}
                </router-link>
                <span v-else class="text-sm font-semibold text-gray-500">ไม่ระบุลูกค้า</span>
                <p class="text-[11px] text-gray-400 font-mono mt-0.5">
                  {{ formatThaiDateTime(req.dateTime) }} • {{ req.orderNo }}
                </p>
              </div>
              <div class="text-right shrink-0">
                <p class="text-base font-black text-blue-700">฿{{ formatCurrency(req.amount) }}</p>
                <span class="inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-100">
                  {{ req.itemCount || 1 }} ตัว
                </span>
              </div>
            </div>
            <div class="flex items-center justify-between pt-1">
              <a
                v-if="req.slipUrl && /^https?:\/\//i.test(req.slipUrl)"
                :href="req.slipUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 underline"
              >
                <ExternalLink class="h-3.5 w-3.5" />
                ดูสลิป
              </a>
              <span v-else class="text-xs text-gray-300">ไม่มีลิงก์สลิป</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="openEditModal(req)"
                  class="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 border border-amber-200 hover:bg-amber-100 cursor-pointer"
                >
                  <Pencil class="h-3.5 w-3.5" />
                  แก้ไข
                </button>
                <button
                  type="button"
                  @click="confirmDelete(req)"
                  class="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 class="h-3.5 w-3.5" />
                  ลบ
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Desktop Table (>= md) -->
        <div class="hidden md:block overflow-x-auto">
          <table class="min-w-full divide-y divide-gray-100">
            <thead class="bg-gray-50/70">
              <tr>
                <th scope="col" class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">วัน-เวลา</th>
                <th scope="col" class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Order No.</th>
                <th scope="col" class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">ลูกค้า</th>
                <th scope="col" class="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">จำนวน</th>
                <th scope="col" class="px-5 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">ยอดเงิน</th>
                <th scope="col" class="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">หลักฐาน</th>
                <th scope="col" class="px-5 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">จัดการ</th>
              </tr>
            </thead>
            <tbody class="bg-white divide-y divide-gray-100">
              <tr v-for="req in requests" :key="req.id" class="hover:bg-slate-50/80 transition-colors">
                <td class="px-5 py-3.5 whitespace-nowrap text-xs font-medium text-gray-600">
                  {{ formatThaiDateTime(req.dateTime) }}
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap text-xs font-mono font-semibold text-gray-800">
                  {{ req.orderNo }}
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap text-sm">
                  <router-link
                    v-if="req.customerName"
                    :to="{ name: 'CustomerDetail', params: { name: req.customerName } }"
                    class="text-blue-600 hover:text-blue-800 hover:underline font-semibold"
                  >
                    {{ req.customerName }}
                  </router-link>
                  <span v-else class="text-gray-400">ไม่ระบุ</span>
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap text-center">
                  <span class="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200/60">
                    {{ req.itemCount || 1 }} ตัว
                  </span>
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap text-right text-sm font-black text-blue-700">
                  ฿{{ formatCurrency(req.amount) }}
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap text-center text-xs">
                  <a
                    v-if="req.slipUrl && /^https?:\/\//i.test(req.slipUrl)"
                    :href="req.slipUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 text-blue-600 hover:text-blue-900 underline font-medium"
                  >
                    <ExternalLink class="h-3.5 w-3.5" />
                    ดูสลิป
                  </a>
                  <span v-else class="text-gray-300">-</span>
                </td>
                <td class="px-5 py-3.5 whitespace-nowrap text-center">
                  <div class="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      @click="openEditModal(req)"
                      class="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 border border-amber-200 transition-colors cursor-pointer"
                      title="แก้ไข"
                    >
                      <Pencil class="h-3.5 w-3.5" />
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      @click="confirmDelete(req)"
                      class="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                      title="ลบ"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                      ลบ
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>

    <!-- Edit Modal -->
    <Teleport to="body">
      <div
        v-if="showEditModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-transfer-modal-title"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div
          class="absolute inset-0 bg-black/50 backdrop-blur-xs"
          @click="closeEditModal"
          aria-hidden="true"
        ></div>
        <div class="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-fade-in-up">
          <div class="flex items-center justify-between mb-5 border-b border-gray-100 pb-3">
            <h3 id="edit-transfer-modal-title" class="text-lg font-bold text-gray-900">
              แก้ไขรายการโอน
            </h3>
            <button
              type="button"
              @click="closeEditModal"
              aria-label="ปิดหน้าต่างแก้ไข"
              class="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X class="h-5 w-5" />
            </button>
          </div>

          <form @submit.prevent="submitEdit" class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <div class="space-y-1">
                <label class="block text-sm font-semibold text-gray-700">วันที่</label>
                <ThaiDatePicker v-model="editData.date" />
              </div>
              <div class="space-y-1">
                <label class="block text-sm font-semibold text-gray-700">เวลา</label>
                <ThaiTimePicker v-model="editData.time" />
              </div>
            </div>

            <div class="space-y-1">
              <label class="block text-sm font-semibold text-gray-700">ชื่อลูกค้า</label>
              <input
                type="text"
                v-model="editData.customerName"
                required
                class="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm shadow-2xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
              />
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div class="space-y-1">
                <label class="block text-sm font-semibold text-gray-700">ยอดโอน (บาท)</label>
                <input
                  type="number"
                  inputmode="decimal"
                  v-model.number="editData.amount"
                  step="0.01"
                  min="0.01"
                  required
                  class="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm font-bold shadow-2xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
              </div>
              <div class="space-y-1">
                <label class="block text-sm font-semibold text-gray-700">จำนวนตัว</label>
                <div class="relative">
                  <input
                    type="number"
                    inputmode="numeric"
                    v-model.number="editData.itemCount"
                    step="1"
                    min="1"
                    required
                    class="w-full rounded-xl border border-gray-300 pl-3.5 pr-10 py-2 text-sm font-bold shadow-2xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                  />
                  <span class="pointer-events-none absolute right-3 top-2 text-xs text-gray-400">ตัว</span>
                </div>
              </div>
            </div>

            <div class="space-y-1">
              <label class="block text-sm font-semibold text-gray-700">ลิงก์สลิป (URL)</label>
              <input
                type="url"
                v-model="editData.slipUrl"
                placeholder="https://..."
                class="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm shadow-2xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
              />
            </div>

            <div class="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
              <button
                type="button"
                @click="closeEditModal"
                class="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                :disabled="isEditSubmitting"
                class="rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {{ isEditSubmitting ? "กำลังบันทึก..." : "บันทึกการแก้ไข" }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick } from "vue";
import { db } from "../firebase";
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
} from "firebase/firestore";
import { format, parseISO, startOfDay, endOfDay } from "date-fns";
import { formatThaiDateTime, toDate } from "../utils/dateUtils.js";
import { formatCurrency, sanitizeCustomerId } from "../utils/formatUtils.js";
import { useSalesStore } from "../stores/salesStore.js";
import { useCustomerStore } from "../stores/customerStore.js";
import { useExpenseStore } from "../stores/expenseStore.js";
import Swal from "sweetalert2";
import {
  CreditCard,
  PlusCircle,
  Link2,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Trash2,
  X,
} from "lucide-vue-next";

import ThaiDatePicker from "../components/ThaiDatePicker.vue";
import ThaiTimePicker from "../components/ThaiTimePicker.vue";

const salesStore = useSalesStore();
const customerStore = useCustomerStore();
const expenseStore = useExpenseStore();

const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 1800,
  timerProgressBar: false,
});

// State
const formData = ref({
  date: format(new Date(), "yyyy-MM-dd"),
  time: format(new Date(), "HH:mm"),
  orderNo: "",
  customerName: "",
  amount: "",
  itemCount: 1,
  slipUrl: "",
});

const submissionId = ref(crypto.randomUUID());
const isSubmitting = ref(false);
const loading = ref(true);
const requests = ref([]);
const todayTransfers = ref([]);
const showSlipInput = ref(false);
let unsubscribe = null;
let unsubscribeToday = null;

// Autocomplete State
const filteredCustomers = computed(() => customerStore.searchResults);
const showCustomerSuggestions = ref(false);
const activeSuggestionIdx = ref(-1);
const customerInputRef = ref(null);
const customerInputEl = ref(null);

// Today Summary Stats
const todayStats = computed(() => {
  return todayTransfers.value.reduce(
    (acc, item) => {
      acc.totalAmount += Number(item.amount) || 0;
      acc.totalOrders += 1;
      acc.totalItems += Number(item.itemCount) > 0 ? Number(item.itemCount) : 1;
      return acc;
    },
    { totalAmount: 0, totalOrders: 0, totalItems: 0 }
  );
});

// Edit Modal State
const showEditModal = ref(false);
const isEditSubmitting = ref(false);
const editData = ref({
  id: "",
  date: "",
  time: "",
  customerName: "",
  amount: "",
  itemCount: 1,
  slipUrl: "",
});

const validationErrors = ref({
  amount: "",
  itemCount: "",
});

// --- Helpers ---
const generateOrderNo = () => {
  const today = new Date();
  const yyyymmdd = format(today, "yyyyMMdd");
  const hhmmss = format(today, "HHmmss");
  formData.value.orderNo = `TRF-${yyyymmdd}-${hhmmss}`;
};

const setCurrentTime = () => {
  const now = new Date();
  formData.value.date = format(now, "yyyy-MM-dd");
  formData.value.time = format(now, "HH:mm");
};

// --- Customer Autocomplete ---
let searchTimeout = null;
const filterCustomers = () => {
  const search = formData.value.customerName.trim();
  activeSuggestionIdx.value = -1;
  showCustomerSuggestions.value = true;
  if (searchTimeout) clearTimeout(searchTimeout);

  if (!search) {
    customerStore.clearSearchResults();
    return;
  }

  searchTimeout = setTimeout(() => {
    customerStore.searchCustomers(search);
  }, 250);
};

const selectCustomer = (name) => {
  formData.value.customerName = name;
  showCustomerSuggestions.value = false;
  activeSuggestionIdx.value = -1;
};

const handleCustomerKeydown = (e) => {
  if (!showCustomerSuggestions.value || filteredCustomers.value.length === 0) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    activeSuggestionIdx.value = (activeSuggestionIdx.value + 1) % filteredCustomers.value.length;
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    activeSuggestionIdx.value =
      (activeSuggestionIdx.value - 1 + filteredCustomers.value.length) % filteredCustomers.value.length;
  } else if (e.key === "Enter" && activeSuggestionIdx.value >= 0) {
    e.preventDefault();
    selectCustomer(filteredCustomers.value[activeSuggestionIdx.value].name);
  } else if (e.key === "Escape") {
    showCustomerSuggestions.value = false;
  }
};

const handleClickOutside = (e) => {
  if (customerInputRef.value && !customerInputRef.value.contains(e.target)) {
    showCustomerSuggestions.value = false;
  }
};

const handleGlobalKeydown = (e) => {
  if (e.key === "Escape" && showEditModal.value) {
    closeEditModal();
  }
};

// --- Validation Function ---
const validateForm = () => {
  validationErrors.value = { amount: "", itemCount: "" };
  let isValid = true;

  if (!formData.value.amount || formData.value.amount === "") {
    validationErrors.value.amount = "กรุณาระบุยอดเงิน";
    isValid = false;
  } else if (formData.value.amount <= 0) {
    validationErrors.value.amount = "ยอดเงินต้องมากกว่า 0";
    isValid = false;
  } else if (isNaN(formData.value.amount)) {
    validationErrors.value.amount = "ยอดเงินต้องเป็นตัวเลขเท่านั้น";
    isValid = false;
  }

  const itemCountNum = Number(formData.value.itemCount);
  if (!formData.value.itemCount || isNaN(itemCountNum) || itemCountNum < 1) {
    validationErrors.value.itemCount = "กรุณาระบุจำนวนตัวอย่างน้อย 1 ตัว";
    isValid = false;
  }

  return isValid;
};

// --- Save Function ---
const saveTransfer = async () => {
  if (isSubmitting.value) return;

  if (!validateForm()) {
    Swal.fire({
      icon: "warning",
      title: "ข้อมูลไม่ถูกต้อง",
      text: validationErrors.value.amount || validationErrors.value.itemCount || "กรุณาตรวจสอบข้อมูลอีกครั้ง",
    });
    return;
  }

  isSubmitting.value = true;

  try {
    const dateObj = parseISO(`${formData.value.date}T${formData.value.time}`);
    const sanitizedCustomerName = sanitizeCustomerId(formData.value.customerName);

    const payload = {
      requestId: submissionId.value,
      type: "Transfer",
      dateTime: dateObj,
      orderNo: formData.value.orderNo,
      customerName: sanitizedCustomerName,
      amount: Number(formData.value.amount),
      itemCount: Math.max(1, Math.floor(Number(formData.value.itemCount) || 1)),
      isItemCountSet: true,
      slipUrl: formData.value.slipUrl || null,
    };

    await salesStore.createSale(payload);
    customerStore.invalidateSearchCache();
    submissionId.value = crypto.randomUUID();

    // Reset Form (keep date & time for consecutive entries)
    const keepDate = formData.value.date;
    const keepTime = formData.value.time;
    formData.value = {
      date: keepDate,
      time: keepTime,
      orderNo: "",
      customerName: "",
      amount: "",
      itemCount: 1,
      slipUrl: "",
    };
    showSlipInput.value = false;
    showCustomerSuggestions.value = false;
    customerStore.clearSearchResults();
    generateOrderNo();

    Toast.fire({
      icon: "success",
      title: `บันทึกยอดโอน ฿${formatCurrency(payload.amount)} สำเร็จ`,
    });

    // Auto-focus customer name for fast consecutive entry
    nextTick(() => {
      customerInputEl.value?.focus();
    });
  } catch (error) {
    console.error("Error saving transfer:", error);
    Swal.fire({
      icon: "error",
      title: "เกิดข้อผิดพลาด",
      text: error.message,
    });
  } finally {
    isSubmitting.value = false;
  }
};

// --- Edit Functions ---
const openEditModal = (req) => {
  const dateObj = toDate(req.dateTime || req.date) || new Date();

  editData.value = {
    id: req.id,
    date: format(dateObj, "yyyy-MM-dd"),
    time: format(dateObj, "HH:mm"),
    customerName: req.customerName || "",
    amount: req.amount || 0,
    itemCount: req.itemCount || 1,
    slipUrl: req.slipUrl || "",
  };
  showEditModal.value = true;
};

const closeEditModal = () => {
  showEditModal.value = false;
};

const submitEdit = async () => {
  if (isEditSubmitting.value) return;
  isEditSubmitting.value = true;

  try {
    const dateObj = parseISO(`${editData.value.date}T${editData.value.time}`);
    const sanitizedCustomerName = sanitizeCustomerId(editData.value.customerName);

    await salesStore.updateSale(editData.value.id, {
      dateTime: dateObj,
      customerName: sanitizedCustomerName,
      amount: Number(editData.value.amount),
      itemCount: Math.max(1, Math.floor(Number(editData.value.itemCount) || 1)),
      isItemCountSet: true,
      slipUrl: editData.value.slipUrl || null,
    });

    closeEditModal();

    Toast.fire({
      icon: "success",
      title: "แก้ไขรายการโอนเรียบร้อยแล้ว",
    });
  } catch (error) {
    console.error("Error updating transfer:", error);
    Swal.fire({
      icon: "error",
      title: "เกิดข้อผิดพลาด",
      text: error.message,
    });
  } finally {
    isEditSubmitting.value = false;
  }
};

// --- Delete Function ---
const confirmDelete = async (req) => {
  const result = await Swal.fire({
    icon: "warning",
    title: "ยืนยันการลบ",
    text: `ต้องการลบรายการ ${req.orderNo} ลูกค้า: ${req.customerName || "ไม่ระบุ"} ยอด ฿${formatCurrency(req.amount)}?`,
    showCancelButton: true,
    showDenyButton: false,
    confirmButtonColor: "#ef4444",
    cancelButtonColor: "#6b7280",
    confirmButtonText: "ลบรายการ",
    cancelButtonText: "ยกเลิก",
  });

  if (result.isConfirmed) {
    try {
      await salesStore.deleteSale(req.id);
      Toast.fire({
        icon: "success",
        title: "ลบรายการเรียบร้อยแล้ว",
      });
    } catch (error) {
      console.error("Error deleting transfer:", error);
      Swal.fire({
        icon: "error",
        title: "เกิดข้อผิดพลาด",
        text: error.message,
      });
    }
  }
};

// Lifecycle
onMounted(() => {
  generateOrderNo();
  document.addEventListener("click", handleClickOutside);
  window.addEventListener("keydown", handleGlobalKeydown);

  // Real-time listener: latest 10 transfers
  const recentQuery = query(
    collection(db, "sales"),
    where("type", "==", "Transfer"),
    orderBy("dateTime", "desc"),
    limit(10)
  );

  unsubscribe = onSnapshot(
    recentQuery,
    (snapshot) => {
      requests.value = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      loading.value = false;
    },
    (error) => {
      console.error("Error fetching transfers:", error);
      loading.value = false;
    }
  );

  // Real-time listener: today's transfers for summary cards
  const now = new Date();
  const todayQuery = query(
    collection(db, "sales"),
    where("type", "==", "Transfer"),
    where("dateTime", ">=", Timestamp.fromDate(startOfDay(now))),
    where("dateTime", "<=", Timestamp.fromDate(endOfDay(now))),
    orderBy("dateTime", "desc")
  );

  unsubscribeToday = onSnapshot(
    todayQuery,
    (snapshot) => {
      todayTransfers.value = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    },
    (error) => {
      console.error("Error fetching today's transfers:", error);
    }
  );
});

onUnmounted(() => {
  if (unsubscribe) unsubscribe();
  if (unsubscribeToday) unsubscribeToday();
  if (searchTimeout) clearTimeout(searchTimeout);
  customerStore.clearSearchResults();
  document.removeEventListener("click", handleClickOutside);
  window.removeEventListener("keydown", handleGlobalKeydown);
});
</script>

<style scoped>
.animate-fade-in-up {
  animation: fadeInUp 0.2s ease-out;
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
