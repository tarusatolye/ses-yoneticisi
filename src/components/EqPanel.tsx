import React from "react";
import { RotateCcw, Sliders } from "lucide-react";
import { saveEqProfile } from "../api/tauri";
import { t } from "../i18n";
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

  const handleSelectProfile = (p: EqProfile) => {
    void saveEqProfile(p.id, p.bands).then(onAudioChange);
  };

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row-between wrap">
          <div className="inline-row">
            <Sliders size={ICON} strokeWidth={ICON_CIZGI} className="eq-icon" />
            <strong className="card-label">{t(lang, "equalizer")}</strong>
            <span className={`tarus-badge ${audio.equalizerAvailable ? "is-success" : "is-neutral"}`}>
              {audio.equalizerBackend === "ProfileOnly" ? t(lang, "eqProfileOnly") : audio.equalizerBackend}
            </span>
          </div>
          <div className="inline-row wrap gap-1">
            {audio.eqProfiles.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`tarus-button is-kucuk ${p.id === activeProfile.id ? "tarus-button-primary" : "tarus-button-secondary"}`}
                onClick={() => handleSelectProfile(p)}
              >
                {p.name}
              </button>
            ))}
            <button
              type="button"
              className="tarus-button tarus-button-secondary is-kucuk"
              onClick={() => void saveEqProfile(activeProfile.id, new Array(10).fill(0)).then(onAudioChange)}
            >
              <RotateCcw size={ICON} strokeWidth={ICON_CIZGI} />
              <span>{t(lang, "eqFlat")}</span>
            </button>
          </div>
        </div>

        <p className={audio.equalizerAvailable ? "note-ok" : "muted"}>
          {audio.equalizerAvailable ? t(lang, "eqConnectedNote") : t(lang, "eqUnavailableNote")}
        </p>

        <div className="eq-grid">
          {activeProfile.bands.map((db, idx) => (
            <div key={EQ_LABELS[idx]} className="eq-band">
              <span className="mono muted">{db > 0 ? `+${db}` : db}</span>
              <input
                type="range"
                min={-12}
                max={12}
                value={db}
                className="eq-slider"
                onChange={(e) => handleEqBand(idx, Number(e.target.value))}
              />
              <span className="mono muted">{EQ_LABELS[idx]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
