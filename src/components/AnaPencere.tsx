import React, { useEffect, useState } from "react";
import logoUrl from "../assets/ses-yoneticisi.svg";
import { Sliders } from "lucide-react";
import { onEventPayload, openExternal } from "../api/tauri";
import {
  AyarlarSayfasi, GenelBolumu, GuncellemeKarti, HakkindaSayfasi, TemaBolumu, type UcuncuTaraf, UygulamaKabugu,
  YanMenu, type YanOge, YAN_AYARLAR, YAN_HAKKINDA
} from "./ayarlar";
import { EqPanel } from "./EqPanel";
import { t } from "../i18n";
import { normalizeThemeId } from "../theme";
import { checkForUpdate, downloadAndInstall, restart, type UpdateState } from "../updater";
import type { AudioState, SesSettings } from "../types/ses";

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

const SAYFA_EQ = "eq";

interface Props {
  settings: SesSettings;
  audio: AudioState;
  onAudioChange: React.Dispatch<React.SetStateAction<AudioState | null>>;
  onKaydet: (s: SesSettings) => void;
  ayarDosyasi: string;
}

/** Tam kip ana pencere: yalnız 10 bantlı EQ ayrıntısı, Ayarlar ve Hakkında. Ana arayüz tepsi popup'ıdır. */
export const AnaPencere: React.FC<Props> = ({ settings, audio, onAudioChange, onKaydet, ayarDosyasi }) => {
  const lang = settings.language;
  const [sayfa, setSayfa] = useState<string>(SAYFA_EQ);
  const [durum, setDurum] = useState<UpdateState>({ kind: "idle" });

  // Rust (popup dişlisi, tepsi menüsü, Dock) belirli sayfayı açtırabilir.
  useEffect(() => {
    let un: (() => void) | undefined;
    void onEventPayload<string>("navigate", (id) => { if (typeof id === "string") setSayfa(id); }).then((u) => (un = u));
    return () => un?.();
  }, []);

  const denetle = async () => {
    setDurum({ kind: "checking" });
    try {
      const u = await checkForUpdate();
      onKaydet({ ...settings, lastUpdateCheck: Date.now() });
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
  const ogeler: YanOge[] = [{ id: SAYFA_EQ, ad: t(lang, "navEq"), simge: Sliders }];

  return (
    <UygulamaKabugu
      kip="tam"
      uygulama={t(lang, "appTitle")}
      simge={logo}
      yan={<YanMenu dil={lang} ogeler={ogeler} aktif={sayfa} onSec={setSayfa} />}
      surum={__APP_VERSION__}
      onBaglanti={(u) => void openExternal(u)}
    >
      {sayfa === SAYFA_EQ && <EqPanel lang={lang} audio={audio} onAudioChange={onAudioChange} />}
      {sayfa === YAN_AYARLAR && (
        <AyarlarSayfasi
          dil={lang}
          tema={<TemaBolumu dil={lang} tema={normalizeThemeId(settings.theme)} onDegis={(th) => onKaydet({ ...settings, theme: th })} />}
          genel={
            <GenelBolumu
              dil={lang}
              onDil={(l) => onKaydet({ ...settings, language: l })}
              giristeBaslat={settings.startAtLogin}
              onGiristeBaslat={(v) => onKaydet({ ...settings, startAtLogin: v })}
              ayarDosyasi={ayarDosyasi}
            />
          }
        />
      )}
      {sayfa === YAN_HAKKINDA && (
        <HakkindaSayfasi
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
              onOtomatik={(v) => onKaydet({ ...settings, autoUpdateCheck: v })}
              onDenetle={() => void denetle()}
              onYenidenBaslat={() => void restart()}
            />
          }
        />
      )}
    </UygulamaKabugu>
  );
};
