import React, { useEffect, useRef } from "react";
import logoUrl from "../assets/ses-yoneticisi.svg";
import { Mic, MicOff, Settings, Speaker, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { openSettings, resizePopup, saveEqProfile, setInputVolume, setMasterVolume, setSessionVolume } from "../api/tauri";
import { t } from "../i18n";
import { BosDurum, Dugme, SimgeDugmesi, UygulamaKabugu } from "./ayarlar";
import type { AudioAppSession, AudioState, EqProfile, SesSettings } from "../types/ses";

const dolu = (v: number) => ({ "--kaydirici-dolu": `${v}%` }) as React.CSSProperties;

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
    onPointerDown: () => { surukleme.current = true; },
    onPointerUp: () => { surukleme.current = false; }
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
  const profilSec = (p: EqProfile) => void saveEqProfile(p.id, p.bands).then(onAudioChange);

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
      <input
        type="range" min={0} max={100} value={deger} className="tarus-kaydirici" style={dolu(deger)}
        aria-label={ad} onChange={(e) => onDeger(Number(e.target.value))} {...surukle}
      />
    </div>
  );

  return (
    <div ref={kabuk} className="ses-kabuk-kok">
      <UygulamaKabugu
        kip="kompakt" uygulama={t(lang, "appTitle")} simge={<img src={logoUrl} alt="" draggable={false} />} surum=""
        baslikSag={<SimgeDugmesi simge={Settings} etiket={t(lang, "openSettings")} onClick={() => void openSettings()} />}
      >
        <div className="pop-card">
          {satir(t(lang, "masterVolume"), audio.masterMuted ? VolumeX : Volume2, audio.masterVolume, audio.masterMuted,
            () => master(audio.masterVolume, !audio.masterMuted), (v) => master(v, false), true)}
          {satir(t(lang, "micVolume"), audio.inputMuted ? MicOff : Mic, audio.inputVolume, audio.inputMuted,
            () => giris(audio.inputVolume, !audio.inputMuted), (v) => giris(v, false), true)}
        </div>

        <div className="pop-card">
          <div className="pop-modes-head"><span>{t(lang, "appMixer")}</span></div>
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
        </div>

        {audio.eqProfiles.length > 0 && (
          <div className="pop-modes">
            <div className="pop-modes-head"><span>{t(lang, "equalizer")}</span></div>
            <div className="pop-mode-grid">
              {audio.eqProfiles.map((p) => (
                <button
                  key={p.id} type="button"
                  className={`tarus-button tarus-button-secondary${p.id === audio.activeEqProfileId ? " is-aktif" : ""}`}
                  aria-pressed={p.id === audio.activeEqProfileId}
                  onClick={() => profilSec(p)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {yeniSurum && (
          <Dugme onClick={() => void openSettings()}>{t(lang, "updateBanner").replace("{v}", yeniSurum)}</Dugme>
        )}
      </UygulamaKabugu>
    </div>
  );
};
