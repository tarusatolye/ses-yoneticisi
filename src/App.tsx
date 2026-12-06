import React, { useEffect, useRef, useState } from "react";
import logoUrl from "./assets/ses-yoneticisi.svg";
import { RefreshCw, Settings, Sliders, Volume2 } from "lucide-react";
import { getAudioState, getConfigPath, getSettings, isTauriRuntime, openExternal, updateSettings } from "./api/tauri";
import { AyarlarSayfasi, GenelBolumu, GuncellemeKarti, HakkindaBolumu, type UcuncuTaraf, TemaBolumu, AyarSatiri, Anahtar, Dugme, SimgeDugmesi, UygulamaKabugu } from "./components/ayarlar";
import { EqPanel } from "./components/EqPanel";
import { MixerPanel } from "./components/MixerPanel";
import { t } from "./i18n";
import { applyTheme, normalizeThemeId } from "./theme";
import { checkForUpdate, downloadAndInstall, gunGectiMi, restart, type UpdateState } from "./updater";
import type { AudioState, SesSettings } from "./types/ses";

const ICON = 16;
const ICON_CIZGI = 2;

type TabId = "mixer" | "eq" | "settings";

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

export const App: React.FC = () => {
  const [settings, setSettings] = useState<SesSettings | null>(null);
  const [audio, setAudio] = useState<AudioState | null>(null);
  const [tab, setTab] = useState<TabId>("mixer");
  const [yeniSurum, setYeniSurum] = useState<string | null>(null);
  const [durum, setDurum] = useState<UpdateState>({ kind: "idle" });
  const [ayarDosyasi, setAyarDosyasi] = useState("");
  const settingsRef = useRef<SesSettings | null>(null);
  settingsRef.current = settings;

  const loadAll = async () => {
    const [cfg, aud] = await Promise.all([getSettings(), getAudioState()]);
    setSettings(cfg);
    setAudio(aud);
  };

  useEffect(() => {
    void loadAll();
    void getConfigPath().then(setAyarDosyasi);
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

  // Otomatik güncelleme denetimi: açılışta ve günde bir, hata sessizce yutulur.
  const auto = settings?.autoUpdateCheck;
  useEffect(() => {
    if (!auto || !isTauriRuntime()) return;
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

  if (!settings || !audio) return null;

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

  const ayarlar = (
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
          ayarDosyasi={ayarDosyasi}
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

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: "mixer", label: t(lang, "navMixer"), icon: <Volume2 size={ICON} strokeWidth={ICON_CIZGI} /> },
    { id: "eq", label: t(lang, "navEq"), icon: <Sliders size={ICON} strokeWidth={ICON_CIZGI} /> },
    { id: "settings", label: t(lang, "navSettings"), icon: <Settings size={ICON} strokeWidth={ICON_CIZGI} /> }
  ];
  const yenile = () => void getAudioState().then(setAudio);

  return (
    <UygulamaKabugu
      kip="tam"
      uygulama={t(lang, "appTitle")}
      simge={logo}
      baslikSag={
        yeniSurum ? (
          <Dugme gorunum="birincil" onClick={() => setTab("settings")}>
            {t(lang, "updateBanner").replace("{v}", yeniSurum)}
          </Dugme>
        ) : undefined
      }
      arac={<SimgeDugmesi simge={RefreshCw} etiket={t(lang, "refresh")} onClick={yenile} />}
      yan={
        <nav className="yan-menu">
          {navItems.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`nav-item ${tab === n.id ? "active" : ""}`}
              onClick={() => setTab(n.id)}
            >
              {n.icon}
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
      }
      durum={
        <>
          <span>{__APP_VERSION__}</span>
          <a className="durum-baglanti" href="https://tarus.tr" onClick={(e) => { e.preventDefault(); void openExternal("https://tarus.tr"); }}>
            tarus.tr
          </a>
        </>
      }
    >
      {tab === "mixer" && <MixerPanel lang={lang} audio={audio} onAudioChange={setAudio} onRefresh={yenile} />}
      {tab === "eq" && <EqPanel lang={lang} audio={audio} onAudioChange={setAudio} />}
      {tab === "settings" && ayarlar}
    </UygulamaKabugu>
  );
};
