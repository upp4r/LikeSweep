// Shared by the popup and the content script.

const LIKES_URL = 'https://www.instagram.com/your_activity/interactions/likes/';

const DEFAULT_BEFORE = '2026-01-01';

// A real calendar day written as YYYY-MM-DD.
function isDay(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text || '')) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// Settings come from user input / storage, so always clamp them into safe ranges.
// The 1-second delay floor keeps the extension from ever firing actions back-to-back.
function normalizeSettings(raw = {}) {
  const num = (v, fallback) => (v === '' || v == null || !Number.isFinite(Number(v)) ? fallback : Number(v));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const batchSize = clamp(Math.round(num(raw.batchSize, 20)), 1, 100);
  const minDelay = clamp(num(raw.minDelay, 3), 1, 600);
  const maxDelay = clamp(num(raw.maxDelay, 8), minDelay, 600);
  const maxPerRun = Math.max(0, Math.round(num(raw.maxPerRun, 0))); // 0 = no limit
  // Only likes given before this day (YYYY-MM-DD) are removed. '' = no date limit. Never saved yet = the default.
  const before = raw.before === undefined ? DEFAULT_BEFORE : isDay(raw.before) ? raw.before : '';
  return { batchSize, minDelay, maxDelay, maxPerRun, before };
}
