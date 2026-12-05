import React, { useEffect, useState } from "react";
import { Info, RefreshCw, Settings, Sliders, Volume2 } from "lucide-react";
import { getAudioState, getSettings, openExternal, updateSettings } from "./api/tauri";
import { EqPanel } from "./components/EqPanel";
import { MixerPanel } from "./components/MixerPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { t } from "./i18n";
import { applyTheme } from "./theme";
import type { AudioState, SesSettings } from "./types/ses";

type TabId = "mixer" | "eq" | "settings" | "about";

const REPO_URL = "https://github.com/tarusatolye/ses-yoneticisi";
const TERMS_URL = `${REPO_URL}/blob/main/KULLANIM-SOZLESMESI.md`;

export const App: React.FC = () => {
  const [settings, setSettings] = useState<SesSettings | null>(null);
  const [audio, setAudio] = useState<AudioState | null>(null);
  const [tab, setTab] = useState<TabId>("mixer");

  const loadAll = async () => {
    const [cfg, aud] = await Promise.all([getSettings(), getAudioState()]);
    setSettings(cfg);
    setAudio(aud);
  };

  useEffect(() => {
    void loadAll();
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

  if (!settings || !audio) return null;

  const lang = settings.language;

  const handleSettingsChange = async (next: SesSettings) => {
    const saved = await updateSettings(next);
    setSettings(saved);
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: "mixer", label: t(lang, "navMixer"), icon: <Volume2 size={16} /> },
    { id: "eq", label: t(lang, "navEq"), icon: <Sliders size={16} /> },
    { id: "settings", label: t(lang, "navSettings"), icon: <Settings size={16} /> },
    { id: "about", label: t(lang, "navAbout"), icon: <Info size={16} /> }
  ];

  return (
    <div className="hub-shell">
      <aside className="hub-sidebar">
        <div className="hub-brand">
          <div className="hub-logo-badge">
            <Volume2 size={18} />
          </div>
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

        <div className="hub-foot">tarus.tr</div>
      </aside>

      <main className="hub-main">
        <header className="hub-topbar">
          <span className="muted">{t(lang, "appSubtitle")}</span>
          <div className="hub-topbar-actions">
            <button
              type="button"
              className="tarus-button tarus-button-secondary is-kucuk"
              onClick={() => void getAudioState().then(setAudio)}
            >
              <RefreshCw size={13} />
              <span>{t(lang, "refresh")}</span>
            </button>
          </div>
        </header>

        <div className="hub-content">
          {tab === "mixer" && (
            <MixerPanel
              lang={lang}
              audio={audio}
              onAudioChange={setAudio}
              onRefresh={() => void getAudioState().then(setAudio)}
            />
          )}

          {tab === "eq" && <EqPanel lang={lang} audio={audio} onAudioChange={setAudio} />}

          {tab === "settings" && (
            <SettingsPanel
              lang={lang}
              settings={settings}
              onChange={(next) => void handleSettingsChange(next)}
            />
          )}

          {tab === "about" && (
            <div className="card stack">
              <h2 className="card-title">{t(lang, "appTitle")}</h2>
              <p className="muted">{t(lang, "aboutDesc")}</p>
              <div className="muted">
                {t(lang, "version")}: {__APP_VERSION__}
              </div>
              <div className="muted">{t(lang, "license")}</div>
              <div className="about-links">
                <a className="link mono" href={REPO_URL} onClick={(e) => { e.preventDefault(); void openExternal(REPO_URL); }}>
                  {REPO_URL}
                </a>
                <a className="link" href={TERMS_URL} onClick={(e) => { e.preventDefault(); void openExternal(TERMS_URL); }}>
                  {t(lang, "terms")}
                </a>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
