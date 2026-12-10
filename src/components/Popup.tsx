import React, { useEffect, useRef, useState } from "react";
import logoUrl from "../assets/ses-yoneticisi.svg";
import { Mic, MicOff, Settings, Speaker, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import { getAudioState, openSettings, resizePopup, setDefaultInputDevice, setDefaultOutputDevice, setInputVolume, setMasterVolume, setSessionVolume } from "../api/tauri";
import { t } from "../i18n";
import { trIcerir } from "../utils/turkce";
import { AyarBolumu, BosDurum, Dugme, Kaydirici, SimgeDugmesi, UygulamaKabugu } from "./ayarlar";
import type { AudioAppSession, AudioDeviceInfo, AudioState, SesSettings } from "../types/ses";

interface Props {
  settings: SesSettings;
  audio: AudioState;
  onAudioChange: React.Dispatch<React.SetStateAction<AudioState | null>>;
  yeniSurum: string | null;
  /** Kaydırıcı sürüklenirken arka plan yenilemesi değerleri geri sıçratmasın. */
  surukleme: React.MutableRefObject<boolean>;
}

/** Aygıt düğmesi: etiket + seçili aygıt adı; basınca liste yukarı açılır (yerleşimi kaydırmaz). */
const AygitDugmesi: React.FC<{
  etiket: string; aygitlar: AudioDeviceInfo[]; onSec: (id: string) => void;
}> = ({ etiket, aygitlar, onSec }) => {
  const [acik, setAcik] = useState(false);
  const kok = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!acik) return;
    const kapat = (e: MouseEvent) => { if (!kok.current?.contains(e.target as Node)) setAcik(false); };
    const tus = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setAcik(false); } };
    document.addEventListener("mousedown", kapat);
    document.addEventListener("keydown", tus);
    return () => { document.removeEventListener("mousedown", kapat); document.removeEventListener("keydown", tus); };
  }, [acik]);
  const secili = aygitlar.find((d) => d.isDefault) ?? aygitlar[0];
  return (
    <span ref={kok} className="pop-aygit">
      <button type="button" className="tarus-ayar-dugme is-ikincil pop-aygit-dugme" aria-haspopup="listbox" aria-expanded={acik}
        disabled={aygitlar.length === 0} onClick={() => setAcik((a) => !a)}>
        <span className="pop-aygit-et">{etiket}</span>
        <span className="pop-aygit-ad">{secili?.name ?? "—"}</span>
      </button>
      {acik && (
        <div className="pop-aygit-menu" role="listbox" aria-label={etiket}>
          {aygitlar.map((d) => (
            <button key={d.id} type="button" role="option" aria-selected={d.id === secili?.id}
              className={d.id === secili?.id ? "is-aktif" : ""} onClick={() => { setAcik(false); onSec(d.id); }}>
              {d.name}
            </button>
          ))}
        </div>
      )}
    </span>
  );
};

/** Tepsi açılır penceresi: ana/mikrofon ses seviyesi + sessiz, uygulama sesleri, EQ profili seçimi. */
export const Popup: React.FC<Props> = ({ settings, audio, onAudioChange, yeniSurum, surukleme }) => {
  const lang = settings.language;
  const kabuk = useRef<HTMLDivElement>(null);
  const [ara, setAra] = useState("");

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

  // Liste, ekranın kullanılabilir yüksekliğine sığacak kadar yüksek olur (üst/alt sabit kısımlara pay bırakılır).
  useEffect(() => {
    const ayarla = () => {
      const maks = Math.max(96, Math.min(7 * 32, window.screen.availHeight - 460));
      kabuk.current?.style.setProperty("--liste-maks", `${maks}px`);
    };
    ayarla();
    window.addEventListener("resize", ayarla);
    return () => window.removeEventListener("resize", ayarla);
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

  const gorunen = audio.sessions.length > 6 && ara ? audio.sessions.filter((s) => trIcerir(s.name, ara)) : audio.sessions;

  return (
    <div ref={kabuk} className="ses-kabuk-kok">
      <UygulamaKabugu
        surum={__APP_VERSION__} kip="kompakt" uygulama={t(lang, "appTitle")} simge={<img src={logoUrl} alt="" draggable={false} />}
        baslikSag={<SimgeDugmesi simge={Settings} etiket={t(lang, "openSettings")} onClick={() => void openSettings()} />}
      >
        <AyarBolumu>
          {satir(t(lang, "masterVolume"), audio.masterMuted ? VolumeX : Volume2, audio.masterVolume, audio.masterMuted,
            () => master(audio.masterVolume, !audio.masterMuted), (v) => master(v, false), true)}
          {satir(t(lang, "micVolume"), audio.inputMuted ? MicOff : Mic, audio.inputVolume, audio.inputMuted,
            () => giris(audio.inputVolume, !audio.inputMuted), (v) => giris(v, false), true)}
          <div className="pop-aygitlar">
            <AygitDugmesi etiket={t(lang, "outputShort")} aygitlar={audio.devices} onSec={cikisSec} />
            <AygitDugmesi etiket={t(lang, "inputShort")} aygitlar={audio.inputDevices} onSec={girisCihazSec} />
          </div>
        </AyarBolumu>

        <AyarBolumu baslik={
          <span className="pop-mix-bas">
            <span>{t(lang, "appMixer")}</span>
            {audio.sessions.length > 0 && <span className="pop-mix-say">{t(lang, "appCount").replace("{n}", String(audio.sessions.length))}</span>}
          </span>
        }>
          {audio.sessions.length === 0 ? (
            <BosDurum kompakt simge={Speaker} baslik={t(lang, "noSessionsTitle")} aciklama={t(lang, "noSessions")} />
          ) : (
            <>
              {audio.sessions.length > 6 && (
                <input type="search" className="pop-ara" value={ara} placeholder={t(lang, "searchApps")}
                  aria-label={t(lang, "searchApps")} onChange={(e) => setAra(e.target.value)} />
              )}
              <div className="pop-liste">
                {gorunen.map((s) => (
                  <div key={s.id} className="pop-uyg">
                    <SimgeDugmesi simge={s.muted ? VolumeX : Volume2} etiket={s.name} onClick={() => oturum(s.id, s.volume, !s.muted)} />
                    <span className="pop-uyg-ad" title={s.name}>{s.name}</span>
                    <Kaydirici min={0} max={100} deger={s.volume} etiket={s.name} onDegis={(v) => oturum(s.id, v, false)} {...surukle} />
                    <span className="pop-value tarus-tabular">{s.muted ? t(lang, "muted") : `${s.volume}%`}</span>
                  </div>
                ))}
                {gorunen.length === 0 && <span className="pop-mix-say">{t(lang, "noMatch")}</span>}
              </div>
            </>
          )}
        </AyarBolumu>

        {yeniSurum && (
          <Dugme onClick={() => void openSettings()}>{t(lang, "updateBanner").replace("{v}", yeniSurum)}</Dugme>
        )}
      </UygulamaKabugu>
    </div>
  );
};
