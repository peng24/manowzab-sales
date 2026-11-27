import { defineStore } from "pinia";
import { db } from "../firebase";
import { collection, query, orderBy, limit, startAfter, getDocs, where } from "firebase/firestore";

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
     * Search customers by name using Prefix Search (server-side)
     * @param {string} searchText - Text prefix to search for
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
        const customersRef = collection(db, "customers");
        // Prefix Search using \uf8ff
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
      } catch (error) {
        console.error("Error searching customers:", error);
      } finally {
        if (version === this.searchVersion) {
          this.searchLoading = false;
        }
      }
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
    }
  }
});
