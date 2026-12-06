import React, { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getAudioState, getConfigPath, getSettings, isTauriRuntime, onEvent, updateSettings } from "./api/tauri";
import { AnaPencere } from "./components/AnaPencere";
import { Popup } from "./components/Popup";
import { applyTheme } from "./theme";
import { checkForUpdate, gunGectiMi } from "./updater";
import type { AudioState, SesSettings } from "./types/ses";

/** "main" = tepsi açılır penceresi (popup); "pencere" = tam kip ana pencere (EQ, Ayarlar, Hakkında). */
function windowLabel(): string {
  if (isTauriRuntime()) return getCurrentWindow().label;
  const v = new URLSearchParams(window.location.search).get("view");
  return v === "pencere" || v === "settings" ? "pencere" : "main";
}

export const App: React.FC = () => {
  const [settings, setSettings] = useState<SesSettings | null>(null);
  const [audio, setAudio] = useState<AudioState | null>(null);
  const [yeniSurum, setYeniSurum] = useState<string | null>(null);
  const [ayarDosyasi, setAyarDosyasi] = useState("");
  const settingsRef = useRef<SesSettings | null>(null);
  settingsRef.current = settings;
  const surukleme = useRef(false);
  const label = windowLabel();
  const popup = label === "main";

  const yukle = useCallback(() => {
    void getSettings().then(setSettings);
    if (!surukleme.current) void getAudioState().then(setAudio);
  }, []);

  useEffect(() => {
    yukle();
    void getConfigPath().then(setAyarDosyasi);
    const un: Array<() => void> = [];
    // Ayar/EQ değişimi (öteki pencereden) ve popup'ın açılışı: yeniden oku
    for (const ad of ["config-changed", "popup-shown"]) void onEvent(ad, yukle).then((u) => un.push(u));
    window.addEventListener("focus", yukle);
    // Açık popup: oturumlar kendiliğinden değişir (uygulama sesi açıp kapatır)
    const aralik = popup ? window.setInterval(() => document.hasFocus() && yukle(), 3000) : undefined;
    return () => {
      un.forEach((u) => u());
      window.removeEventListener("focus", yukle);
      if (aralik) window.clearInterval(aralik);
    };
  }, [yukle, popup]);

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
    document.body.classList.toggle("is-popup", popup);
  }, [settings?.language, popup]);

  // Otomatik güncelleme denetimi: yalnız açılır pencerede (her zaman yüklü); açılışta ve günde bir.
  // Hata sessizce yutulur (elle denetim Hakkında'dadır).
  const auto = settings?.autoUpdateCheck;
  useEffect(() => {
    if (!popup || !auto || !isTauriRuntime()) return;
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
  }, [popup, auto]);

  if (!settings || !audio) return null;

  const kaydet = (next: SesSettings) => {
    setSettings(next);
    void updateSettings(next).then(setSettings);
  };

  return popup ? (
    <Popup settings={settings} audio={audio} onAudioChange={setAudio} yeniSurum={yeniSurum} surukleme={surukleme} />
  ) : (
    <AnaPencere settings={settings} audio={audio} onAudioChange={setAudio} onKaydet={kaydet} ayarDosyasi={ayarDosyasi} />
  );
};
