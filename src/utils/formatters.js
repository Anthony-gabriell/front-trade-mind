/** @typedef {import('../types/snapshot').CurrencyType} CurrencyType */

/**
 * Formats a price value according to the asset's currency (USD vs BRL),
 * preserving precision for low-priced crypto assets (< 0.01).
 *
 * @param {number | null | undefined} value
 * @param {CurrencyType} [currency='USD']
 * @returns {string}
 */
export function formatCurrency(value, currency = 'USD') {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const num = Number(value);
  const abs = Math.abs(num);
  const isBRL = currency === 'BRL';
  const locale = isBRL ? 'pt-BR' : 'en-US';

  let minimumFractionDigits = 2;
  let maximumFractionDigits = 2;

  if (abs > 0 && abs < 0.01) {
    minimumFractionDigits = 4;
    maximumFractionDigits = 6;
  } else if (abs > 0 && abs < 1) {
    minimumFractionDigits = 2;
    maximumFractionDigits = 4;
  }

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: isBRL ? 'BRL' : 'USD',
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(num);
}

/**
 * Formats compact price labels for chart axes (Y-axis).
 *
 * @param {number | null | undefined} value
 * @param {CurrencyType} [currency='USD']
 * @returns {string}
 */
export function formatCompactCurrency(value, currency = 'USD') {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const num = Number(value);
  const abs = Math.abs(num);
  const isBRL = currency === 'BRL';
  const prefix = isBRL ? 'R$ ' : '$';

  if (abs >= 1000) {
    const formatted = (num / 1000).toLocaleString(isBRL ? 'pt-BR' : 'en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return `${prefix}${formatted}k`;
  }

  return formatCurrency(num, currency);
}

/**
 * Formats an ISO-8601 UTC timestamp (generatedAt) in pt-BR (America/Sao_Paulo).
 *
 * @param {string | null | undefined} isoDate
 * @returns {string | null}
 */
export function formatDateTimeBR(isoDate) {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;

  return parsed.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Formats a YYYY-MM-DD market date string as DD/MM/YYYY without timezone drift.
 *
 * @param {string | null | undefined} marketDate
 * @returns {string | null}
 */
export function formatMarketDateBR(marketDate) {
  if (!marketDate) return null;
  const parts = String(marketDate).split('-');
  if (parts.length !== 3) return String(marketDate);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Formats scan duration in milliseconds into a human-readable string (e.g. "1m 14s" or "12,4s").
 *
 * @param {number | null | undefined} durationMs
 * @returns {string | null}
 */
export function formatDuration(durationMs) {
  if (durationMs == null || !Number.isFinite(Number(durationMs)) || durationMs <= 0) {
    return null;
  }
  const totalSeconds = Number(durationMs) / 1000;
  if (totalSeconds >= 60) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.round(totalSeconds % 60);
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${totalSeconds.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}s`;
}

/**
 * Replaces em-dashes ("—") in analysis copy (summary, actionPlan, signals)
 * with natural punctuation (", "), preventing visual dashes in cards and modals.
 *
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function sanitizeAnalysisText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/^\s*—+\s*/g, '')
    .replace(/\s*—+\s*$/g, '')
    .replace(/([:;,.!?])\s*—+\s*/g, '$1 ')
    .replace(/\s*—+\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
