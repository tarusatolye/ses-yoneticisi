import type { LanguageId } from "./types/ses";

const TR: Record<string, string> = {
  appTitle: "Ses Yöneticisi",
  appSubtitle: "Sistem ses mikseri, çıkış cihazları ve 10-bant ekolayzır",
  navMixer: "Ses Mikseri",
  navEq: "10-Bant EQ",
  navSettings: "Ayarlar",
  navAbout: "Hakkında",
  masterVolume: "Ana Ses",
  outputDevice: "Çıkış Cihazı",
  appMixer: "Uygulama Sesleri",
  noSessions: "Şu anda aktif uygulama ses oturumu bulunmuyor.",
  refresh: "Yenile",
  muted: "Sessiz",
  active: "Aktif",
  equalizer: "10-Bant Ekolayzır",
  eqFlat: "Sıfırla",
  eqConnectedNote: "Equalizer APO bağlı — değişiklikler sistem genelinde uygulanır.",
  eqUnavailableNote:
    "Canlı sistem geneli EQ için Windows'ta Equalizer APO (veya Linux'ta PipeWire) gerekir; profiller burada kaydedilir.",
  themeLabel: "Tema",
  languageLabel: "Dil",
  startupLabel: "Girişte Başlat",
  startupDesc: "Oturum açıldığında Ses Yöneticisi kendiliğinden başlar.",
  minimizeTrayLabel: "Tepsiye Küçült",
  minimizeTrayDesc: "Pencere kapatıldığında uygulama sistem tepsisinde çalışmaya devam eder.",
  themeSystem: "Sistem",
  themeKaranlik: "Karanlık",
  themeModern: "Modern Işık",
  themeSage: "Adaçayı",
  themeOcean: "Okyanus",
  themeForest: "Orman",
  themeSunset: "Günbatımı",
  themeViolet: "Menekşe",
  themeSand: "Kahve",
  aboutDesc:
    "Ses Yöneticisi; Windows (WASAPI + Equalizer APO), Linux (PipeWire) ve macOS (CoreAudio) için bağımsız ses kontrolü ve 10-bant ekolayzır uygulamasıdır.",
  version: "Sürüm",
  license: "Lisans: MIT",
  terms: "Kullanım Sözleşmesi",
  repository: "Kaynak Kodu"
};

const EN: Record<string, string> = {
  appTitle: "Ses Yöneticisi",
  appSubtitle: "System audio mixer, output switching, and 10-band equalizer",
  navMixer: "Audio Mixer",
  navEq: "10-Band EQ",
  navSettings: "Settings",
  navAbout: "About",
  masterVolume: "Master Volume",
  outputDevice: "Output Device",
  appMixer: "Application Mixer",
  noSessions: "No active application audio sessions found.",
  refresh: "Refresh",
  muted: "Muted",
  active: "Active",
  equalizer: "10-Band Equalizer",
  eqFlat: "Reset",
  eqConnectedNote: "Equalizer APO linked — changes apply system-wide.",
  eqUnavailableNote:
    "System-wide EQ requires Equalizer APO on Windows (or PipeWire on Linux); profiles are persisted locally.",
  themeLabel: "Theme",
  languageLabel: "Language",
  startupLabel: "Start at Login",
  startupDesc: "Ses Yöneticisi starts automatically when you sign in.",
  minimizeTrayLabel: "Minimize to Tray",
  minimizeTrayDesc: "When the window is closed, the app keeps running in the system tray.",
  themeSystem: "System",
  themeKaranlik: "Dark",
  themeModern: "Modern Light",
  themeSage: "Sage",
  themeOcean: "Ocean",
  themeForest: "Forest",
  themeSunset: "Sunset",
  themeViolet: "Violet",
  themeSand: "Coffee",
  aboutDesc:
    "Ses Yöneticisi is a standalone cross-platform audio mixer, playback switcher, and 10-band equalizer built for Tarus.",
  version: "Version",
  license: "License: MIT",
  terms: "Terms of Use",
  repository: "Source Code"
};

export function t(lang: LanguageId, key: string): string {
  const dict = lang === "en" ? EN : TR;
  return dict[key] ?? key;
}
