<template>
  <div
    class="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/50 to-indigo-50 px-4 py-12 sm:px-6 lg:px-8"
  >
    <div class="w-full max-w-md space-y-6 rounded-3xl bg-white p-7 md:p-8 shadow-xl border border-gray-100">
      <div class="text-center space-y-2">
        <div
          class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-2xl shadow-lg shadow-blue-500/25"
        >
          🍋
        </div>
        <h1 class="text-2xl font-black text-gray-900 tracking-tight">
          ManowZab Sales
        </h1>
        <p class="text-xs md:text-sm text-gray-500">
          เข้าสู่ระบบจัดการยอดขายและบัญชีร้านมะนาวแซ่บ 🌶️
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="handleLogin">
        <div class="space-y-1.5">
          <label for="email-address" class="block text-xs font-bold text-gray-700">
            อีเมลผู้ใช้งาน
          </label>
          <input
            id="email-address"
            name="email"
            type="email"
            autocomplete="email"
            required
            v-model="email"
            class="block w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
            placeholder="name@example.com"
          />
        </div>

        <div class="space-y-1.5">
          <label for="password" class="block text-xs font-bold text-gray-700">
            รหัสผ่าน
          </label>
          <div class="relative">
            <input
              id="password"
              name="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              required
              v-model="password"
              class="block w-full rounded-xl border border-gray-300 pl-3.5 pr-10 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
              placeholder="กรอกรหัสผ่าน"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              :aria-label="showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'"
              class="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <EyeOff v-if="showPassword" class="h-4 w-4" />
              <Eye v-else class="h-4 w-4" />
            </button>
          </div>
        </div>

        <button
          type="submit"
          class="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
          :disabled="loading"
        >
          <Loader2 v-if="loading" class="h-4 w-4 animate-spin" />
          <span>{{ loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ" }}</span>
        </button>
      </form>

      <!-- Version Display -->
      <div class="pt-4 border-t border-gray-100 text-center space-y-0.5">
        <p class="text-xs text-gray-500 font-semibold">Version {{ appVersion }}</p>
        <p v-if="buildTimeFormatted" class="text-[11px] text-gray-400">
          อัปเดตล่าสุด: {{ buildTimeFormatted }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { formatThaiDateTime } from "../utils/dateUtils.js";
import Swal from "sweetalert2";
import { Eye, EyeOff, Loader2 } from "lucide-vue-next";

const router = useRouter();
const email = ref("");
const password = ref("");
const showPassword = ref(false);
const loading = ref(false);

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

const handleLogin = async () => {
  if (!email.value || !password.value) return;

  loading.value = true;
  try {
    await signInWithEmailAndPassword(auth, email.value, password.value);
    router.push("/");
  } catch (error) {
    console.error("Login error:", error);

    let errorMessage = "เกิดข้อผิดพลาดในการเข้าสู่ระบบ";

    if (
      error.code === "auth/invalid-credential" ||
      error.code === "auth/wrong-password"
    ) {
      errorMessage = "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
    } else if (error.code === "auth/user-not-found") {
      errorMessage = "ไม่พบผู้ใช้งานในระบบ";
    } else if (error.code === "auth/invalid-email") {
      errorMessage = "รูปแบบอีเมลไม่ถูกต้อง";
    } else if (error.code === "auth/user-disabled") {
      errorMessage = "บัญชีผู้ใช้นี้ถูกระงับการใช้งาน";
    } else if (error.code === "auth/too-many-requests") {
      errorMessage = "มีการพยายามเข้าสู่ระบบมากเกินไป กรุณาลองใหม่ในภายหลัง";
    } else if (error.code === "auth/network-request-failed") {
      errorMessage = "ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้";
    }

    await Swal.fire({
      icon: "error",
      title: "เข้าสู่ระบบไม่สำเร็จ",
      text: errorMessage,
      confirmButtonText: "ตกลง",
      confirmButtonColor: "#3b82f6",
    });
  } finally {
    loading.value = false;
  }
};
</script>
