import React from "react";
import { RotateCcw, Sliders } from "lucide-react";
import { saveEqProfile } from "../api/tauri";
import { t } from "../i18n";
import { AyarBolumu, Dugme, Kaydirici, SecimIzgarasi } from "./ayarlar";
import type { AudioState, EqProfile, LanguageId } from "../types/ses";

const EQ_LABELS = ["31", "62", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"];

const ICON = 16;
const ICON_CIZGI = 2;

interface Props {
  lang: LanguageId;
  audio: AudioState;
  onAudioChange: React.Dispatch<React.SetStateAction<AudioState | null>>;
}

export const EqPanel: React.FC<Props> = ({ lang, audio, onAudioChange }) => {
  const activeProfile: EqProfile =
    audio.eqProfiles.find((p) => p.id === audio.activeEqProfileId) ??
    audio.eqProfiles[0] ?? {
      id: "flat",
      name: "Düz",
      bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    };

  const handleEqBand = (idx: number, val: number) => {
    const nextBands = activeProfile.bands.map((v, i) => (i === idx ? val : v));
    onAudioChange((prev) =>
      prev
        ? {
            ...prev,
            eqProfiles: prev.eqProfiles.map((p) =>
              p.id === activeProfile.id ? { ...p, bands: nextBands } : p
            )
          }
        : prev
    );
    void saveEqProfile(activeProfile.id, nextBands).then(onAudioChange);
  };

  const handleSelectProfile = (id: string) => {
    const p = audio.eqProfiles.find((x) => x.id === id);
    if (p) void saveEqProfile(p.id, p.bands).then(onAudioChange);
  };

  return (
    <AyarBolumu
      baslik={
        <span className="inline-row">
          <Sliders size={ICON} strokeWidth={ICON_CIZGI} className="eq-icon" />
          {t(lang, "equalizer")}
          <span className={`tarus-badge ${audio.equalizerAvailable ? "is-success" : "is-neutral"}`}>
            {audio.equalizerBackend === "ProfileOnly" ? t(lang, "eqProfileOnly") : audio.equalizerBackend}
          </span>
        </span>
      }
      aciklama={audio.equalizerAvailable ? t(lang, "eqConnectedNote") : t(lang, "eqUnavailableNote")}
    >
      <div className="stack">
        <SecimIzgarasi
          sutun={2}
          etiket={t(lang, "equalizer")}
          secenekler={audio.eqProfiles.map((p) => ({ deger: p.id, etiket: p.name }))}
          deger={activeProfile.id}
          onSec={handleSelectProfile}
        />
        <div className="inline-row">
          <Dugme simge={RotateCcw} onClick={() => void saveEqProfile(activeProfile.id, new Array(10).fill(0)).then(onAudioChange)}>
            {t(lang, "eqFlat")}
          </Dugme>
        </div>
        <div className="eq-grid">
          {activeProfile.bands.map((db, idx) => (
            <div key={EQ_LABELS[idx]} className="eq-band">
              <span className="tarus-tabular muted">{db > 0 ? `+${db}` : db}</span>
              <Kaydirici
                min={-12}
                max={12}
                deger={db}
                etiket={`${EQ_LABELS[idx]} Hz`}
                className="eq-slider"
                onDegis={(v) => handleEqBand(idx, v)}
              />
              <span className="tarus-tabular muted">{EQ_LABELS[idx]}</span>
            </div>
          ))}
        </div>
      </div>
    </AyarBolumu>
  );
};
