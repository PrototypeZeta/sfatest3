'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CURRENCY_RATES, convertToJpy, formatCurrency } from '@/lib/constants';

export interface CurrencyRateItem {
  code: string;
  name: string;
  symbol: string;
  rateToJpy: number;
  isBase: boolean;
  updatedBy?: string | null;
  updatedAt?: string;
}

interface CurrencyContextValue {
  rates: CurrencyRateItem[];
  rateMap: Record<string, number>;
  loading: boolean;
  refreshRates: () => Promise<void>;
  toJpy: (amount: number, currency?: string | null) => number;
  formatJpyEquivalent: (amount: number, currency?: string | null) => string | null;
}

const DEFAULT_ROWS: CurrencyRateItem[] = [
  { code: 'JPY', name: '日本円 (JPY)', symbol: '¥', rateToJpy: 1, isBase: true },
  { code: 'USD', name: '米ドル (USD)', symbol: '$', rateToJpy: 150, isBase: false },
  { code: 'EUR', name: 'ユーロ (EUR)', symbol: '€', rateToJpy: 165, isBase: false },
];

const CurrencyContext = createContext<CurrencyContextValue>({
  rates: DEFAULT_ROWS,
  rateMap: DEFAULT_CURRENCY_RATES,
  loading: false,
  refreshRates: async () => {},
  toJpy: (amount, currency) => convertToJpy(amount, currency, DEFAULT_CURRENCY_RATES),
  formatJpyEquivalent: () => null,
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [rates, setRates] = useState<CurrencyRateItem[]>(DEFAULT_ROWS);
  const [loading, setLoading] = useState(true);

  const refreshRates = useCallback(async () => {
    try {
      const res = await fetch('/api/currencies');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setRates(data);
        }
      }
    } catch {
      // keep default fallback rates
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshRates();
  }, [refreshRates]);

  const rateMap = useMemo(() => {
    const map: Record<string, number> = { ...DEFAULT_CURRENCY_RATES };
    for (const r of rates) {
      map[r.code] = r.rateToJpy;
    }
    map.JPY = 1;
    return map;
  }, [rates]);

  const toJpy = useCallback(
    (amount: number, currency?: string | null) => convertToJpy(amount, currency, rateMap),
    [rateMap]
  );

  const formatJpyEquivalent = useCallback(
    (amount: number, currency?: string | null) => {
      const code = currency || 'JPY';
      if (code === 'JPY') return null;
      return `約 ${formatCurrency(convertToJpy(amount, code, rateMap), 'JPY')}`;
    },
    [rateMap]
  );

  return (
    <CurrencyContext.Provider
      value={{ rates, rateMap, loading, refreshRates, toJpy, formatJpyEquivalent }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
