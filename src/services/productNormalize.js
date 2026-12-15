/**
 * Normalisasi teks nama produk untuk pencocokan & deteksi duplikat yang konsisten
 */
export function normalizeProductName(text) {
  if (!text) return '';
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
