import type { LanguageId } from "./types/ses";

const TR: Record<string, string> = {
  appTitle: "tSes",
  appSubtitle: "Sistem ses mikseri, çıkış cihazları ve ekolayzır",
  navMixer: "Ses Mikseri",
  openSettings: "Ayarlar",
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
  outputShort: "Çıkış",
  inputShort: "Giriş",
  searchApps: "Uygulama ara",
  appCount: "{n} uygulama",
  noMatch: "Eşleşen uygulama yok",
  muted: "Sessiz",
  active: "Aktif",
  equalizer: "Ekolayzır",
  eqFlat: "Sıfırla",
  eqProfileOnly: "Yalnız Profil",
  eqConnectedNote: "Equalizer APO bağlı — değişiklikler sistem genelinde uygulanır.",
  eqUnavailableNote:
    "Canlı sistem geneli EQ için Windows'ta Equalizer APO (veya Linux'ta PipeWire) gerekir; profiller burada kaydedilir.",
  aboutDesc:
    "Ses Yöneticisi; Windows (WASAPI + Equalizer APO), Linux (PipeWire) ve macOS (CoreAudio) için bağımsız ses kontrolü ve 10-bant ekolayzır uygulamasıdır.",
  repository: "Kaynak Kodu"
};

const EN: Record<string, string> = {
  appTitle: "tSes",
  appSubtitle: "System audio mixer, output switching, and equalizer",
  navMixer: "Audio Mixer",
  openSettings: "Settings",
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
  outputShort: "Output",
  inputShort: "Input",
  searchApps: "Search apps",
  appCount: "{n} apps",
  noMatch: "No matching app",
  muted: "Muted",
  active: "Active",
  equalizer: "Equalizer",
  eqFlat: "Reset",
  eqProfileOnly: "Profile Only",
  eqConnectedNote: "Equalizer APO linked — changes apply system-wide.",
  eqUnavailableNote:
    "System-wide EQ requires Equalizer APO on Windows (or PipeWire on Linux); profiles are persisted locally.",
  aboutDesc:
    "Ses Yöneticisi is a standalone cross-platform audio mixer, playback switcher, and 10-band equalizer built for Tarus.",
  repository: "Source Code"
};

export function t(lang: LanguageId, key: string): string {
  const dict = lang === "en" ? EN : TR;
  return dict[key] ?? key;
}
