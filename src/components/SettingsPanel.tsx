import React from "react";
import { t } from "../i18n";
import { normalizeThemeId } from "../theme";
import type { LanguageId, SesSettings, ThemeId } from "../types/ses";

// Renk örnekleri CSS'ten okunur (.theme-<id> sınıfındaki --accent); elle hex yazılmaz.
const THEMES: Array<{ id: ThemeId; key: string }> = [
  { id: "system", key: "themeSystem" },
  { id: "karanlik", key: "themeKaranlik" },
  { id: "modern", key: "themeModern" },
  { id: "sage", key: "themeSage" },
  { id: "ocean", key: "themeOcean" },
  { id: "forest", key: "themeForest" },
  { id: "sunset", key: "themeSunset" },
  { id: "violet", key: "themeViolet" },
  { id: "sand", key: "themeSand" }
];

interface Props {
  lang: LanguageId;
  settings: SesSettings;
  onChange: (next: SesSettings) => void;
}

const Switch: React.FC<{ on: boolean; onChange: (v: boolean) => void }> = ({ on, onChange }) => (
  <button type="button" role="switch" aria-checked={on} className={`switch ${on ? "on" : ""}`} onClick={() => onChange(!on)}>
    <span className="switch-knob" />
  </button>
);

export const SettingsPanel: React.FC<Props> = ({ lang, settings, onChange }) => {
  const activeTheme = normalizeThemeId(settings.theme);
  return (
    <div className="stack">
      <div className="card stack">
        <div className="row-between">
          <span>{t(lang, "languageLabel")}</span>
          <select
            className="tarus-input"
            value={settings.language}
            onChange={(e) => onChange({ ...settings, language: e.target.value as LanguageId })}
          >
            <option value="tr">Türkçe</option>
            <option value="en">English</option>
          </select>
        </div>

        <div>
          <div className="mb-2">{t(lang, "themeLabel")}</div>
          <div className="theme-grid">
            {THEMES.map((th) => (
              <button
                key={th.id}
                type="button"
                className={`theme-btn ${activeTheme === th.id ? "active" : ""}`}
                onClick={() => onChange({ ...settings, theme: th.id })}
              >
                <span className={`theme-dot ${th.id === "system" ? "is-sistem" : `theme-${th.id}`}`} />
                {t(lang, th.key)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card stack">
        <div className="row-between">
          <div>
            <div>{t(lang, "startupLabel")}</div>
            <div className="muted">{t(lang, "startupDesc")}</div>
          </div>
          <Switch on={settings.startAtLogin} onChange={(v) => onChange({ ...settings, startAtLogin: v })} />
        </div>

        <div className="row-between">
          <div>
            <div>{t(lang, "minimizeTrayLabel")}</div>
            <div className="muted">{t(lang, "minimizeTrayDesc")}</div>
          </div>
          <Switch on={settings.minimizeToTray} onChange={(v) => onChange({ ...settings, minimizeToTray: v })} />
        </div>
      </div>
    </div>
  );
};
