import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AudioState, SesSettings } from "../types/ses";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

const FALLBACK_SETTINGS: SesSettings = {
  language: "tr",
  theme: "system",
  startAtLogin: false,
  minimizeToTray: true,
  autoUpdateCheck: true,
  lastUpdateCheck: 0
};

export async function getConfigPath(): Promise<string> {
  if (!isTauriRuntime()) return "(önizleme)";
  return invoke<string>("get_config_path");
}

export async function getSettings(): Promise<SesSettings> {
  if (!isTauriRuntime()) return FALLBACK_SETTINGS;
  return invoke<SesSettings>("get_settings");
}

export async function updateSettings(settings: SesSettings): Promise<SesSettings> {
  if (!isTauriRuntime()) return settings;
  return invoke<SesSettings>("update_settings", { settings });
}

export async function getAudioState(): Promise<AudioState> {
  if (!isTauriRuntime()) {
    return {
      masterVolume: 64,
      masterMuted: false,
      devices: [{ id: "default", name: "Hoparlör (Realtek Audio)", isDefault: true, isInput: false }],
      inputDevices: [{ id: "mic", name: "Mikrofon (Realtek Audio)", isDefault: true, isInput: true }],
      inputVolume: 80,
      inputMuted: false,
      sessions: [
        { id: "s1", name: "Spotify", processId: 101, volume: 72, muted: false },
        { id: "s2", name: "Chrome", processId: 102, volume: 40, muted: false },
        { id: "s3", name: "Discord", processId: 103, volume: 0, muted: true }
      ],
      equalizerBackend: "ProfileOnly",
      equalizerAvailable: false,
      activeEqProfileId: "flat",
      eqProfiles: [
        { id: "flat", name: "Düz", bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { id: "bass", name: "Derin Bas", bands: [6, 5, 3, 1, 0, 0, 1, 2, 2, 1] },
        { id: "vocal", name: "Net Vokal", bands: [-2, -1, 0, 2, 4, 4, 3, 1, 0, -1] }
      ]
    };
  }
  return invoke<AudioState>("get_audio_state");
}

export async function setMasterVolume(volume: number, muted: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_master_volume", { volume, muted });
}

export async function setDefaultOutputDevice(deviceId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_default_device", { deviceId });
}

export async function setSessionVolume(sessionId: string, volume: number, muted: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_session_volume", { sessionId, volume, muted });
}

export async function saveEqProfile(profileId: string, bands: number[]): Promise<AudioState> {
  if (!isTauriRuntime()) return getAudioState();
  return invoke<AudioState>("set_eq_profile", { profileId, bands });
}

export async function openExternal(url: string): Promise<void> {
  if (!isTauriRuntime()) {
    window.open(url, "_blank", "noopener");
    return;
  }
  await invoke("open_external", { url });
}

export async function setInputVolume(volume: number, muted: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_input_volume", { volume, muted });
}

export async function setDefaultInputDevice(deviceId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("set_default_input_device", { deviceId });
}

export const resizePopup = (height: number) => isTauriRuntime() ? invoke<void>("resize_popup", { height }) : Promise.resolve();
export const openSettings = () => isTauriRuntime() ? invoke<void>("open_settings") : Promise.resolve();

export async function onEventPayload<T>(name: string, cb: (payload: T) => void): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  return listen<T>(name, (e) => cb(e.payload));
}
export async function onEvent(name: string, cb: () => void): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  return listen(name, cb);
}
