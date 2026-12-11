import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { formatCurrency, formatCompactCurrency } from '../utils/formatters';

/** @typedef {import('../types/snapshot').PricePoint} PricePoint */
/** @typedef {import('../types/snapshot').PriceAnnotation} PriceAnnotation */
/** @typedef {import('../types/snapshot').CurrencyType} CurrencyType */
/** @typedef {import('../types/snapshot').MarketType} MarketType */

// ── Palette ───────────────────────────────────────────────────────────────────

const COLORS = {
  grid:       '#1e293b',
  axis:       '#475569',
  line:       '#818cf8',
  lineGlow:   '#6366f1',
  border:     '#1e293b',
  resistance: '#f87171',
  support:    '#34d399',
  breakout:   '#fbbf24',
  muted:      '#64748b',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDateLabel(rawDate) {
  if (!rawDate) return '';
  const parts = String(rawDate).split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return String(rawDate);
}

/**
 * Normalizes snapshot priceSeries points into Recharts-ready objects.
 * @param {PricePoint[]} data
 */
function normalizeData(data) {
  if (!Array.isArray(data) || data.length === 0) return [];
  return data
    .map((point) => {
      if (Array.isArray(point)) {
        return {
          time: new Date(point[0]).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
          price: parseFloat(point[4]),
        };
      }
      return {
        time: formatDateLabel(point.date ?? point.time),
        price: Number(point.close ?? point.price),
      };
    })
    .filter((p) => Number.isFinite(p.price) && p.price > 0);
}

function levelColor(type, explicitColor) {
  if (typeof explicitColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(explicitColor.trim())) {
    return explicitColor.trim();
  }
  if (type === 'RESISTANCE') return COLORS.resistance;
  if (type === 'SUPPORT')    return COLORS.support;
  return COLORS.breakout;
}

function priceRange(points, levels) {
  if (points.length === 0) return [0, 1];
  const values = [
    ...points.map((p) => p.price),
    ...levels.map((l) => l.value).filter(Number.isFinite),
  ];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min) * 0.08 || max * 0.02;
  return [Math.max(0, min - pad), max + pad];
}

function PriceDelta({ data }) {
  if (data.length < 2) return null;
  const first = data[0].price;
  const last  = data[data.length - 1].price;
  const pct   = ((last - first) / first) * 100;
  const up    = pct >= 0;

  return (
    <span className={`flex items-center gap-0.5 text-xs font-semibold ${up ? 'text-emerald-400' : 'text-red-400'}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? '+' : ''}{pct.toFixed(2)}%
    </span>
  );
}

function CustomTooltip({ active, payload, label, currency }) {
  if (!active || !payload?.length) return null;
  const price = payload[0]?.value;
  return (
    <div
      className="rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-2 shadow-xl backdrop-blur-sm"
      style={{ minWidth: 120 }}
    >
      <p className="mb-1 text-[10px] text-slate-500">{label}</p>
      <p className="text-sm font-bold text-slate-100">{formatCurrency(price, currency)}</p>
    </div>
  );
}

function LevelLabel({ viewBox, label, color }) {
  if (!viewBox) return null;
  const { x, y, width } = viewBox;
  const boxWidth = Math.min(148, Math.max(76, label.length * 5.8));
  return (
    <g>
      <rect
        x={x + width - boxWidth - 2}
        y={y - 10}
        width={boxWidth}
        height={16}
        rx={3}
        fill={`${color}22`}
        stroke={`${color}55`}
        strokeWidth={1}
      />
      <text
        x={x + width - 6}
        y={y + 2}
        textAnchor="end"
        fill={color}
        fontSize={9}
        fontWeight={600}
        fontFamily="monospace"
      >
        {label}
      </text>
    </g>
  );
}

function EmptyChart({ symbol }) {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center">
        <Minus className="mx-auto mb-2 h-6 w-6 text-slate-700" />
        <p className="text-xs text-slate-500">
          {symbol ? `Sem série histórica disponível para ${symbol}` : 'Selecione um ativo para ver o gráfico'}
        </p>
      </div>
    </div>
  );
}

/**
 * @param {{
 *   symbol?: string,
 *   market?: MarketType,
 *   currency?: CurrencyType,
 *   data?: PricePoint[],
 *   annotations?: PriceAnnotation[],
 *   height?: number
 * }} props
 */
export default function PriceChart({
  symbol,
  market,
  currency = 'USD',
  data = [],
  annotations = [],
  height = 230,
}) {
  const points = normalizeData(data);
  const levels = (annotations ?? [])
    .map((a) => ({
      type: a.type,
      value: parseFloat(a.priceLevel ?? a.value),
      label: a.label,
      color: levelColor(a.type, a.color),
    }))
    .filter((l) => Number.isFinite(l.value) && l.value > 0);

  const [yMin, yMax] = priceRange(points, levels);
  const lastPrice = points.length > 0 ? points[points.length - 1].price : null;
  const periodUnit = market === 'CRYPTO' ? 'dias' : 'pregões';

  return (
    <div
      className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
      style={{ height }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-3.5 w-3.5 text-indigo-400" />
          <span className="text-xs font-semibold text-slate-200">
            {symbol ?? 'Histórico de Preços'}
          </span>
          {points.length > 0 && (
            <span className="text-[10px] text-slate-500">
              Diário · {points.length} {periodUnit}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {lastPrice != null && (
            <span className="tabular-nums text-xs font-bold text-slate-100">
              {formatCurrency(lastPrice, currency)}
            </span>
          )}
          {points.length > 1 && <PriceDelta data={points} />}
        </div>
      </div>

      {/* Chart body */}
      <div className="relative flex-1">
        {points.length === 0 ? (
          <EmptyChart symbol={symbol} />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 10, right: 12, bottom: 4, left: 4 }}>
              <CartesianGrid strokeDasharray="3 4" stroke={COLORS.grid} vertical={false} />
              <XAxis
                dataKey="time"
                tick={{ fill: COLORS.axis, fontSize: 9, fontFamily: 'monospace' }}
                tickLine={false}
                axisLine={{ stroke: COLORS.grid }}
                interval="preserveStartEnd"
                minTickGap={36}
              />
              <YAxis
                domain={[yMin, yMax]}
                tick={{ fill: COLORS.axis, fontSize: 9, fontFamily: 'monospace' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatCompactCurrency(v, currency)}
                width={72}
              />
              <Tooltip
                content={<CustomTooltip currency={currency} />}
                cursor={{ stroke: COLORS.muted, strokeWidth: 1, strokeDasharray: '4 2' }}
              />
              {levels.map((lvl, i) => (
                <ReferenceLine
                  key={i}
                  y={lvl.value}
                  stroke={lvl.color}
                  strokeWidth={1}
                  strokeDasharray={lvl.type === 'BREAKOUT' ? '6 3' : '4 3'}
                  label={(props) => (
                    <LevelLabel
                      viewBox={props.viewBox}
                      label={lvl.label}
                      color={lvl.color}
                    />
                  )}
                />
              ))}
              <Line
                type="monotone"
                dataKey="price"
                stroke={COLORS.line}
                strokeWidth={2}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: COLORS.lineGlow,
                  stroke: '#0f172a',
                  strokeWidth: 2,
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Level legend */}
      {levels.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-800 px-4 py-1.5">
          {levels.map((lvl, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span
                className="inline-block h-px w-4"
                style={{ backgroundColor: lvl.color, borderTop: `2px dashed ${lvl.color}` }}
              />
              <span className="text-[10px] font-medium" style={{ color: lvl.color }}>
                {lvl.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
