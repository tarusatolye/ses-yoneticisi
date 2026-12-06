import type { LanguageId } from "./types/ses";

const TR: Record<string, string> = {
  appTitle: "Ses Yöneticisi",
  appSubtitle: "Sistem ses mikseri, çıkış cihazları ve ekolayzır",
  navMixer: "Ses Mikseri",
  navEq: "Ekolayzır",
  navSettings: "Ayarlar",
  updateBanner: "Yeni sürüm: {v}",
  masterVolume: "Ana Ses",
  outputDevice: "Çıkış Cihazı",
  inputDevice: "Giriş Cihazı",
  micVolume: "Mikrofon Sesi",
  appMixer: "Uygulama Sesleri",
  noSessionsTitle: "Etkin Uygulama Yok",
  noSessions: "Şu anda aktif uygulama ses oturumu yok.",
  refresh: "Yenile",
  muted: "Sessiz",
  active: "Aktif",
  equalizer: "Ekolayzır",
  eqFlat: "Sıfırla",
  eqProfileOnly: "Yalnız Profil",
  eqConnectedNote: "Equalizer APO bağlı — değişiklikler sistem genelinde uygulanır.",
  eqUnavailableNote:
    "Canlı sistem geneli EQ için Windows'ta Equalizer APO (veya Linux'ta PipeWire) gerekir; profiller burada kaydedilir.",
  minimizeTrayLabel: "Tepsiye Küçült",
  minimizeTrayDesc: "Pencere kapatıldığında uygulama sistem tepsisinde çalışmaya devam eder.",
  aboutDesc:
    "Ses Yöneticisi; Windows (WASAPI + Equalizer APO), Linux (PipeWire) ve macOS (CoreAudio) için bağımsız ses kontrolü ve 10-bant ekolayzır uygulamasıdır.",
  repository: "Kaynak Kodu"
};

const EN: Record<string, string> = {
  appTitle: "Ses Yöneticisi",
  appSubtitle: "System audio mixer, output switching, and equalizer",
  navMixer: "Audio Mixer",
  navEq: "10-Band EQ",
  navSettings: "Settings",
  updateBanner: "New version: {v}",
  masterVolume: "Master Volume",
  outputDevice: "Output Device",
  inputDevice: "Input Device",
  micVolume: "Microphone Volume",
  appMixer: "Application Mixer",
  noSessionsTitle: "No Active Applications",
  noSessions: "There are no active application audio sessions right now.",
  refresh: "Refresh",
  muted: "Muted",
  active: "Active",
  equalizer: "Equalizer",
  eqFlat: "Reset",
  eqProfileOnly: "Profile Only",
  eqConnectedNote: "Equalizer APO linked — changes apply system-wide.",
  eqUnavailableNote:
    "System-wide EQ requires Equalizer APO on Windows (or PipeWire on Linux); profiles are persisted locally.",
  minimizeTrayLabel: "Minimize to Tray",
  minimizeTrayDesc: "When the window is closed, the app keeps running in the system tray.",
  aboutDesc:
    "Ses Yöneticisi is a standalone cross-platform audio mixer, playback switcher, and 10-band equalizer built for Tarus.",
  repository: "Source Code"
};

export function t(lang: LanguageId, key: string): string {
  const dict = lang === "en" ? EN : TR;
  return dict[key] ?? key;
}
