<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/afis-koyu.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/afis-acik.svg">
  <img alt="tarus Ses Yöneticisi — macOS ve Windows" src="docs/readme/afis-koyu.svg" width="100%">
</picture>

<p align="center">
  <a href="LICENSE"><img alt="Lisans: MIT" src="https://img.shields.io/github/license/tarusatolye/ses-yoneticisi?style=flat-square&color=c8b89a&labelColor=0c0b0a&label=lisans"></a>
  <img alt="Platform: macOS ve Windows" src="https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows-c8b89a?style=flat-square&labelColor=0c0b0a">
  <a href="https://github.com/tarusatolye/ses-yoneticisi/releases/latest"><img alt="Son sürüm" src="https://img.shields.io/github/v/release/tarusatolye/ses-yoneticisi?style=flat-square&color=c8b89a&labelColor=0c0b0a&label=s%C3%BCr%C3%BCm"></a>
</p>

**Ses Yöneticisi**, macOS ve Windows için sistem ana sesini, çıkış cihazını, (Windows'ta) uygulama bazlı ses mikserini ve 10 bantlı ekolayzırı sistem tepsisinden yöneten, Tauri 2 tabanlı hafif bir masaüstü uygulamasıdır.

<table>
  <tr>
    <td width="50%"><img src="docs/readme/ekran-ana.png" alt="Ana pencere: ses mikseri ve çıkış cihazı"></td>
    <td width="50%"><img src="docs/readme/ekran-ayarlar.png" alt="Ayarlar: dil, tema ve tepsi davranışı"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>01</b> · MİKSER</sub></td>
    <td align="center"><sub><b>02</b> · AYARLAR</sub></td>
  </tr>
</table>

### ◢ Ne yapar

- **Ana ses ve sessize alma:** Windows'ta WASAPI, macOS'ta CoreAudio üzerinden.
- **Çıkış cihazı seçimi:** cihazları listeler ve varsayılan çıkışı değiştirir.
- **Uygulama bazlı mikser (Windows):** her uygulamanın sesi ayrı ayarlanır. macOS bunun için API sunmaz.
- **10 bantlı ekolayzır (Windows):** Equalizer APO üzerinden çalışır; profiller yerelde kaydedilir.
- **Girişte başlat:** Windows ve macOS'ta.
- **Türkçe / English arayüz:** temalar Ayarlar'dan seçilir.

| Özellik | Windows | macOS |
|---|---|---|
| Ana ses ve sessize alma | ✓ (WASAPI) | ✓ |
| Çıkış cihazı listesi ve değiştirme | ✓ | ✓ (CoreAudio) |
| Uygulama bazlı ses mikseri | ✓ | — |
| 10 bantlı ekolayzır | ✓ (Equalizer APO) | — |
| Girişte başlat | ✓ | ✓ |

### ◢ Kurulum

[**Son sürümü indir →**](https://github.com/tarusatolye/ses-yoneticisi/releases/latest)

- **macOS:** indirdiğiniz paketi açıp uygulamayı *Uygulamalar* klasörüne sürükleyin. İmzasız bir sürümde Gatekeeper uyarı verirse uygulamaya sağ tıklayıp «Aç»ı seçin.
- **Windows:** kurulum dosyasını çalıştırın. İmzasız bir sürümde SmartScreen uyarı verirse «Ek bilgi → Yine de çalıştır»ı seçin. Ekolayzır için [Equalizer APO](https://sourceforge.net/projects/equalizerapo/) ayrıca kurulmalıdır.

Uygulama içi «Güncellemeleri Denetle» yoktur; güncellemek için yeni sürümü indirip kurun. Sürümler `A.B.C` biçimindedir ve [Releases](https://github.com/tarusatolye/ses-yoneticisi/releases) sayfasında yayımlanır.

### ◢ Komut satırı

```bash
"Ses Yöneticisi.app/Contents/MacOS/ses-yoneticisi" --probe
```

`--probe` ana sesi, sessize alma durumunu, ekolayzır arka ucunu ile cihaz ve oturum sayısını tek satırda yazar. Bu uygulamada `--help` ve `--self-test` yoktur.

<details>
<summary><b>Kaynaktan derleme</b></summary>

Node.js 20 ya da üstü, Rust (stable) ve macOS ya da Windows gerekir.

```bash
npm install
npm run tauri build
```

</details>

### ◢ Notlar ve sınırlar

- Mikser ve ekolayzır yalnız Windows'tadır; macOS'ta bunlar yoktur.
- Sistem geneli ekolayzır, Windows'ta Equalizer APO kurulu olmadan çalışmaz.
- Ayarlar ve ekolayzır profilleri yalnız bu bilgisayarda saklanır.

### ◢ Lisans ve atıf

[MIT](LICENSE) © 2026 Tarus. Kullanım koşulları ve sorumluluk reddi: [KULLANIM-SOZLESMESI.md](KULLANIM-SOZLESMESI.md). Ekolayzır için Equalizer APO ayrı bir yazılımdır, kendi lisansıyla dağıtılır.

---

<details>
<summary><b>English</b></summary>

**Ses Yöneticisi** (Volume Manager) is a lightweight Tauri 2 desktop app for macOS and Windows. From the system tray it manages the master volume, output device, a per-application volume mixer (Windows only) and a 10-band equalizer (Windows only, via Equalizer APO). Settings and profiles stay on your computer. Get it from [Releases](https://github.com/tarusatolye/ses-yoneticisi/releases/latest). MIT licensed.

</details>

<p align="center"><sub><a href="https://tarus.tr">tarus.tr</a> · <a href="mailto:bilgi@tarus.tr">bilgi@tarus.tr</a> · PAFTA 05 · SES · ÇARŞAMBA, SAMSUN</sub></p>
