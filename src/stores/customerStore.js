import { defineStore } from "pinia";
import { db } from "../firebase";
import { collection, query, orderBy, limit, startAfter, getDocs, where } from "firebase/firestore";
import { searchCustomersSmart } from "../utils/customerSyncUtils.js";

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;

export const useCustomerStore = defineStore("customer", {
  state: () => ({
    customers: [],
    loading: false,
    lastDoc: null,
    hasMore: true,
    searchResults: [],
    searchLoading: false,
    fetchVersion: 0,
    searchVersion: 0,
    allCustomersCache: null,
    allCustomersCachedAt: 0,
  }),

  actions: {
    /**
     * Fetch customers with server-side pagination
     * @param {boolean} reset - Reset pagination and fetch from scratch
     */
    async fetchCustomers(reset = false) {
      if (this.loading && !reset) return;
      if (reset) {
        this.customers = [];
        this.lastDoc = null;
        this.hasMore = true;
        this.allCustomersCache = null;
        this.allCustomersCachedAt = 0;
      }

      if (!this.hasMore && !reset) return;

      const version = ++this.fetchVersion;
      this.loading = true;
      try {
        const customersRef = collection(db, "customers");
        let q = query(customersRef, orderBy("name"), limit(50));

        if (this.lastDoc && !reset) {
          q = query(q, startAfter(this.lastDoc));
        }

        const snapshot = await getDocs(q);
        if (version !== this.fetchVersion) return;

        const newCustomers = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        if (reset) {
          this.customers = newCustomers;
        } else {
          this.customers.push(...newCustomers);
        }

        this.lastDoc = snapshot.docs[snapshot.docs.length - 1] || null;
        this.hasMore = snapshot.docs.length === 50;
      } catch (error) {
        console.error("Error fetching customers in store:", error);
      } finally {
        if (version === this.fetchVersion) {
          this.loading = false;
        }
      }
    },

    /**
     * Lazily cache all customer profiles for 5 minutes to support smart search
     * across name, recipientName, aliases, and phone numbers.
     */
    async ensureAllCustomersCache(forceRefresh = false) {
      const now = Date.now();
      if (
        !forceRefresh &&
        Array.isArray(this.allCustomersCache) &&
        now - this.allCustomersCachedAt < SEARCH_CACHE_TTL_MS
      ) {
        return this.allCustomersCache;
      }

      const snapshot = await getDocs(collection(db, "customers"));
      const all = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      this.allCustomersCache = all;
      this.allCustomersCachedAt = Date.now();
      return all;
    },

    /**
     * Smart search customers across name, recipientName, aliases, and phone numbers.
     * Falls back to Firestore prefix query if full-cache read fails.
     * @param {string} searchText
     */
    async searchCustomers(searchText) {
      const queryVal = searchText.trim();
      const version = ++this.searchVersion;
      if (!queryVal) {
        this.searchResults = [];
        this.searchLoading = false;
        return;
      }

      this.searchLoading = true;
      try {
        const allCustomers = await this.ensureAllCustomersCache();
        if (version !== this.searchVersion) return;
        this.searchResults = searchCustomersSmart(allCustomers, queryVal, 15);
      } catch (error) {
        console.warn("Smart customer search fallback to prefix query:", error);
        try {
          const customersRef = collection(db, "customers");
          const q = query(
            customersRef,
            orderBy("name"),
            where("name", ">=", queryVal),
            where("name", "<=", queryVal + "\uf8ff"),
            limit(10)
          );
          const snapshot = await getDocs(q);
          if (version !== this.searchVersion) return;
          this.searchResults = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
        } catch (fallbackErr) {
          console.error("Error searching customers:", fallbackErr);
        }
      } finally {
        if (version === this.searchVersion) {
          this.searchLoading = false;
        }
      }
    },

    /**
     * Invalidate the in-memory smart search cache (call after customer create/update/import).
     */
    invalidateSearchCache() {
      this.allCustomersCache = null;
      this.allCustomersCachedAt = 0;
    },

    /**
     * Clear the search results array
     */
    clearSearchResults() {
      this.searchVersion++;
      this.searchResults = [];
      this.searchLoading = false;
    },

    /**
     * Unsubscribe and clear customer listeners / store state
     */
    unsubscribeCustomers() {
      this.clearStore();
    },

    /**
     * Reset store state to initial
     */
    clearStore() {
      this.fetchVersion++;
      this.searchVersion++;
      this.customers = [];
      this.lastDoc = null;
      this.hasMore = true;
      this.searchResults = [];
      this.loading = false;
      this.searchLoading = false;
      this.allCustomersCache = null;
      this.allCustomersCachedAt = 0;
    },
  },
});
