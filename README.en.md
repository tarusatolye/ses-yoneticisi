# tarus Ses Yöneticisi

<img src="src-tauri/icons/128x128.png" alt="tarus Ses Yöneticisi icon" width="96">

[🇹🇷 Türkçe](README.md) | 🇬🇧 **English**

[![License: MIT](https://img.shields.io/badge/license-MIT-16a34a?style=flat-square)](LICENSE)
[![Platform: macOS · Windows](https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows-0f172a?style=flat-square)](#)
[![Latest Release](https://img.shields.io/github/v/release/tarusatolye/ses-yoneticisi?style=flat-square&label=release)](https://github.com/tarusatolye/ses-yoneticisi/releases/latest)

**Ses Yöneticisi** (Volume Manager) is a lightweight Tauri 2 desktop app for Windows and macOS. From the system tray it manages the master volume, output device selection, a per-application volume mixer (Windows) and a 10-band equalizer.

<img src="docs/readme/ekran-ana.png" alt="Main window: volume mixer and output device" width="100%">

<img src="docs/readme/ekran-ayarlar.png" alt="Settings: language, theme and tray behavior" width="100%">

## Features

- **Master Volume and Mute:** Via WASAPI on Windows and CoreAudio on macOS.
- **Output Device Selection:** Lists devices and switches the default output.
- **Per-Application Mixer (Windows):** Adjust each application's volume separately. macOS offers no API for this.
- **10-Band Equalizer (Windows):** Works through Equalizer APO; profiles are saved locally.
- **Launch at Login:** On Windows and macOS.
- **Turkish / English Interface:** Themes are chosen in Settings.

| Feature | Windows | macOS |
|---|---|---|
| Master volume and mute | ✓ (WASAPI) | ✓ |
| Output device list and switching | ✓ | ✓ (CoreAudio) |
| Per-application mixer | ✓ | — |
| 10-band equalizer | ✓ (Equalizer APO) | — |
| Launch at login | ✓ | ✓ |

## Installation

Download the file for your operating system from the [Releases](https://github.com/tarusatolye/ses-yoneticisi/releases/latest) page.

- **macOS:** Open the downloaded package and drag the app to *Applications*. If Gatekeeper warns about an unsigned build, right-click the app and choose "Open".
- **Windows:** Run the installer. If SmartScreen warns about an unsigned build, choose "More info → Run anyway". For the equalizer, [Equalizer APO](https://sourceforge.net/projects/equalizerapo/) must be installed separately.

## Command Line

```bash
"Ses Yöneticisi.app/Contents/MacOS/ses-yoneticisi" --probe
```

`--probe` prints the master volume, mute state, equalizer backend and the number of devices and sessions on one line. This app has no `--help` or `--self-test`.

## Build

Requirements: Node.js 20+, Rust (stable), macOS or Windows.

```bash
npm install
npm run tauri build
```

## Notes and Limitations

- The mixer and equalizer exist only on Windows; macOS has neither.
- The system-wide equalizer does not work on Windows without Equalizer APO installed.
- Settings and equalizer profiles are stored only on this computer.

## Releases and Updates

Versions use the `A.B.C` format. New versions are published on the [Releases](https://github.com/tarusatolye/ses-yoneticisi/releases) page. This version has no in-app "Check for Updates"; to update, download and install the new version.

## License

[MIT](LICENSE) © 2026 Tarus. Terms of use and disclaimer: [KULLANIM-SOZLESMESI.md](KULLANIM-SOZLESMESI.md). Equalizer APO is separate software distributed under its own license.
