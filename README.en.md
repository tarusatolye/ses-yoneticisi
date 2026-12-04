# Ses Yöneticisi (Audio Manager)

[🇹🇷 Türkçe](README.md) | 🇬🇧 **English**

[![Version](https://img.shields.io/badge/version-0.1.0-2c7be5?style=flat-square)](#)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-0f172a?style=flat-square)](#)
[![License](https://img.shields.io/badge/license-MIT-16a34a?style=flat-square)](LICENSE)

**Ses Yöneticisi** is a lightweight Tauri desktop app for Windows and macOS that manages master volume, output device selection and (on Windows) a per-app mixer and a 10-band equalizer from the system tray.

## Platform support

| Feature | Windows | macOS |
|---|---|---|
| Master volume and mute | ✓ (WASAPI) | ✓ |
| Output device list and switching | ✓ | ✓ (CoreAudio) |
| Per-app mixer | ✓ | — (no public macOS API) |
| 10-band equalizer | ✓ (Equalizer APO) | — |
| Launch at login | ✓ | ✓ |

## Build

```bash
npm install
npm run tauri build
```

On macOS run `src-tauri/target/release/bundle/macos/Ses Yöneticisi.app/Contents/MacOS/ses-yoneticisi --probe` to list devices.

## Agreement and license

- [KULLANIM-SOZLESMESI.md](KULLANIM-SOZLESMESI.md)
- [LICENSE](LICENSE)
