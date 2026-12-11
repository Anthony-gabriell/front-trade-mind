export type MarketType = "CRYPTO" | "B3";
export type CurrencyType = "USD" | "BRL";
export type VolumeProfile = "LOW" | "AVERAGE" | "HIGH";
export type VolatilityLevel = "LOW" | "NORMAL" | "HIGH";
export type AnnotationType = "RESISTANCE" | "SUPPORT" | "BREAKOUT";

export interface SnapshotStats {
  totalAssets: number;
  cryptoCount: number;
  b3Count: number;
  failedSymbols: string[];
  durationMs: number;
}

export interface PriceAnnotation {
  type: AnnotationType;
  priceLevel: number;
  label: string;
  color: string;
}

export interface PricePoint {
  date: string;
  close: number;
}

export interface AssetAnalysis {
  symbol: string;
  displaySymbol: string;
  market: MarketType;
  currency: CurrencyType;
  currentPrice: number;
  high24h: number;
  low24h: number;
  opportunityScore: number;
  rsi: number;
  volumeProfile: VolumeProfile;
  volatilityLevel: VolatilityLevel;
  riskRewardRatio: number;
  signals: string[];
  summary: string;
  actionPlan: string;
  annotations: PriceAnnotation[];
  priceSeries: PricePoint[];
}

export interface DailyMarketSnapshot {
  schemaVersion: number;
  generatedAt: string;
  marketDate: string;
  stats: SnapshotStats;
  assets: AssetAnalysis[];
}
