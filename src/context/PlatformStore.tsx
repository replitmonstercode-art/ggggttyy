import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";

export interface Rekvizit {
  id: number;
  trader_id: number;
  card_number: string;
  holder_name: string;
  bank_name: string;
  method: string;
  currency: string;
  min_amount: number;
  max_amount: number;
  daily_limit: number;
  is_active: boolean;
  created_at: string;
}

export interface Device {
  id: number;
  device_id: string;
  app_version: string;
  battery: number;
  network: string;
  last_seen_at: string;
  is_active: boolean;
}

interface PlatformCtx {
  cards: Rekvizit[];
  devices: Device[];
  loading: boolean;
  error: string | null;
  refreshData: () => Promise<void>;
}

const Ctx = createContext<PlatformCtx | null>(null);

export function PlatformStoreProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<Rekvizit[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    const token = localStorage.getItem("sessionToken");
    if (!token) return;

    setLoading(true);
    setError(null);

    try {
      // Запрашиваем карты
      const cardsRes = await fetch("/api/cards", {
        headers: { "x-session-token": token }
      });
      if (cardsRes.ok) {
        const cardsData = await cardsRes.json();
        setCards(cardsData);
      }

      // Пока у нас нет роута для получения устройств в новом index.ts, 
      // мы просто оставим пустой массив (или добавим позже).
      // setDevices(...);
      
    } catch (err: any) {
      setError(err.message || "Ошибка загрузки данных");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  return (
    <Ctx.Provider value={{ cards, devices, loading, error, refreshData }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePlatformStore(): PlatformCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlatformStore must be used inside PlatformStoreProvider");
  return ctx;
}
