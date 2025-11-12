// Utility helpers used by the content script and options/popup when needed.

function normalizeText(text) {
  return (text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function matchesKeywords(text, keywords) {
  if (!text) return false;
  const t = normalizeText(text);
  if (!keywords || !keywords.length) return false;
  return keywords.some(kw => {
    if (!kw) return false;
    const k = normalizeText(kw);
    try {
      // Use word-boundary-aware check for longer keywords, fallback to substring
      const re = new RegExp(`\\b${escapeRegExp(k)}\\b`, 'i');
      return re.test(t) || t.includes(k);
    } catch (e) {
      // If constructing the regexp fails for any reason, fall back to substring match
      console.warn('matchesKeywords regexp error', e);
      return t.includes(k);
    }
  });
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Export when used as plain scripts
if (typeof window !== 'undefined') {
  window._lf_utils = { normalizeText, matchesKeywords, escapeRegExp };
}
