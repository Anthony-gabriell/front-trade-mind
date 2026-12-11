import axios from 'axios';

/** @typedef {import('../types/snapshot').DailyMarketSnapshot} DailyMarketSnapshot */

export const DEFAULT_SNAPSHOT_URL =
  'https://pub-453bfae173b04936838e0468955c73f2.r2.dev/latest.json';

export const SNAPSHOT_URL = (
  process.env.REACT_APP_DATA_URL || DEFAULT_SNAPSHOT_URL
).trim();

const http = axios.create({
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

/**
 * Resolves the base origin/directory for historical snapshots from the configured latest.json URL.
 * @param {string} [snapshotUrl]
 * @returns {string}
 */
export function resolveSnapshotBaseUrl(snapshotUrl = SNAPSHOT_URL) {
  return snapshotUrl.replace(/\/latest\.json(?:\?.*)?$/i, '').replace(/\/+$/, '');
}

/**
 * Builds the URL for a historical snapshot by market date (YYYY-MM-DD).
 * Rejects malformed date strings to prevent path manipulation.
 * @param {string} marketDate
 * @returns {string}
 */
export function buildHistoricalSnapshotUrl(marketDate) {
  if (typeof marketDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(marketDate)) {
    throw new Error('Data de snapshot inválida. Utilize o formato YYYY-MM-DD.');
  }
  return `${resolveSnapshotBaseUrl()}/snapshots/${marketDate}.json`;
}

/**
 * Validates that the fetched payload conforms to the DailyMarketSnapshot contract.
 * @param {unknown} data
 * @returns {DailyMarketSnapshot}
 */
function validateSnapshot(data) {
  if (!data || typeof data !== 'object' || !('assets' in data) || !Array.isArray(data.assets)) {
    throw new Error('Formato inválido do snapshot diário de mercado.');
  }

  return /** @type {DailyMarketSnapshot} */ (data);
}

/**
 * Normalizes network / HTTP errors into a user-facing message in Portuguese.
 * @param {unknown} error
 * @returns {Error}
 */
function normalizeFetchError(error) {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') {
      return new Error('Tempo limite excedido ao carregar o snapshot de mercado. Tente novamente.');
    }
    if (error.response) {
      return new Error(
        `Falha ao carregar o snapshot diário (HTTP ${error.response.status}). Tente novamente em instantes.`
      );
    }
    return new Error(
      'Erro de rede ao conectar ao servidor de snapshots. Verifique sua conexão e tente novamente.'
    );
  }
  if (error instanceof Error) {
    return error;
  }
  return new Error('Não foi possível carregar o relatório diário de mercado. Tente novamente em instantes.');
}

/**
 * Fetches the pre-computed daily market snapshot (Crypto + B3) directly from Cloudflare R2.
 * Preserves the backend ordering (opportunityScore DESC, symbol ASC) and uses CORS-simple headers.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<DailyMarketSnapshot>}
 */
export async function fetchDailySnapshot(options = {}) {
  try {
    const { data } = await http.get(SNAPSHOT_URL, {
      signal: options.signal,
    });
    return validateSnapshot(data);
  } catch (error) {
    if (axios.isCancel(error) || error?.name === 'CanceledError') {
      throw error;
    }
    throw normalizeFetchError(error);
  }
}

/**
 * Fetches a historical market snapshot by marketDate (YYYY-MM-DD) from Cloudflare R2.
 *
 * @param {string} marketDate
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<DailyMarketSnapshot>}
 */
export async function fetchSnapshotByDate(marketDate, options = {}) {
  try {
    const { data } = await http.get(buildHistoricalSnapshotUrl(marketDate), {
      signal: options.signal,
    });
    return validateSnapshot(data);
  } catch (error) {
    if (axios.isCancel(error) || error?.name === 'CanceledError') {
      throw error;
    }
    throw normalizeFetchError(error);
  }
}
