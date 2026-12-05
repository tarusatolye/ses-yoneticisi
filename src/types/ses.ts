export type ThemeId =
  | "system"
  | "karanlik"
  | "modern"
  | "sage"
  | "ocean"
  | "forest"
  | "sunset"
  | "violet"
  | "sand";

export type LanguageId = "tr" | "en";

export interface AudioDeviceInfo {
  id: string;
  name: string;
  isDefault: boolean;
  isInput: boolean;
}

export interface AudioAppSession {
  id: string;
  name: string;
  processId: number;
  volume: number;
  muted: boolean;
}

export interface EqProfile {
  id: string;
  name: string;
  bands: number[];
}

export interface AudioState {
  masterVolume: number;
  masterMuted: boolean;
  devices: AudioDeviceInfo[];
  inputDevices: AudioDeviceInfo[];
  inputVolume: number;
  inputMuted: boolean;
  sessions: AudioAppSession[];
  equalizerBackend: "EqualizerAPO" | "PipeWire" | "CoreAudio" | "ProfileOnly";
  equalizerAvailable: boolean;
  activeEqProfileId: string;
  eqProfiles: EqProfile[];
}

export interface SesSettings {
  language: LanguageId;
  theme: ThemeId;
  startAtLogin: boolean;
  minimizeToTray: boolean;
  autoUpdateCheck: boolean;
  lastUpdateCheck: number;
}
