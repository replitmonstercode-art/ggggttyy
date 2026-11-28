import { useState } from "react";
import { useLocation } from "wouter";
import { Eye, EyeOff, Lock, Key, Smartphone, User } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { auth } from "@/lib/auth";

function getDevice() {
  const storageKey = "atlantic-device-id";
  let id = localStorage.getItem(storageKey);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(storageKey, id);
  }
  const platform = navigator.platform || "Устройство";
  const browser = navigator.userAgent.includes("Firefox") ? "Firefox" : navigator.userAgent.includes("Edg") ? "Edge" : navigator.userAgent.includes("Chrome") ? "Chrome" : "Браузер";
  return { id, name: `${browser} · ${platform}` };
}

export default function Login() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [twoFa, setTwoFa] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [pendingUserId, setPendingUserId] = useState<number | null>(null);
  const [preAuthToken, setPreAuthToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [, setLocation] = useLocation();
  const inputClass = "bg-subtle border-brand/20 text-ink placeholder:text-muted";

  const handleCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login, password, token, device: getDevice() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ошибка входа");

      if (data.requiresTwoFactor) {
        setPendingUserId(data.userId);
        setPreAuthToken(data.preAuthToken);
        setStep("2fa");
        return;
      }

      setLocation(auth.setSession(data.sessionToken, data.role, data.sessionExpiresAt));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFa = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: pendingUserId, code: twoFa, preAuthToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Неверный код 2FA");

      setLocation(auth.setSession(data.sessionToken, data.role, data.sessionExpiresAt));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="atlantic-login-backdrop">
      <div className="atlantic-login-panel">
        <div className="text-center mb-7">
          <BrandLogo variant="login" className="mx-auto" />
          {step === "2fa" && (
            <p className="text-secondary text-sm mt-3">Подтверждение личности</p>
          )}
        </div>

        {step === "credentials" ? (
          <form onSubmit={handleCredentials} className="space-y-4" autoComplete="off">
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="text"
                name="atlantic-login"
                aria-label="Логин или email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Логин или email"
                className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:outline-none focus:border-brand transition-colors ${inputClass}`}
                required
                autoFocus
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type={showPassword ? "text" : "password"}
                name="atlantic-password"
                aria-label="Пароль"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Пароль"
                className={`w-full pl-10 pr-10 py-3 border rounded-lg focus:outline-none focus:border-brand transition-colors ${inputClass}`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-body"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="relative">
              <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="text"
                name="atlantic-access-token"
                aria-label="Токен доступа"
                autoComplete="off"
                spellCheck={false}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Токен доступа"
                className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:outline-none focus:border-brand transition-colors font-mono text-sm ${inputClass}`}
                required
              />
            </div>

            {error && (
              <div className="p-3 bg-subtle border border-line rounded-lg">
                <p className="text-danger text-sm text-center">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-brand text-white font-bold rounded-lg hover:bg-brand-hover transition-all disabled:opacity-50"
            >
              {loading ? "Проверка..." : "Войти"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleTwoFa} className="space-y-4">
            <div className="p-4 bg-subtle border border-brand/30 rounded-lg text-center">
              <Smartphone className="w-8 h-8 text-brand mx-auto mb-2" />
              <p className="text-ink font-medium">Google Authenticator</p>
              <p className="text-secondary text-xs mt-1">Введите 6-значный код из приложения</p>
            </div>

            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Код из приложения-аутентификатора"
              value={twoFa}
              onChange={(e) => setTwoFa(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              maxLength={6}
              className={`w-full px-4 py-3 border rounded-lg text-center text-2xl tracking-widest font-mono focus:outline-none focus:border-brand transition-colors ${inputClass}`}
              required
              autoFocus
            />

            {error && (
              <div className="p-3 bg-subtle border border-line rounded-lg">
                <p className="text-danger text-sm text-center">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || twoFa.length < 6}
              className="w-full py-3 bg-brand text-white font-bold rounded-lg hover:bg-brand-hover transition-all disabled:opacity-50"
            >
              {loading ? "Проверка..." : "Подтвердить"}
            </button>

            <button
              type="button"
              onClick={() => { setStep("credentials"); setError(""); setTwoFa(""); }}
              className="w-full py-2 text-muted hover:text-body text-sm transition-colors"
            >
              ← Назад
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
