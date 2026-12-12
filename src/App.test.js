import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from './App';
import { fetchDailySnapshot } from './services/api';
import {
  formatCurrency,
  formatMarketDateBR,
  formatDateTimeBR,
  sanitizeAnalysisText,
} from './utils/formatters';

jest.mock('./services/api', () => ({
  DEFAULT_SNAPSHOT_URL: 'https://pub-453bfae173b04936838e0468955c73f2.r2.dev/latest.json',
  SNAPSHOT_URL: 'https://pub-453bfae173b04936838e0468955c73f2.r2.dev/latest.json',
  fetchDailySnapshot: jest.fn(),
}));

const MOCK_SNAPSHOT = {
  schemaVersion: 1,
  generatedAt: '2026-12-11T02:43:58.302906391Z',
  marketDate: '2026-12-10',
  stats: {
    totalAssets: 3,
    cryptoCount: 2,
    b3Count: 1,
    failedSymbols: ['CPLE6'],
    durationMs: 73618,
  },
  assets: [
    {
      symbol: 'PETR4',
      displaySymbol: 'PETR4',
      market: 'B3',
      currency: 'BRL',
      currentPrice: 35.0,
      high24h: 37.5,
      low24h: 34.9,
      opportunityScore: 8.6,
      rsi: 28.5,
      volumeProfile: 'HIGH',
      volatilityLevel: 'NORMAL',
      riskRewardRatio: 3.1,
      signals: ['Breakout Confirmed: High institutional interest'],
      summary: 'Oportunidade de alto valor — tendência confirmada.',
      actionPlan: 'ENTER: R/R de 3.10:1 — justifica exposição.',
      annotations: [
        { type: 'RESISTANCE', priceLevel: 37.5, label: 'Resistência R$ 37.50', color: '#FF4444' },
        { type: 'SUPPORT', priceLevel: 34.9, label: 'Suporte R$ 34.90', color: '#00C851' },
      ],
      priceSeries: [
        { date: '2026-12-09', close: 35.3 },
        { date: '2026-12-10', close: 35.0 },
      ],
    },
    {
      symbol: 'VETUSDT',
      displaySymbol: 'VET',
      market: 'CRYPTO',
      currency: 'USD',
      currentPrice: 0.00394115,
      high24h: 0.00415163,
      low24h: 0.00393185,
      opportunityScore: 8.2,
      rsi: 28.74,
      volumeProfile: 'AVERAGE',
      volatilityLevel: 'NORMAL',
      riskRewardRatio: 3.08,
      signals: [],
      summary: 'Setup alinhado em suporte.',
      actionPlan: 'ENTER: Entrada próxima ao suporte $0.0039.',
      annotations: [
        { type: 'RESISTANCE', priceLevel: 0.00415163, label: 'Resistência $0.0042', color: '#FF4444' },
        { type: 'SUPPORT', priceLevel: 0.00393185, label: 'Suporte $0.0039', color: '#00C851' },
      ],
      priceSeries: [
        { date: '2026-12-09', close: 0.0041 },
        { date: '2026-12-10', close: 0.00394115 },
      ],
    },
    {
      symbol: 'BTCUSDT',
      displaySymbol: 'BTC',
      market: 'CRYPTO',
      currency: 'USD',
      currentPrice: 94200.0,
      high24h: 96000.0,
      low24h: 92000.0,
      opportunityScore: 6.4,
      rsi: 45.0,
      volumeProfile: 'LOW',
      volatilityLevel: 'LOW',
      riskRewardRatio: 1.8,
      signals: [],
      summary: 'Setup parcialmente alinhado.',
      actionPlan: 'WAIT: Score 6.4/10.',
      annotations: [],
      priceSeries: [],
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
});

test('renders brand, discreet top timestamp without metadata bar, sanitizes em-dashes, and opens diagnostic modal', async () => {
  fetchDailySnapshot.mockResolvedValueOnce(MOCK_SNAPSHOT);

  render(<App />);

  // Loading state initially visible
  expect(screen.getByText(/Carregando análise diária de mercado/i)).toBeInTheDocument();

  // Wait for assets to load
  const petrCards = await screen.findAllByText('PETR4');
  expect(petrCards.length).toBeGreaterThan(0);

  // Brand updated to By Thony
  expect(screen.getByText('By Thony')).toBeInTheDocument();
  expect(screen.queryByText(/^Atech$/i)).not.toBeInTheDocument();

  // SnapshotMetaBar removed; discreet header date/time preserved
  expect(screen.queryByLabelText('Resumo da varredura diária')).not.toBeInTheDocument();
  expect(screen.queryByText(/sem dados/i)).not.toBeInTheDocument();
  expect(screen.getByText(/Relatório Diário · 10\/12\/2026/)).toBeInTheDocument();

  // Em-dashes sanitized in card summary
  expect(screen.getAllByText('Oportunidade de alto valor, tendência confirmada.').length).toBeGreaterThan(0);
  expect(screen.queryByText(/Oportunidade de alto valor —/)).not.toBeInTheDocument();

  // Currency formatting for BRL and USD (including sub-cent crypto)
  expect(screen.getAllByText(/R\$\s*35,00/).length).toBeGreaterThan(0);
  expect(screen.getAllByText('$94,200.00').length).toBeGreaterThan(0);
  expect(screen.getAllByText('$0.003941').length).toBeGreaterThan(0);

  // Open B3 diagnostic modal
  fireEvent.click(petrCards[0]);

  const dialog = screen.getByRole('dialog');
  expect(dialog).toBeInTheDocument();
  expect(within(dialog).getByText('Diagnóstico Diário')).toBeInTheDocument();
  expect(within(dialog).getByText('Breakout Confirmed: High institutional interest')).toBeInTheDocument();
  expect(within(dialog).getByText('Oportunidade de alto valor, tendência confirmada.')).toBeInTheDocument();
  expect(within(dialog).getByText('ENTER: R/R de 3.10:1, justifica exposição.')).toBeInTheDocument();
  expect(within(dialog).getByText(/Resistência R\$ 37\.50/)).toBeInTheDocument();
});

test('Ver Oportunidades opens modal with Top 5 B3 and Top 5 Crypto sorted by score and opens AnalysisModal on click', async () => {
  const richSnapshot = {
    ...MOCK_SNAPSHOT,
    assets: [
      ...Array.from({ length: 6 }, (_, i) => ({
        ...MOCK_SNAPSHOT.assets[0],
        symbol: `B3A${i + 1}`,
        displaySymbol: `B3A${i + 1}`,
        opportunityScore: 5 + i * 0.8,
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        ...MOCK_SNAPSHOT.assets[1],
        symbol: `CR${i + 1}USDT`,
        displaySymbol: `CR${i + 1}`,
        opportunityScore: 4 + i * 0.9,
      })),
    ],
  };

  fetchDailySnapshot.mockResolvedValueOnce(richSnapshot);
  render(<App />);

  await screen.findAllByText('B3A6');

  fireEvent.click(screen.getByRole('button', { name: /Ver Oportunidades/i }));

  const oppDialog = screen.getByRole('dialog', { name: /Top 10 Oportunidades do Dia/i });
  expect(oppDialog).toBeInTheDocument();

  const b3Section = within(oppDialog).getByRole('region', { name: /Top 5 Ações B3/i });
  const cryptoSection = within(oppDialog).getByRole('region', { name: /Top 5 Cripto/i });

  // Top 5 B3: B3A6..B3A2 included, lowest B3A1 excluded
  expect(within(b3Section).getAllByRole('button')).toHaveLength(5);
  expect(within(b3Section).getByText('B3A6')).toBeInTheDocument();
  expect(within(b3Section).queryByText('B3A1')).not.toBeInTheDocument();

  // Top 5 Crypto: CR6..CR2 included, lowest CR1 excluded
  expect(within(cryptoSection).getAllByRole('button')).toHaveLength(5);
  expect(within(cryptoSection).getByText('CR6')).toBeInTheDocument();
  expect(within(cryptoSection).queryByText('CR1')).not.toBeInTheDocument();

  // Clicking an asset opens its AnalysisModal
  fireEvent.click(within(cryptoSection).getByText('CR6'));

  const analysisDialog = screen.getByRole('dialog', { name: /Diagnóstico de CR6/i });
  expect(analysisDialog).toBeInTheDocument();
  expect(within(analysisDialog).getByText('Diagnóstico Diário')).toBeInTheDocument();
});

test('filters assets between Todos, CRYPTO, and B3 tabs', async () => {
  fetchDailySnapshot.mockResolvedValueOnce(MOCK_SNAPSHOT);

  render(<App />);
  await screen.findAllByText('PETR4');

  const cryptoTab = screen.getByRole('tab', { name: /CRYPTO/i });
  const b3Tab = screen.getByRole('tab', { name: /B3/i });
  const allTab = screen.getByRole('tab', { name: /Todos/i });

  fireEvent.click(cryptoTab);
  expect(screen.getByText('2 ativos')).toBeInTheDocument();

  fireEvent.click(b3Tab);
  expect(screen.getByText('1 ativo')).toBeInTheDocument();

  fireEvent.click(allTab);
  expect(screen.getByText('3 ativos')).toBeInTheDocument();
});

test('handles network error state and retries successfully on reload click', async () => {
  fetchDailySnapshot
    .mockRejectedValueOnce(new Error('Erro de rede ao conectar ao servidor de snapshots.'))
    .mockResolvedValueOnce(MOCK_SNAPSHOT);

  render(<App />);

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent(/Erro de rede/i);

  fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/i }));

  await waitFor(() => {
    expect(screen.getAllByText('PETR4').length).toBeGreaterThan(0);
  });
  expect(fetchDailySnapshot).toHaveBeenCalledTimes(2);
});

test('formatters handle BRL, USD, micro-prices, dates, and em-dash sanitization accurately', () => {
  expect(formatCurrency(35.0, 'BRL')).toMatch(/R\$\s*35,00/);
  expect(formatCurrency(94200, 'USD')).toBe('$94,200.00');
  expect(formatCurrency(0.00394115, 'USD')).toBe('$0.003941');
  expect(formatMarketDateBR('2026-12-10')).toBe('10/12/2026');
  expect(formatDateTimeBR('2026-12-11T02:43:58Z')).toContain('10/12/2026');
  expect(sanitizeAnalysisText('Setup forte — entrada válida')).toBe('Setup forte, entrada válida');
  expect(sanitizeAnalysisText('RSI 28.5—sobrevendido')).toBe('RSI 28.5, sobrevendido');
  expect(sanitizeAnalysisText('ENTER: — R/R 3:1')).toBe('ENTER: R/R 3:1');
  expect(sanitizeAnalysisText('')).toBe('');
});
