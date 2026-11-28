import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";

// ── Cards (Реквизиты) ─────────────────────────────────────────────────────

export interface Rekvizit {
  id: number;
  type: "card" | "sbp" | "mobile" | "collection" | "card_tj" | "card_uz" | "card_kz" | "card_ge" | "card_kg" | "card_am" | "card_ar" | "bt";
  name: string;
  details: string;
  currency: "RUB" | "USDT" | "UZS" | "TJS" | "KZT" | "GEL" | "KGS" | "AMD" | "ARS";
  bank?: string;
  sbpBank?: string;
  collectionBank?: string;
  minAmount: number;
  maxAmount: number;
  dailyLimit: number;
  usedDaily: number;
  minuteLimit: number;
  intervalMin: number;
  intervalMax: number;
  scheduleEnabled: boolean;
  scheduleStart: string;
  scheduleEnd: string;
  isActive: boolean;
  icon: string;
  cardNumber?: string;
  holderName?: string;
  phone?: string;
  collectionId?: string;
  operator?: string;
}

// Демо-данные (будут заменены реальными API)
const defaultCards: Rekvizit[] = [
  {
    id: 1, type: "card", name: "Тинькофф", details: "****4832", currency: "RUB", bank: "Тинькофф",
    minAmount: 100, maxAmount: 150000, dailyLimit: 1000000, usedDaily: 125000,
    minuteLimit: 5, intervalMin: 30, intervalMax: 60, scheduleEnabled: false,
    scheduleStart: "00:00", scheduleEnd: "23:59", isActive: true, icon: "💳",
    cardNumber: "4832", holderName: "IVAN IVANOV",
  },
  {
    id: 2, type: "sbp", name: "СБП • Сбербанк", details: "+7 999 123-45-67", currency: "RUB", sbpBank: "Сбербанк",
    minAmount: 10, maxAmount: 100000, dailyLimit: 500000, usedDaily: 50000,
    minuteLimit: 10, intervalMin: 15, intervalMax: 30, scheduleEnabled: false,
    scheduleStart: "00:00", scheduleEnd: "23:59", isActive: true, icon: "🔵",
    phone: "+7 999 123-45-67",
  },
  {
    id: 3, type: "collection", name: "Сбор • Сбербанк", details: "Сбор #12345", currency: "RUB", collectionBank: "Сбербанк",
    minAmount: 100, maxAmount: 50000, dailyLimit: 200000, usedDaily: 25000,
    minuteLimit: 20, intervalMin: 10, intervalMax: 20, scheduleEnabled: true,
    scheduleStart: "10:00", scheduleEnd: "20:00", isActive: true, icon: "🎯",
    collectionId: "12345",
  },
  {
    id: 4, type: "bt", name: "Белые треугольники (P2P)", details: "+7 999 888-77-66", currency: "USDT",
    minAmount: 50, maxAmount: 50000, dailyLimit: 100000, usedDaily: 0,
    minuteLimit: 3, intervalMin: 60, intervalMax: 120, scheduleEnabled: false,
    scheduleStart: "00:00", scheduleEnd: "23:59", isActive: true, icon: "🔄",
    phone: "+7 999 888-77-66",
  },
];

// ── Devices ────────────────────────────────────────────────────────────────

export interface Device {
  id: string;
  name: string;
  brand: string;
  model: string;
  lastActive: Date;
  isActive: boolean;
  registeredAt: Date;
  battery?: number;
  network?: string;
}

export type DeviceInput = Pick<Device, "name" | "brand" | "model"> & { deviceId?: string };
type DeviceMode = "loading" | "api" | "demo" | "unavailable";

class DeviceRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function deviceRequest(path = "", options: RequestInit = {}) {
  const response = await fetch(`/api/devices${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", "x-session-token": localStorage.getItem("sessionToken") || "", ...options.headers },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new DeviceRequestError(payload?.error || "Не удалось выполнить действие с терминалом.", response.status);
  if (payload === null) throw new DeviceRequestError("Сервер вернул некорректные данные терминалов.", response.status);
  return payload;
}

// Support the existing API's PostgreSQL field names and its camelCase equivalents.
function normalizeDevice(value: Record<string, any>): Device {
  if (value.id == null) throw new Error("Не удалось прочитать данные терминала.");
  return {
    id: String(value.id), name: String(value.name ?? "Терминал"), brand: String(value.brand ?? ""), model: String(value.model ?? ""),
    lastActive: new Date(value.lastActive ?? value.last_active ?? NaN),
    registeredAt: new Date(value.registeredAt ?? value.created_at ?? NaN),
    isActive: Boolean(value.isActive ?? value.is_online ?? false),
    battery: value.battery == null ? undefined : Number(value.battery),
    network: value.network == null ? undefined : String(value.network),
  };
}

function isExistingLocalPreview(error: unknown) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
    && error instanceof DeviceRequestError && error.status === 404
    && ["Демонстрационный API: маршрут не найден", "Маршрут тестового API не найден"].includes(error.message);
}

const defaultDevices: Device[] = [
  {
    id: "1",
    name: "Samsung A115F",
    brand: "Samsung",
    model: "Galaxy A12",
    lastActive: new Date(Date.now() - 2 * 60 * 1000),
    registeredAt: new Date(2026, 4, 20, 18, 32),
    isActive: true,
    battery: 87,
    network: "Wi-Fi",
  },
  {
    id: "2",
    name: "Xiaomi Pad 5",
    brand: "Xiaomi",
    model: "Pad 5",
    lastActive: new Date(2026, 4, 25, 22, 15),
    registeredAt: new Date(2026, 4, 25, 10, 0),
    isActive: false,
    battery: 12,
    network: "4G",
  },
];

// ── Context ────────────────────────────────────────────────────────────────

interface PlatformCtx {
  cards: Rekvizit[];
  setCards: React.Dispatch<React.SetStateAction<Rekvizit[]>>;
  activeCardCount: number;

  devices: Device[];
  deviceMode: DeviceMode;
  devicesError: string;
  refreshDevices: () => Promise<void>;
  addDevice: (input: DeviceInput) => Promise<void>;
  updateDevice: (id: string, input: DeviceInput) => Promise<void>;
  toggleDevice: (id: string, isActive: boolean) => Promise<void>;
  deleteDevice: (id: string) => Promise<void>;
  activeDeviceCount: number;
  totalDeviceCount: number;
  offlineDeviceCount: number;
}

const Ctx = createContext<PlatformCtx | null>(null);

export function PlatformStoreProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<Rekvizit[]>(defaultCards);
  const [devices, setDevices] = useState<Device[]>([]);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>("loading");
  const [devicesError, setDevicesError] = useState("");
  const deviceModeRef = useRef<DeviceMode>("loading");
  const role = localStorage.getItem("userRole");
  const sessionToken = role === "L1" || role === "trader" ? localStorage.getItem("sessionToken") : null;
  const sessionRef = useRef(sessionToken);
  sessionRef.current = sessionToken;

  const refreshDevices = useCallback(async () => {
    if (!sessionToken || deviceModeRef.current === "demo") return;
    try {
      const payload = await deviceRequest();
      if (sessionRef.current !== sessionToken) return;
      if (!Array.isArray(payload)) throw new Error("Не удалось прочитать список терминалов.");
      setDevices(payload.map(normalizeDevice));
      deviceModeRef.current = "api";
      setDeviceMode("api");
      setDevicesError("");
    } catch (error) {
      if (sessionRef.current !== sessionToken) return;
      if (isExistingLocalPreview(error)) {
        setDevices(defaultDevices.map(device => ({ ...device })));
        deviceModeRef.current = "demo";
        setDeviceMode("demo");
        setDevicesError("");
        return;
      }
      setDevicesError(error instanceof Error ? error.message : "Не удалось загрузить терминалы.");
      if (error instanceof DeviceRequestError && [401, 403].includes(error.status)) setDevices([]);
      deviceModeRef.current = "unavailable";
      setDeviceMode("unavailable");
    }
  }, [sessionToken]);

  useEffect(() => {
    setDevices([]);
    setDevicesError("");
    deviceModeRef.current = sessionToken ? "loading" : "unavailable";
    setDeviceMode(deviceModeRef.current);
    if (!sessionToken) return;
    void refreshDevices();
    const interval = window.setInterval(() => void refreshDevices(), 15000);
    return () => window.clearInterval(interval);
  }, [sessionToken, refreshDevices]);

  const requireAvailableDevices = () => {
    if (deviceMode !== "api" && deviceMode !== "demo") throw new Error("Дождитесь загрузки терминалов или повторите подключение.");
  };

  const addDevice = async (input: DeviceInput) => {
    requireAvailableDevices();
    if (deviceMode === "demo") {
      const now = new Date();
      setDevices(current => [...current, { id: input.deviceId || crypto.randomUUID(), name: input.name, brand: input.brand, model: input.model, registeredAt: now, lastActive: now, isActive: true }]);
      return;
    }
    const device = normalizeDevice(await deviceRequest("", { method: "POST", body: JSON.stringify({ name: input.name, brand: input.brand, model: input.model }) }));
    setDevices(current => [device, ...current.filter(item => item.id !== device.id)]);
  };

  const updateDevice = async (id: string, input: DeviceInput) => {
    requireAvailableDevices();
    // There is no edit endpoint in the current API; never pretend a server edit succeeded.
    if (deviceMode !== "demo") throw new Error("Изменение данных подключённого терминала пока недоступно.");
    setDevices(current => current.map(device => device.id === id ? { ...device, name: input.name, brand: input.brand, model: input.model } : device));
  };

  const toggleDevice = async (id: string, isActive: boolean) => {
    requireAvailableDevices();
    if (deviceMode === "api") await deviceRequest(`/${encodeURIComponent(id)}/toggle`, { method: "PATCH", body: JSON.stringify({ isActive }) });
    setDevices(current => current.map(device => device.id === id ? { ...device, isActive } : device));
  };

  const deleteDevice = async (id: string) => {
    requireAvailableDevices();
    if (deviceMode === "api") await deviceRequest(`/${encodeURIComponent(id)}`, { method: "DELETE" });
    setDevices(current => current.filter(device => device.id !== id));
  };

  const activeCardCount = cards.filter(c => c.isActive).length;
  const activeDeviceCount = devices.filter(d => d.isActive).length;
  const totalDeviceCount = devices.length;
  const offlineDeviceCount = devices.filter(d => !d.isActive).length;

  return (
    <Ctx.Provider value={{
      cards, setCards, activeCardCount,
      devices, deviceMode, devicesError, refreshDevices, addDevice, updateDevice, toggleDevice, deleteDevice,
      activeDeviceCount, totalDeviceCount, offlineDeviceCount,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function usePlatformStore(): PlatformCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlatformStore must be used inside PlatformStoreProvider");
  return ctx;
}
