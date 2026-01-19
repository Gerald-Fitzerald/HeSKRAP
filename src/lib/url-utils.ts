export function normalizeUrl(url: string, addHttps: boolean = true): string {
  let normalized = url.trim();
  
  // Remove trailing whitespace and newlines
  normalized = normalized.replace(/[\r\n]+/g, '');
  
  // Check if it already has a protocol
  if (!/^https?:\/\//i.test(normalized)) {
    if (addHttps) {
      normalized = `https://${normalized}`;
    }
  }
  
  return normalized;
}

export function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Check if a string looks like a URL or domain (even without protocol)
 * Filters out obvious non-URL data like dates, numbers, country codes, etc.
 */
export function looksLikeUrl(value: string): boolean {
  const trimmed = value.trim();
  
  // Too short to be a URL
  if (trimmed.length < 4) return false;
  
  // Already has protocol - validate it
  if (/^https?:\/\//i.test(trimmed)) {
    return isValidUrl(trimmed);
  }
  
  // Skip obvious non-URLs:
  // - Pure numbers (like "59")
  // - Dates (like "28-01-2022" or "2022-01-28")
  // - 2-letter country codes alone (like "FR")
  // - Single words without dots that are too short
  
  // Pure number
  if (/^\d+$/.test(trimmed)) return false;
  
  // Date patterns
  if (/^\d{1,4}[-\/\.]\d{1,2}[-\/\.]\d{1,4}$/.test(trimmed)) return false;
  
  // 2-3 letter codes (likely country or status codes)
  if (/^[A-Za-z]{2,3}$/.test(trimmed)) return false;
  
  // Must contain a dot followed by valid TLD pattern (2-20 chars)
  // This catches domains like "example.com" but filters out "ROUBAIX" or "OVH"
  const domainPattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,20}(\/.*)?$/i;
  
  if (domainPattern.test(trimmed)) return true;
  
  // Also accept if it has a path-like structure with a domain
  const urlLikePattern = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.[a-zA-Z]{2,}/i;
  
  return urlLikePattern.test(trimmed);
}

export function detectUrlColumn(headers: string[]): number {
  const urlPatterns = ['url', 'website', 'site', 'domain', 'link', 'web', 'homepage'];
  
  // First, try exact match (case insensitive)
  for (const pattern of urlPatterns) {
    const index = headers.findIndex(h => h.toLowerCase() === pattern);
    if (index !== -1) return index;
  }
  
  // Then, try contains match
  for (const pattern of urlPatterns) {
    const index = headers.findIndex(h => h.toLowerCase().includes(pattern));
    if (index !== -1) return index;
  }
  
  // Default to first column
  return 0;
}