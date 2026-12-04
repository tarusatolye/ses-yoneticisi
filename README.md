# Ses Yöneticisi

🇹🇷 **Türkçe** | [🇬🇧 English](README.en.md)

[![Sürüm](https://img.shields.io/badge/s%C3%BCr%C3%BCm-0.1.0-2c7be5?style=flat-square)](#)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-0f172a?style=flat-square)](#)
[![Lisans](https://img.shields.io/badge/lisans-MIT-16a34a?style=flat-square)](LICENSE)

**Ses Yöneticisi**, Windows ve macOS için sistem ana sesini, çıkış cihazı seçimini ve (Windows'ta) uygulama bazlı ses mikserini ile **10-bant ekolayzırı** sistem tepsisinden yöneten hafif, Tauri tabanlı masaüstü uygulamasıdır.

## Platform desteği

| Özellik | Windows | macOS |
|---|---|---|
| Ana ses ve sessize alma | ✓ (WASAPI) | ✓ |
| Çıkış cihazı listesi ve değiştirme | ✓ | ✓ (CoreAudio) |
| Uygulama bazlı ses mikseri | ✓ | — (macOS API sunmuyor) |
| 10-bant ekolayzır | ✓ (Equalizer APO) | — |
| Girişte başlat | ✓ | ✓ |

## Derleme ve doğrulama

```bash
npm install
npm run tauri build
```

macOS'ta `src-tauri/target/release/bundle/macos/Ses Yöneticisi.app/Contents/MacOS/ses-yoneticisi --probe` ile cihazlar listelenir.

## Kullanım Sözleşmesi ve Lisans

- [KULLANIM-SOZLESMESI.md](KULLANIM-SOZLESMESI.md)
- [LICENSE](LICENSE)
