// ============================================================
// useWalletHistory — carrega a série temporal do saldo da carteira para um ano.
// Reage a mudanças de ano e expõe os pontos mensais para o gráfico de evolução.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import type { WalletHistoryPoint } from '@/types/wallet';
import { walletService } from '@/services/walletService';

interface UseWalletHistoryReturn {
  points   : WalletHistoryPoint[]; // Pontos mensais do ano selecionado
  isLoading: boolean;
  refetch  : () => Promise<void>;
}

export function useWalletHistory(year: number): UseWalletHistoryReturn {
  const [points, setPoints]     = useState<WalletHistoryPoint[]>([]);
  const [isLoading, setLoading] = useState<boolean>(true);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const data = await walletService.getHistory(year);
      setPoints(data);
    } catch {
      setPoints([]);
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  return { points, isLoading, refetch: fetchHistory };
}
