# tarus Ses Yöneticisi

<img src="src-tauri/icons/128x128.png" alt="tarus Ses Yöneticisi simgesi" width="96">

🇹🇷 **Türkçe** | [🇬🇧 English](README.en.md)

[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-16a34a?style=flat-square)](LICENSE)
[![Platform: macOS · Windows](https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows-0f172a?style=flat-square)](#)
[![Son Sürüm](https://img.shields.io/github/v/release/tarusatolye/ses-yoneticisi?style=flat-square&label=s%C3%BCr%C3%BCm)](https://github.com/tarusatolye/ses-yoneticisi/releases/latest)

**Ses Yöneticisi**, Windows ve macOS için sistem ana sesini, çıkış cihazı seçimini, (Windows'ta) uygulama bazlı ses mikserini ve 10 bantlı ekolayzırı sistem tepsisinden yöneten, Tauri 2 tabanlı hafif bir masaüstü uygulamasıdır.

<img src="docs/readme/ekran-ana.png" alt="Ana pencere: ses mikseri ve çıkış cihazı" width="100%">

<img src="docs/readme/ekran-ayarlar.png" alt="Ayarlar: dil, tema ve tepsi davranışı" width="100%">

## Özellikler

- **Ana Ses ve Sessize Alma:** Windows'ta WASAPI, macOS'ta CoreAudio üzerinden.
- **Çıkış Cihazı Seçimi:** Cihazları listeler ve varsayılan çıkışı değiştirir.
- **Uygulama Bazlı Ses Mikseri (Windows):** Her uygulamanın sesi ayrı ayarlanır. macOS bunun için API sunmaz.
- **10 Bantlı Ekolayzır (Windows):** Equalizer APO üzerinden çalışır; profiller yerelde kaydedilir.
- **Girişte Başlat:** Windows ve macOS'ta.
- **Türkçe / English Arayüz:** Temalar Ayarlar'dan seçilir.

| Özellik | Windows | macOS |
|---|---|---|
| Ana ses ve sessize alma | ✓ (WASAPI) | ✓ |
| Çıkış cihazı listesi ve değiştirme | ✓ | ✓ (CoreAudio) |
| Uygulama bazlı ses mikseri | ✓ | — |
| 10 bantlı ekolayzır | ✓ (Equalizer APO) | — |
| Girişte başlat | ✓ | ✓ |

## Kurulum

[Releases](https://github.com/tarusatolye/ses-yoneticisi/releases/latest) sayfasından işletim sisteminize uygun dosyayı indirin.

- **macOS:** İndirdiğiniz paketi açıp uygulamayı *Uygulamalar* klasörüne sürükleyin. İmzasız bir sürümde Gatekeeper uyarı verirse uygulamaya sağ tıklayıp «Aç»ı seçin.
- **Windows:** Kurulum dosyasını çalıştırın. İmzasız bir sürümde SmartScreen uyarı verirse «Ek bilgi → Yine de çalıştır»ı seçin. Ekolayzır için [Equalizer APO](https://sourceforge.net/projects/equalizerapo/) ayrıca kurulmalıdır.

## Komut Satırı

```bash
"Ses Yöneticisi.app/Contents/MacOS/ses-yoneticisi" --probe
```

`--probe` ana sesi, sessize alma durumunu, ekolayzır arka ucunu ile cihaz ve oturum sayısını tek satırda yazar. Bu uygulamada `--help` ve `--self-test` yoktur.

## Derleme

Gereksinimler: Node.js 20+, Rust (stable), macOS ya da Windows.

```bash
npm install
npm run tauri build
```

## Notlar ve Sınırlar

- Mikser ve ekolayzır yalnız Windows'tadır; macOS'ta bunlar yoktur.
- Sistem geneli ekolayzır, Windows'ta Equalizer APO kurulu olmadan çalışmaz.
- Ayarlar ve ekolayzır profilleri yalnız bu bilgisayarda saklanır.

## Sürümler ve Güncelleme

Sürüm biçimi `A.B.C` biçimindedir. Yeni sürümler [Releases](https://github.com/tarusatolye/ses-yoneticisi/releases) sayfasında yayımlanır. Bu sürümde uygulama içi «Güncellemeleri Denetle» bulunmaz; güncellemek için yeni sürümü indirip kurun.

## Lisans

[MIT](LICENSE) © 2026 Tarus. Kullanım koşulları ve sorumluluk reddi: [KULLANIM-SOZLESMESI.md](KULLANIM-SOZLESMESI.md). Ekolayzır için Equalizer APO ayrı bir yazılımdır, kendi lisansıyla dağıtılır.
