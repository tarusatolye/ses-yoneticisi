import React, { useEffect, useRef } from "react";
import logoUrl from "../assets/ses-yoneticisi.svg";
import { Mic, MicOff, Settings, Speaker, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { getAudioState, openSettings, resizePopup, saveEqProfile, setDefaultInputDevice, setDefaultOutputDevice, setInputVolume, setMasterVolume, setSessionVolume } from "../api/tauri";
import { t } from "../i18n";
import { AyarBolumu, BosDurum, Dugme, Kaydirici, Secim, SecimIzgarasi, SimgeDugmesi, UygulamaKabugu } from "./ayarlar";
import type { AudioAppSession, AudioState, EqProfile, SesSettings } from "../types/ses";

interface Props {
  settings: SesSettings;
  audio: AudioState;
  onAudioChange: React.Dispatch<React.SetStateAction<AudioState | null>>;
  yeniSurum: string | null;
  /** Kaydırıcı sürüklenirken arka plan yenilemesi değerleri geri sıçratmasın. */
  surukleme: React.MutableRefObject<boolean>;
}

/** Tepsi açılır penceresi: ana/mikrofon ses seviyesi + sessiz, uygulama sesleri, EQ profili seçimi. */
export const Popup: React.FC<Props> = ({ settings, audio, onAudioChange, yeniSurum, surukleme }) => {
  const lang = settings.language;
  const kabuk = useRef<HTMLDivElement>(null);

  // İçeriğe göre pencere boyutu
  useEffect(() => {
    const el = kabuk.current;
    if (!el) return;
    const gonder = () => void resizePopup(Math.ceil(el.getBoundingClientRect().height));
    const ro = new ResizeObserver(gonder);
    ro.observe(el);
    gonder();
    return () => ro.disconnect();
  }, []);

  const surukle = {
    onBasla: () => { surukleme.current = true; },
    onBitir: () => { surukleme.current = false; }
  };

  const master = (volume: number, muted: boolean) => {
    onAudioChange((p) => (p ? { ...p, masterVolume: volume, masterMuted: muted } : p));
    void setMasterVolume(volume, muted);
  };
  const giris = (volume: number, muted: boolean) => {
    onAudioChange((p) => (p ? { ...p, inputVolume: volume, inputMuted: muted } : p));
    void setInputVolume(volume, muted);
  };
  const oturum = (id: string, volume: number, muted: boolean) => {
    onAudioChange((p) =>
      p ? { ...p, sessions: p.sessions.map((s: AudioAppSession) => (s.id === id ? { ...s, volume, muted } : s)) } : p
    );
    void setSessionVolume(id, volume, muted);
  };
  const profilSec = (id: string) => {
    const p = audio.eqProfiles.find((x: EqProfile) => x.id === id);
    if (p) void saveEqProfile(p.id, p.bands).then(onAudioChange);
  };
  const cikisSec = (id: string) => {
    onAudioChange((p) => (p ? { ...p, devices: p.devices.map((d) => ({ ...d, isDefault: d.id === id })) } : p));
    void setDefaultOutputDevice(id).then(() => getAudioState().then(onAudioChange));
  };
  const girisCihazSec = (id: string) => {
    onAudioChange((p) => (p ? { ...p, inputDevices: p.inputDevices.map((d) => ({ ...d, isDefault: d.id === id })) } : p));
    void setDefaultInputDevice(id).then(() => getAudioState().then(onAudioChange));
  };

  const satir = (
    ad: string, simge: LucideIcon, deger: number, sessiz: boolean,
    onSessiz: () => void, onDeger: (v: number) => void, vurgu = false
  ) => (
    <div className="pop-row">
      <div className="pop-row-head">
        <span className={`pop-title${vurgu ? "" : " is-ince"}`}>
          <SimgeDugmesi simge={simge} etiket={ad} onClick={onSessiz} />
          {ad}
        </span>
        <span className="pop-value tarus-tabular">{sessiz ? t(lang, "muted") : `${deger}%`}</span>
      </div>
      <Kaydirici
        min={0} max={100} deger={deger} etiket={ad}
        onDegis={onDeger} {...surukle}
      />
    </div>
  );

  return (
    <div ref={kabuk} className="ses-kabuk-kok">
      <UygulamaKabugu
        surum={__APP_VERSION__} kip="kompakt" uygulama={t(lang, "appTitle")} simge={<img src={logoUrl} alt="" draggable={false} />}
        baslikSag={<SimgeDugmesi simge={Settings} etiket={t(lang, "openSettings")} onClick={() => void openSettings()} />}
      >
        <AyarBolumu>
          {satir(t(lang, "masterVolume"), audio.masterMuted ? VolumeX : Volume2, audio.masterVolume, audio.masterMuted,
            () => master(audio.masterVolume, !audio.masterMuted), (v) => master(v, false), true)}
          {audio.devices.length > 0 && (
            <div className="pop-row">
              <div className="pop-row-head">
                <span className="pop-title is-ince">{t(lang, "outputDevice")}</span>
              </div>
              <Secim
                etiket={t(lang, "outputDevice")}
                deger={audio.devices.find((d) => d.isDefault)?.id ?? audio.devices[0].id}
                secenekler={audio.devices.map((d) => ({ value: d.id, label: d.name }))}
                onDegis={cikisSec}
              />
            </div>
          )}
          {satir(t(lang, "micVolume"), audio.inputMuted ? MicOff : Mic, audio.inputVolume, audio.inputMuted,
            () => giris(audio.inputVolume, !audio.inputMuted), (v) => giris(v, false), true)}
          {audio.inputDevices.length > 0 && (
            <div className="pop-row">
              <div className="pop-row-head">
                <span className="pop-title is-ince">{t(lang, "inputDevice")}</span>
              </div>
              <Secim
                etiket={t(lang, "inputDevice")}
                deger={audio.inputDevices.find((d) => d.isDefault)?.id ?? audio.inputDevices[0].id}
                secenekler={audio.inputDevices.map((d) => ({ value: d.id, label: d.name }))}
                onDegis={girisCihazSec}
              />
            </div>
          )}
        </AyarBolumu>

        <AyarBolumu baslik={t(lang, "appMixer")}>
          {audio.sessions.length === 0 ? (
            <BosDurum kompakt simge={Speaker} baslik={t(lang, "noSessionsTitle")} aciklama={t(lang, "noSessions")} />
          ) : (
            audio.sessions.map((s) =>
              <React.Fragment key={s.id}>
                {satir(s.name, s.muted ? VolumeX : Volume2, s.volume, s.muted, () => oturum(s.id, s.volume, !s.muted),
                  (v) => oturum(s.id, v, false))}
              </React.Fragment>
            )
          )}
        </AyarBolumu>

        {audio.eqProfiles.length > 0 && (
          <div className="pop-modes">
            <div className="pop-modes-head"><span>{t(lang, "equalizer")}</span></div>
            <SecimIzgarasi
              sutun={2}
              etiket={t(lang, "equalizer")}
              secenekler={audio.eqProfiles.map((p) => ({ deger: p.id, etiket: p.name }))}
              deger={audio.activeEqProfileId}
              onSec={profilSec}
            />
          </div>
        )}

        {yeniSurum && (
          <Dugme onClick={() => void openSettings()}>{t(lang, "updateBanner").replace("{v}", yeniSurum)}</Dugme>
        )}
      </UygulamaKabugu>
    </div>
  );
};
