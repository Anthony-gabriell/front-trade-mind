import { useState, useEffect, useCallback, useRef } from 'react';
import logoAtech from './assets/logo2.png';
import {
  RefreshCw, Clock, Activity, X, Bitcoin, BarChart2, CheckCircle, AlertTriangle,
} from 'lucide-react';

import PriceChart from './components/PriceChart';
import { fetchDailySnapshot } from './services/api';
import {
  formatCurrency,
  formatDateTimeBR,
  formatMarketDateBR,
  sanitizeAnalysisText,
} from './utils/formatters';
import './App.css';

/** @typedef {import('./types/snapshot').DailyMarketSnapshot} DailyMarketSnapshot */
/** @typedef {import('./types/snapshot').AssetAnalysis} AssetAnalysis */
/** @typedef {import('./types/snapshot').MarketType} MarketType */
/** @typedef {import('./types/snapshot').VolumeProfile} VolumeProfile */
/** @typedef {import('./types/snapshot').VolatilityLevel} VolatilityLevel */

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * @param {AssetAnalysis} asset
 * @returns {boolean}
 */
function isCryptoAsset(asset) {
  if (asset.market) return asset.market === 'CRYPTO';
  return asset.symbol.endsWith('USDT') || asset.symbol.endsWith('BUSD');
}

/**
 * @param {AssetAnalysis} asset
 * @returns {string}
 */
function getDisplaySymbol(asset) {
  return asset.displaySymbol || asset.symbol.replace('USDT', '').replace('BUSD', '');
}

function rsiLabel(rsi) {
  const v = Number(rsi);
  if (v < 30) return 'Sobrevendido';
  if (v > 70) return 'Sobrecomprado';
  return 'Neutro';
}

function rsiColor(rsi) {
  const v = Number(rsi);
  if (v < 30) return '#4A7856';
  if (v > 70) return '#EF4444';
  return '#94a3b8';
}

function scoreColor(score) {
  if (score >= 8) return '#4A7856';
  if (score >= 6) return '#EAB308';
  if (score >= 4) return '#F97316';
  return '#EF4444';
}

function scoreLabel(score) {
  if (score >= 8) return 'Forte Compra';
  if (score >= 6) return 'Observar';
  if (score >= 4) return 'Fraco';
  return 'Evitar';
}

/**
 * @param {VolumeProfile | string | undefined} profile
 */
function volumeLabel(profile) {
  if (!profile) return '—';
  const map = {
    HIGH: 'Alto',
    AVERAGE: 'Médio',
    LOW: 'Baixo',
  };
  return map[profile.toUpperCase()] ?? profile;
}

/**
 * @param {VolatilityLevel | string | undefined} level
 */
function volatilityLabel(level) {
  if (!level) return '—';
  const map = {
    HIGH: 'Alta',
    NORMAL: 'Normal',
    LOW: 'Baixa',
  };
  return map[level.toUpperCase()] ?? level;
}

function actionColor(plan) {
  if (!plan) return '#94a3b8';
  if (plan.startsWith('ENTER:'))       return '#4A7856';
  if (plan.startsWith('WAIT:'))        return '#EAB308';
  if (plan.startsWith('REDUCE RISK:')) return '#F97316';
  if (plan.startsWith('STAY OUT:'))    return '#EF4444';
  if (plan.startsWith('ENTER'))        return '#4A7856';
  if (plan.startsWith('WAIT'))         return '#EAB308';
  if (plan.startsWith('REDUCE'))       return '#F97316';
  return '#EF4444';
}

// ── RadialScore ───────────────────────────────────────────────────────────────

function RadialScore({ score, size = 60 }) {
  const r     = size / 2 - 6;
  const cx    = size / 2;
  const cy    = size / 2;
  const circ  = 2 * Math.PI * r;
  const fill  = Math.min(Math.max(Number(score) || 0, 0) / 10, 1) * circ;
  const color = scoreColor(score);

  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="5" />
      <circle
        cx={cx} cy={cy} r={r}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeDasharray={`${fill} ${circ - fill}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ filter: `drop-shadow(0 0 5px ${color}90)` }}
      />
      <text
        x={cx} y={cy}
        textAnchor="middle" dominantBaseline="middle"
        fill="white" fontSize={size * 0.22} fontWeight="700"
        fontFamily="-apple-system, BlinkMacSystemFont, sans-serif"
      >
        {Number(score).toFixed(1)}
      </text>
    </svg>
  );
}

// ── OpportunityCard ───────────────────────────────────────────────────────────

function OpportunityCard({ asset, generatedAt, onClick, featured = false }) {
  const crypto = isCryptoAsset(asset);
  const color  = scoreColor(asset.opportunityScore);

  return (
    <div
      onClick={onClick}
      className={`${featured ? 'glass-card-featured' : 'glass-card'} cursor-pointer rounded-xl p-4 hover:scale-[1.02] hover:shadow-xl`}
      style={featured ? { borderColor: `${color}60` } : {}}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span className="truncate text-base font-bold text-white">
              {getDisplaySymbol(asset)}
            </span>
            <span
              className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
              style={crypto
                ? { background: 'rgba(99,102,241,0.15)', color: '#a5b4fc' }
                : { background: 'rgba(74,120,86,0.15)',  color: '#86efac' }}
            >
              {crypto ? 'CRYPTO' : 'B3'}
            </span>
          </div>

          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs font-semibold" style={{ color }}>
              {scoreLabel(asset.opportunityScore)}
            </span>
            {asset.currentPrice != null && (
              <span className="tabular-nums text-[11px] text-slate-300">
                {formatCurrency(asset.currentPrice, asset.currency)}
              </span>
            )}
          </div>

          <div className="mb-2 flex items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wide text-slate-500">RSI</span>
            <span className="tabular-nums text-sm font-bold" style={{ color: rsiColor(asset.rsi) }}>
              {Number(asset.rsi).toFixed(1)}
            </span>
            <span className="text-[10px]" style={{ color: rsiColor(asset.rsi) }}>
              {rsiLabel(asset.rsi)}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {asset.volumeProfile && (
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] text-slate-400">
                Vol: {volumeLabel(asset.volumeProfile)}
              </span>
            )}
            {asset.volatilityLevel && (
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] text-slate-400">
                Volat: {volatilityLabel(asset.volatilityLevel)}
              </span>
            )}
          </div>

          {asset.summary && (
            <p className={`mt-2 text-[11px] leading-relaxed text-slate-400 ${featured ? '' : 'line-clamp-2'}`}>
              {sanitizeAnalysisText(asset.summary)}
            </p>
          )}
        </div>

        <RadialScore score={asset.opportunityScore} size={featured ? 72 : 58} />
      </div>

      {generatedAt && (
        <div className="mt-3 flex items-center gap-1 border-t border-white/5 pt-2">
          <Clock className="h-2.5 w-2.5 text-slate-600" />
          <span className="text-[9px] text-slate-500">{formatDateTimeBR(generatedAt)}</span>
        </div>
      )}
    </div>
  );
}

// ── FilterToggle ──────────────────────────────────────────────────────────────

function FilterToggle({ filter, onChange, counts }) {
  const opts = [
    { key: 'ALL',    label: 'Todos',  count: counts.all,    icon: null },
    { key: 'CRYPTO', label: 'CRYPTO', count: counts.crypto, icon: <Bitcoin   className="h-3 w-3" /> },
    { key: 'B3',     label: 'B3',     count: counts.b3,     icon: <BarChart2 className="h-3 w-3" /> },
  ];

  return (
    <div role="tablist" aria-label="Filtrar por mercado" className="flex items-center gap-1 rounded-xl bg-white/5 p-1">
      {opts.map(opt => (
        <button
          key={opt.key}
          role="tab"
          aria-selected={filter === opt.key}
          onClick={() => onChange(opt.key)}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all"
          style={filter === opt.key
            ? { background: '#4A7856', color: '#fff' }
            : { color: '#94a3b8' }}
        >
          {opt.icon}
          {opt.label}
          {opt.count > 0 && (
            <span
              className="rounded-full px-1.5 text-[9px] tabular-nums"
              style={{ background: 'rgba(255,255,255,0.12)' }}
            >
              {opt.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// ── MetricCard ────────────────────────────────────────────────────────────────

function MetricCard({ label, value, sub, subColor }) {
  return (
    <div className="glass-card rounded-lg px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 tabular-nums text-base font-semibold text-white">{value}</p>
      {sub && <p className="mt-0.5 text-[10px]" style={{ color: subColor ?? '#64748b' }}>{sub}</p>}
    </div>
  );
}

// ── AnalysisModal ─────────────────────────────────────────────────────────────

function AnalysisModal({ asset, onClose }) {
  const crypto = isCryptoAsset(asset);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Diagnóstico de ${getDisplaySymbol(asset)}`}
        className="glass-card relative w-full max-w-2xl overflow-hidden rounded-2xl"
        style={{ maxHeight: '88vh', overflowY: 'auto' }}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-[#1c1c1c]/90 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">{getDisplaySymbol(asset)}</h3>
                <span
                  className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase"
                  style={crypto
                    ? { background: 'rgba(99,102,241,0.15)', color: '#a5b4fc' }
                    : { background: 'rgba(74,120,86,0.15)',  color: '#86efac' }}
                >
                  {crypto ? 'CRYPTO' : 'B3'}
                </span>
                {asset.symbol !== getDisplaySymbol(asset) && (
                  <span className="text-[10px] text-slate-500">{asset.symbol}</span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                {asset.currentPrice != null && (
                  <span className="tabular-nums font-medium text-slate-200">
                    {formatCurrency(asset.currentPrice, asset.currency)}
                  </span>
                )}
                {asset.high24h != null && asset.low24h != null && (
                  <span className="tabular-nums text-[10px] text-slate-500">
                    24h: {formatCurrency(asset.low24h, asset.currency)} – {formatCurrency(asset.high24h, asset.currency)}
                  </span>
                )}
              </div>
            </div>
            <RadialScore score={asset.opportunityScore} size={44} />
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar diagnóstico"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MetricCard
              label="RSI (14)"
              value={Number(asset.rsi).toFixed(1)}
              sub={rsiLabel(asset.rsi)}
              subColor={rsiColor(asset.rsi)}
            />
            <MetricCard label="Volume" value={volumeLabel(asset.volumeProfile)} />
            <MetricCard label="Volatilidade" value={volatilityLabel(asset.volatilityLevel)} />
            <MetricCard
              label="Risco/Retorno"
              value={`${asset.riskRewardRatio != null ? Number(asset.riskRewardRatio).toFixed(2) : '—'}:1`}
            />
          </div>

          <PriceChart
            symbol={getDisplaySymbol(asset)}
            market={asset.market}
            currency={asset.currency}
            data={asset.priceSeries}
            annotations={asset.annotations}
            height={230}
          />

          <div className="glass-card rounded-xl p-4">
            <div className="mb-3 flex items-center gap-2">
              <div
                className="flex h-5 w-5 items-center justify-center rounded-full"
                style={{ background: 'rgba(74,120,86,0.2)' }}
              >
                <span className="text-[9px] font-bold text-green-400">TM</span>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Diagnóstico Diário
              </span>
            </div>

            {asset.signals?.length > 0 && (
              <div className="mb-3 space-y-1.5">
                {asset.signals.map((signal, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-yellow-400" />
                    <p className="text-xs text-yellow-300/80">{sanitizeAnalysisText(signal)}</p>
                  </div>
                ))}
              </div>
            )}

            <p className="mb-3 text-xs leading-relaxed text-slate-300">{sanitizeAnalysisText(asset.summary)}</p>

            {asset.actionPlan && (
              <div className="rounded-lg border border-white/5 bg-black/20 p-3">
                <div className="mb-1.5 flex items-center gap-1.5">
                  <CheckCircle className="h-3 w-3 text-slate-500" />
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                    Plano de Ação
                  </span>
                </div>
                <p
                  className="text-xs font-medium leading-relaxed"
                  style={{ color: actionColor(asset.actionPlan) }}
                >
                  {sanitizeAnalysisText(asset.actionPlan)}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── OpportunitiesModal ────────────────────────────────────────────────────────

function CompactOpportunityCard({ asset, rank, onSelect }) {
  const crypto = isCryptoAsset(asset);
  const color  = scoreColor(asset.opportunityScore);

  return (
    <button
      type="button"
      onClick={() => onSelect(asset)}
      className="glass-card w-full rounded-xl p-3.5 text-left transition-all hover:scale-[1.01] hover:border-white/20 hover:shadow-lg focus:outline-none focus:ring-1 focus:ring-green-500/60"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span className="tabular-nums text-[10px] font-bold text-slate-500">
              #{rank}
            </span>
            <span className="truncate text-sm font-bold text-white">
              {getDisplaySymbol(asset)}
            </span>
            <span
              className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
              style={crypto
                ? { background: 'rgba(99,102,241,0.15)', color: '#a5b4fc' }
                : { background: 'rgba(74,120,86,0.15)',  color: '#86efac' }}
            >
              {crypto ? 'CRYPTO' : 'B3'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
            <span className="font-semibold" style={{ color }}>
              {scoreLabel(asset.opportunityScore)}
            </span>
            {asset.currentPrice != null && (
              <span className="tabular-nums text-slate-300">
                {formatCurrency(asset.currentPrice, asset.currency)}
              </span>
            )}
            <span className="tabular-nums text-[10px]" style={{ color: rsiColor(asset.rsi) }}>
              RSI {Number(asset.rsi).toFixed(1)}
            </span>
          </div>

          {asset.summary && (
            <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
              {sanitizeAnalysisText(asset.summary)}
            </p>
          )}
        </div>

        <RadialScore score={asset.opportunityScore} size={46} />
      </div>
    </button>
  );
}

function OpportunitiesModal({ top5B3, top5Crypto, loading, onSelectAsset, onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Top 10 Oportunidades do Dia"
        className="glass-card relative w-full max-w-4xl overflow-hidden rounded-2xl"
        style={{ maxHeight: '88vh', overflowY: 'auto' }}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-[#1c1c1c]/95 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <Activity className="h-4 w-4 text-green-400" />
            <div>
              <h3 className="text-base font-bold text-white">Top 10 Oportunidades</h3>
              <p className="text-[11px] text-slate-400">
                5 melhores Ações B3 e 5 melhores Criptomoedas pelo maior score. Clique para ver o diagnóstico completo.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar oportunidades"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {loading && top5B3.length === 0 && top5Crypto.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center" role="status">
              <div
                className="mb-3 h-7 w-7 animate-spin rounded-full border-2 border-t-transparent"
                style={{ borderColor: '#4A7856', borderTopColor: 'transparent' }}
              />
              <p className="text-xs text-slate-500">Carregando oportunidades...</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <section aria-label="Top 5 Ações B3">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart2 className="h-4 w-4 text-green-400" />
                    <h4 className="text-xs font-bold uppercase tracking-widest text-green-300">
                      Top 5 Ações B3
                    </h4>
                  </div>
                  <span className="text-[10px] tabular-nums text-slate-500">
                    {top5B3.length} ativos
                  </span>
                </div>
                {top5B3.length === 0 ? (
                  <p className="rounded-xl border border-white/5 bg-white/[0.02] p-4 text-center text-xs text-slate-500">
                    Nenhuma ação B3 disponível no momento.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {top5B3.map((asset, index) => (
                      <CompactOpportunityCard
                        key={asset.symbol}
                        asset={asset}
                        rank={index + 1}
                        onSelect={onSelectAsset}
                      />
                    ))}
                  </div>
                )}
              </section>

              <section aria-label="Top 5 Cripto">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bitcoin className="h-4 w-4 text-indigo-400" />
                    <h4 className="text-xs font-bold uppercase tracking-widest text-indigo-300">
                      Top 5 Cripto
                    </h4>
                  </div>
                  <span className="text-[10px] tabular-nums text-slate-500">
                    {top5Crypto.length} ativos
                  </span>
                </div>
                {top5Crypto.length === 0 ? (
                  <p className="rounded-xl border border-white/5 bg-white/[0.02] p-4 text-center text-xs text-slate-500">
                    Nenhuma criptomoeda disponível no momento.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {top5Crypto.map((asset, index) => (
                      <CompactOpportunityCard
                        key={asset.symbol}
                        asset={asset}
                        rank={index + 1}
                        onSelect={onSelectAsset}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const [snapshot, setSnapshot]                   = useState(/** @type {DailyMarketSnapshot | null} */ (null));
  const [filter, setFilter]                       = useState(/** @type {'ALL' | MarketType} */ ('ALL'));
  const [selectedAsset, setSelected]              = useState(/** @type {AssetAnalysis | null} */ (null));
  const [showOpportunities, setShowOpportunities] = useState(false);
  const [loading, setLoading]                     = useState(true);
  const [error, setError]                         = useState(/** @type {string | null} */ (null));
  const abortControllerRef                        = useRef(null);

  const loadSnapshot = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const data = await fetchDailySnapshot({ signal: controller.signal });
      setSnapshot(data);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      setError(
        err?.message ||
          'Não foi possível carregar o relatório diário de mercado. Tente novamente em instantes.'
      );
    } finally {
      if (abortControllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSnapshot();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadSnapshot]);

  const assets        = snapshot?.assets ?? [];
  const generatedAt   = snapshot?.generatedAt ?? null;
  const cryptoAssets  = assets.filter(isCryptoAsset);
  const b3Assets      = assets.filter(a => !isCryptoAsset(a));
  const filtered      = filter === 'CRYPTO' ? cryptoAssets : filter === 'B3' ? b3Assets : assets;
  const top3          = assets.slice(0, 3);
  const top5B3        = [...b3Assets]
    .sort((a, b) => (Number(b.opportunityScore) || 0) - (Number(a.opportunityScore) || 0))
    .slice(0, 5);
  const top5Crypto    = [...cryptoAssets]
    .sort((a, b) => (Number(b.opportunityScore) || 0) - (Number(a.opportunityScore) || 0))
    .slice(0, 5);
  const counts        = { all: assets.length, crypto: cryptoAssets.length, b3: b3Assets.length };

  const handleSelectFromOpportunities = (asset) => {
    setShowOpportunities(false);
    setSelected(asset);
  };

  return (
    <div className="min-h-screen font-sans text-slate-100 antialiased" style={{ background: '#121212' }}>
      <section className="relative flex h-[55vh] w-full flex-col overflow-hidden bg-black">
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          className="absolute inset-0 z-0 h-full w-full object-cover opacity-60"
        >
          <source src={require('./assets/neural_trade_mind.mp4')} type="video/mp4" />
        </video>

        <div className="absolute inset-0 z-[1] bg-gradient-to-b from-black/30 via-transparent to-[#121212]" />

        <header className="relative z-10 flex w-full items-center justify-between px-8 py-5">
          <div className="flex items-center">
            <div className="flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.07] px-3.5 py-1.5 shadow-[0_0_15px_rgba(255,255,255,0.05)] backdrop-blur-md">
              <img
                src={logoAtech}
                alt="By Thony Logo"
                className="h-5 w-auto brightness-[2.5] contrast-125"
              />
              <span className="text-[10px] font-medium italic leading-none tracking-[0.4em] text-white opacity-90">
                Code Thony
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-6">
            {generatedAt && (
              <div className="hidden flex-col items-end opacity-80 sm:flex">
                <span className="text-[9px] uppercase tracking-tighter text-green-400">
                  Relatório Diário{snapshot?.marketDate ? ` · ${formatMarketDateBR(snapshot.marketDate)}` : ''}
                </span>
                <span className="tabular-nums text-[10px] text-slate-300">
                  {formatDateTimeBR(generatedAt)}
                </span>
              </div>
            )}
            <button
              onClick={loadSnapshot}
              disabled={loading}
              title="Recarregar relatório diário"
              aria-label="Recarregar relatório diário"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-green-500/20 bg-green-500/10 text-green-400 transition-all hover:bg-green-500/30 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </nav>
        </header>

        <div className="relative z-10 -mt-12 flex flex-1 flex-col items-center justify-center px-5 text-center">
          <div className="flex flex-col items-center">
            <h1 className="text-5xl font-black uppercase italic leading-none tracking-[0.2em] text-white drop-shadow-2xl md:text-6xl">
              TRADE MIND
            </h1>
            <span className="mt-3 text-[10px] font-bold uppercase tracking-[0.6em] text-green-400/80">
              Inteligência de Mercado
            </span>

            <div className="mt-12 flex flex-wrap justify-center gap-4">
              <button
                onClick={() => setShowOpportunities(true)}
                className="rounded-sm bg-green-600 px-10 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-white shadow-2xl shadow-green-900/40 transition-all hover:bg-green-500"
              >
                Ver Oportunidades
              </button>
              {top3[0] && (
                <button
                  onClick={() => setSelected(top3[0])}
                  className="rounded-sm border border-white/10 bg-white/[0.03] px-10 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-white backdrop-blur-lg transition-all hover:border-white/30"
                >
                  Destaque do Dia ({getDisplaySymbol(top3[0])})
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl space-y-8 px-5 py-8">
        {loading && assets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center" role="status">
            <div
              className="mb-3 h-7 w-7 animate-spin rounded-full border-2 border-t-transparent"
              style={{ borderColor: '#4A7856', borderTopColor: 'transparent' }}
            />
            <p className="text-xs text-slate-500">Carregando análise diária de mercado...</p>
          </div>
        ) : error && assets.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-center" role="alert">
            <AlertTriangle className="h-7 w-7 text-yellow-500" />
            <p className="max-w-md text-sm text-slate-400">{error}</p>
            <button
              onClick={loadSnapshot}
              className="rounded-lg bg-green-600/80 px-4 py-2 text-xs font-semibold text-white hover:bg-green-600"
            >
              Tentar novamente
            </button>
          </div>
        ) : (
          <>
            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-xs text-yellow-200"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-yellow-400" />
                  <span>{error}</span>
                </div>
                <button
                  onClick={loadSnapshot}
                  disabled={loading}
                  className="rounded-lg bg-yellow-500/20 px-3 py-1.5 font-semibold text-yellow-200 hover:bg-yellow-500/30 disabled:opacity-50"
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {top3.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-green-400" />
                  <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                    Top 3 Oportunidades
                  </h2>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  {top3.map(asset => (
                    <OpportunityCard
                      key={asset.symbol}
                      asset={asset}
                      generatedAt={generatedAt}
                      featured
                      onClick={() => setSelected(asset)}
                    />
                  ))}
                </div>
              </section>
            )}

            <section>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <FilterToggle
                  filter={filter}
                  onChange={setFilter}
                  counts={counts}
                />
                {assets.length > 0 && (
                  <span className="text-[11px] text-slate-500">
                    {filtered.length} ativo{filtered.length !== 1 ? 's' : ''}
                  </span>
                )}
              </div>

              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <Activity className="mb-3 h-8 w-8 text-slate-700" />
                  <p className="text-sm text-slate-500">Nenhum ativo encontrado neste filtro.</p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filtered.map(asset => (
                    <OpportunityCard
                      key={asset.symbol}
                      asset={asset}
                      generatedAt={generatedAt}
                      onClick={() => setSelected(asset)}
                    />
                  ))}
                </div>
              )}
            </section>

            {assets.length > 0 && (
              <div className="flex flex-wrap items-center gap-4 pt-2 text-[10px]">
                <span className="text-slate-600">Legenda:</span>
                {[
                  { color: '#4A7856', label: '≥8 Forte Compra' },
                  { color: '#EAB308', label: '≥6 Observar' },
                  { color: '#F97316', label: '≥4 Fraco' },
                  { color: '#EF4444', label: '<4 Evitar' },
                ].map(item => (
                  <span key={item.label} style={{ color: item.color }}>{item.label}</span>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {showOpportunities && (
        <OpportunitiesModal
          top5B3={top5B3}
          top5Crypto={top5Crypto}
          loading={loading}
          onSelectAsset={handleSelectFromOpportunities}
          onClose={() => setShowOpportunities(false)}
        />
      )}

      {selectedAsset && (
        <AnalysisModal asset={selectedAsset} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
