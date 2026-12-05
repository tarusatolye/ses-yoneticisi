import React, { useEffect, useRef, useState } from "react";
import logoUrl from "./assets/ses-yoneticisi.svg";
import { RefreshCw, Settings, Sliders, Volume2 } from "lucide-react";
import { getAudioState, getSettings, isTauriRuntime, openExternal, openSettings, updateSettings } from "./api/tauri";
import { AyarlarSayfasi, GenelBolumu, GuncellemeKarti, HakkindaBolumu, type UcuncuTaraf, TemaBolumu, AyarSatiri, Anahtar } from "./components/ayarlar";
import { EqPanel } from "./components/EqPanel";
import { MixerPanel } from "./components/MixerPanel";
import { t } from "./i18n";
import { applyTheme, normalizeThemeId } from "./theme";
import { checkForUpdate, downloadAndInstall, gunGectiMi, restart, type UpdateState } from "./updater";
import type { AudioState, SesSettings } from "./types/ses";

const ICON = 16;
const ICON_CIZGI = 2;

type TabId = "mixer" | "eq";

const REPO_URL = "https://github.com/tarusatolye/ses-yoneticisi";
const TERMS_URL = `${REPO_URL}/blob/main/KULLANIM-SOZLESMESI.md`;
const UCUNCU_TARAF: UcuncuTaraf[] = [
  { ad: "Tauri", lisans: "MIT / Apache-2.0", url: "https://github.com/tauri-apps/tauri" },
  { ad: "React", lisans: "MIT", url: "https://github.com/facebook/react" },
  { ad: "lucide-react", lisans: "ISC", url: "https://github.com/lucide-icons/lucide" },
  { ad: "Tailwind CSS", lisans: "MIT", url: "https://github.com/tailwindlabs/tailwindcss" },
  { ad: "serde / serde_json", lisans: "MIT / Apache-2.0", url: "https://github.com/serde-rs/serde" },
  { ad: "windows (Rust)", lisans: "MIT / Apache-2.0", url: "https://github.com/microsoft/windows-rs" }
];
const isSettingsView = new URLSearchParams(window.location.search).get("view") === "settings";

export const App: React.FC = () => {
  const [settings, setSettings] = useState<SesSettings | null>(null);
  const [audio, setAudio] = useState<AudioState | null>(null);
  const [tab, setTab] = useState<TabId>("mixer");
  const [yeniSurum, setYeniSurum] = useState<string | null>(null);
  const [durum, setDurum] = useState<UpdateState>({ kind: "idle" });
  const settingsRef = useRef<SesSettings | null>(null);
  settingsRef.current = settings;

  const loadSettings = () => void getSettings().then(setSettings);
  const loadAll = async () => {
    const [cfg, aud] = await Promise.all([getSettings(), getAudioState()]);
    setSettings(cfg);
    setAudio(aud);
  };

  useEffect(() => {
    void (isSettingsView ? getSettings().then(setSettings) : loadAll());
    // Ayarlar penceresinde yapılan değişiklik (tema/dil) ana pencereye odaklanınca yansır.
    if (!isSettingsView) {
      window.addEventListener("focus", loadSettings);
      return () => window.removeEventListener("focus", loadSettings);
    }
  }, []);

  // Tema: html.theme-<id>; "system" seçiliyse işletim sistemi değişimini izler.
  const theme = settings?.theme;
  useEffect(() => {
    if (!theme) return;
    applyTheme(theme);
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => applyTheme(theme);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    if (settings) document.documentElement.lang = settings.language;
  }, [settings?.language]);

  // Otomatik güncelleme denetimi: yalnız ana pencerede; açılışta ve günde bir, hata sessizce yutulur.
  const auto = settings?.autoUpdateCheck;
  useEffect(() => {
    if (isSettingsView || !auto || !isTauriRuntime()) return;
    const run = () => {
      const cur = settingsRef.current;
      if (!cur || !cur.autoUpdateCheck || !gunGectiMi(cur.lastUpdateCheck)) return;
      void checkForUpdate()
        .then((u) => {
          setYeniSurum(u ? u.version : null);
          return updateSettings({ ...cur, lastUpdateCheck: Date.now() });
        })
        .catch(() => undefined);
    };
    const first = window.setTimeout(run, 5000);
    const every = window.setInterval(run, 60 * 60 * 1000);
    return () => { window.clearTimeout(first); window.clearInterval(every); };
  }, [auto]);

  if (!settings || (!isSettingsView && !audio)) return null;

  const lang = settings.language;
  const save = (next: SesSettings) => {
    setSettings(next);
    void updateSettings(next).then(setSettings);
  };

  const denetle = async () => {
    setDurum({ kind: "checking" });
    try {
      const u = await checkForUpdate();
      save({ ...settings, lastUpdateCheck: Date.now() });
      if (!u) return setDurum({ kind: "none" });
      setDurum({ kind: "downloading", version: u.version, percent: null });
      await downloadAndInstall((percent) => setDurum({ kind: "downloading", version: u.version, percent }));
      setDurum({ kind: "ready", version: u.version });
    } catch (e) {
      console.error(e);
      setDurum({ kind: "error", message: String(e) });
    }
  };

  const logo = <img src={logoUrl} alt="" draggable={false} />;

  if (isSettingsView) {
    return (
      <AyarlarSayfasi
        dil={lang}
        uygulama={t(lang, "appTitle")}
        simge={logo}
        surum={__APP_VERSION__}
        tema={<TemaBolumu dil={lang} tema={normalizeThemeId(settings.theme)} onDegis={(th) => save({ ...settings, theme: th })} />}
        genel={
          <GenelBolumu
            dil={lang}
            onDil={(l) => save({ ...settings, language: l })}
            giristeBaslat={settings.startAtLogin}
            onGiristeBaslat={(v) => save({ ...settings, startAtLogin: v })}
            ek={
              <AyarSatiri etiket={t(lang, "minimizeTrayLabel")} aciklama={t(lang, "minimizeTrayDesc")}>
                <Anahtar
                  acik={settings.minimizeToTray}
                  onDegis={(v) => save({ ...settings, minimizeToTray: v })}
                  etiket={t(lang, "minimizeTrayLabel")}
                />
              </AyarSatiri>
            }
          />
        }
        hakkinda={
          <HakkindaBolumu
            dil={lang}
            uygulama={t(lang, "appTitle")}
            simge={logo}
            surum={__APP_VERSION__}
            aciklama={t(lang, "aboutDesc")}
            depoUrl={REPO_URL}
            sozlesmeUrl={TERMS_URL}
            onBaglanti={(u) => void openExternal(u)}
            ucuncuTaraf={UCUNCU_TARAF}
            guncelleme={
              <GuncellemeKarti
                dil={lang}
                durum={durum}
                otomatik={settings.autoUpdateCheck}
                onOtomatik={(v) => save({ ...settings, autoUpdateCheck: v })}
                onDenetle={() => void denetle()}
                onYenidenBaslat={() => void restart()}
              />
            }
          />
        }
      />
    );
  }

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: "mixer", label: t(lang, "navMixer"), icon: <Volume2 size={ICON} strokeWidth={ICON_CIZGI} /> },
    { id: "eq", label: t(lang, "navEq"), icon: <Sliders size={ICON} strokeWidth={ICON_CIZGI} /> }
  ];

  return (
    <div className="hub-shell">
      <aside className="hub-sidebar">
        <div className="hub-brand">
          <div className="hub-logo-badge">{logo}</div>
          <div className="hub-brand-text">
            {t(lang, "appTitle")}
            <small>{__APP_VERSION__}</small>
          </div>
        </div>

        <nav className="hub-nav">
          {navItems.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`nav-item ${tab === n.id ? "active" : ""}`}
              onClick={() => setTab(n.id)}
            >
              <span className="nav-item-left">
                {n.icon}
                <span>{n.label}</span>
              </span>
            </button>
          ))}
        </nav>

        <button type="button" className="nav-item" onClick={() => void openSettings()}>
          <span className="nav-item-left">
            <Settings size={ICON} strokeWidth={ICON_CIZGI} />
            <span>{t(lang, "navSettings")}</span>
          </span>
        </button>
        <div className="hub-foot">tarus.tr</div>
      </aside>

      <main className="hub-main">
        <header className="hub-topbar">
          <span className="muted">{t(lang, "appSubtitle")}</span>
          {yeniSurum && (
            <button type="button" className="tarus-button tarus-button-primary is-kucuk" onClick={() => void openSettings()}>
              {t(lang, "updateBanner").replace("{v}", yeniSurum)}
            </button>
          )}
          <div className="hub-topbar-actions">
            <button
              type="button"
              className="tarus-button tarus-button-secondary is-kucuk"
              onClick={() => void getAudioState().then(setAudio)}
            >
              <RefreshCw size={ICON} strokeWidth={ICON_CIZGI} />
              <span>{t(lang, "refresh")}</span>
            </button>
          </div>
        </header>

        <div className="hub-content">
          {tab === "mixer" && (
            <MixerPanel
              lang={lang}
              audio={audio!}
              onAudioChange={setAudio}
              onRefresh={() => void getAudioState().then(setAudio)}
            />
          )}
          {tab === "eq" && <EqPanel lang={lang} audio={audio!} onAudioChange={setAudio} />}
        </div>
      </main>
    </div>
  );
};
