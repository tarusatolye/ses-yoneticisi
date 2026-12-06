import React from "react";
import { Mic, MicOff, RefreshCw, Speaker, Volume2, VolumeX } from "lucide-react";
import { setDefaultInputDevice, setDefaultOutputDevice, setInputVolume, setMasterVolume, setSessionVolume } from "../api/tauri";
import { t } from "../i18n";
import { BosDurum } from "./ayarlar";
import type { AudioAppSession, AudioDeviceInfo, AudioState, LanguageId } from "../types/ses";

const dolu = (v: number) => ({ "--kaydirici-dolu": `${v}%` }) as React.CSSProperties;

const ICON = 16;
const ICON_CIZGI = 2;

interface Props {
  lang: LanguageId;
  audio: AudioState;
  onAudioChange: React.Dispatch<React.SetStateAction<AudioState | null>>;
  onRefresh: () => void;
}

export const MixerPanel: React.FC<Props> = ({ lang, audio, onAudioChange, onRefresh }) => {
  const handleMaster = (volume: number, muted: boolean) => {
    onAudioChange((prev) => (prev ? { ...prev, masterVolume: volume, masterMuted: muted } : prev));
    void setMasterVolume(volume, muted);
  };

  const handleDeviceSwitch = (deviceId: string) => {
    onAudioChange((prev) =>
      prev
        ? {
            ...prev,
            devices: prev.devices.map((d: AudioDeviceInfo) => ({ ...d, isDefault: d.id === deviceId }))
          }
        : prev
    );
    void setDefaultOutputDevice(deviceId).then(onRefresh);
  };

  const handleInput = (volume: number, muted: boolean) => {
    onAudioChange((prev) => (prev ? { ...prev, inputVolume: volume, inputMuted: muted } : prev));
    void setInputVolume(volume, muted);
  };

  const handleInputDeviceSwitch = (deviceId: string) => {
    onAudioChange((prev) =>
      prev
        ? {
            ...prev,
            inputDevices: prev.inputDevices.map((d: AudioDeviceInfo) => ({ ...d, isDefault: d.id === deviceId }))
          }
        : prev
    );
    void setDefaultInputDevice(deviceId).then(onRefresh);
  };

  // Çıkış listesinde yalnız çıkış cihazları görünür (mikrofon çıkış olarak seçilemez).
  const outputDevices = audio.devices.filter((d) => !d.isInput);

  const handleSession = (sid: string, volume: number, muted: boolean) => {
    onAudioChange((prev) =>
      prev
        ? {
            ...prev,
            sessions: prev.sessions.map((s: AudioAppSession) =>
              s.id === sid ? { ...s, volume, muted } : s
            )
          }
        : prev
    );
    void setSessionVolume(sid, volume, muted);
  };

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row-between">
          <div className="inline-row">
            <button
              type="button"
              className="tarus-icon-button"
              onClick={() => handleMaster(audio.masterVolume, !audio.masterMuted)}
            >
              {audio.masterMuted ? <VolumeX size={ICON} strokeWidth={ICON_CIZGI} /> : <Volume2 size={ICON} strokeWidth={ICON_CIZGI} />}
            </button>
            <strong>{t(lang, "masterVolume")}</strong>
          </div>
          <span className="mono value-strong">
            {audio.masterMuted ? t(lang, "muted") : `${audio.masterVolume}%`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={audio.masterVolume}
          className="tarus-kaydirici"
          style={dolu(audio.masterVolume)}
          onChange={(e) => handleMaster(Number(e.target.value), false)}
        />
      </div>

      <div className="card stack gap-2">
        <div className="row-between">
          <strong className="card-label">{t(lang, "outputDevice")}</strong>
          <button type="button" className="tarus-button tarus-button-secondary is-kucuk" onClick={onRefresh}>
            <RefreshCw size={ICON} strokeWidth={ICON_CIZGI} />
            <span>{t(lang, "refresh")}</span>
          </button>
        </div>
        <div className="stack gap-2">
          {outputDevices.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handleDeviceSwitch(d.id)}
              className={`device-btn ${d.isDefault ? "active" : ""}`}
            >
              <span className="inline-row">
                <Speaker size={ICON} strokeWidth={ICON_CIZGI} className="device-icon" />
                <span>{d.name}</span>
              </span>
              {d.isDefault && <span className="tarus-badge is-success">{t(lang, "active")}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="card stack gap-2">
        <div className="row-between">
          <strong className="card-label">{t(lang, "inputDevice")}</strong>
          <button type="button" className="tarus-button tarus-button-secondary is-kucuk" onClick={onRefresh}>
            <RefreshCw size={ICON} strokeWidth={ICON_CIZGI} />
            <span>{t(lang, "refresh")}</span>
          </button>
        </div>
        <div className="stack gap-2">
          {audio.inputDevices.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handleInputDeviceSwitch(d.id)}
              className={`device-btn ${d.isDefault ? "active" : ""}`}
            >
              <span className="inline-row">
                <Mic size={ICON} strokeWidth={ICON_CIZGI} className="device-icon" />
                <span>{d.name}</span>
              </span>
              {d.isDefault && <span className="tarus-badge is-success">{t(lang, "active")}</span>}
            </button>
          ))}
        </div>
        <div className="row-between">
          <div className="inline-row">
            <button
              type="button"
              className="tarus-icon-button"
              onClick={() => handleInput(audio.inputVolume, !audio.inputMuted)}
            >
              {audio.inputMuted ? <MicOff size={ICON} strokeWidth={ICON_CIZGI} /> : <Mic size={ICON} strokeWidth={ICON_CIZGI} />}
            </button>
            <strong>{t(lang, "micVolume")}</strong>
          </div>
          <span className="mono value-strong">
            {audio.inputMuted ? t(lang, "muted") : `${audio.inputVolume}%`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={audio.inputVolume}
          className="tarus-kaydirici"
          style={dolu(audio.inputVolume)}
          onChange={(e) => handleInput(Number(e.target.value), false)}
        />
      </div>

      <div className="card stack">
        <strong className="card-label">{t(lang, "appMixer")}</strong>
        {audio.sessions.length === 0 ? (
          <BosDurum kompakt simge={Speaker} baslik={t(lang, "noSessionsTitle")} aciklama={t(lang, "noSessions")} />
        ) : (
          audio.sessions.map((s) => (
            <div key={s.id} className="stack gap-1">
              <div className="row-between">
                <div className="inline-row">
                  <button
                    type="button"
                    className="tarus-icon-button is-kucuk"
                    onClick={() => handleSession(s.id, s.volume, !s.muted)}
                  >
                    {s.muted ? <VolumeX size={ICON} strokeWidth={ICON_CIZGI} /> : <Volume2 size={ICON} strokeWidth={ICON_CIZGI} />}
                  </button>
                  <span>{s.name}</span>
                </div>
                <span className="mono muted">
                  {s.muted ? t(lang, "muted") : `${s.volume}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={s.volume}
                className="tarus-kaydirici"
                style={dolu(s.volume)}
                onChange={(e) => handleSession(s.id, Number(e.target.value), false)}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
};
