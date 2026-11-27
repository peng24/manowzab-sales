/**
 * Format currency in Thai Baht format (th-TH).
 * Output: "1,234" or "1,234.56" depending on the value.
 * @param {number} val - Amount to format
 * @returns {string} Formatted currency string
 */
export const formatCurrency = (val) => {
  return new Intl.NumberFormat("th-TH").format(val || 0);
};

/**
 * Sanitize customer name to be safe as a Firestore document ID.
 * Trims whitespace and replaces slashes '/' with dashes '-' to prevent path parsing errors.
 * @param {string} name - Raw customer name
 * @returns {string} Sanitized customer name/ID
 */
export const sanitizeCustomerId = (name) => {
  if (!name) return "";
  return String(name).trim().replace(/\//g, "-");
};

/**
 * Escape HTML special characters for safe interpolation in SweetAlert2 html templates.
 * @param {string} value - Raw text value
 * @returns {string} HTML-escaped string
 */
export const escapeHtml = (value) => {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

