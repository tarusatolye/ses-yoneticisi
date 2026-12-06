//! Tepsi simgesi ses seviyesine göre dört durumdan birini gösterir: sessiz, düşük (0–33), orta (34–66),
//! yüksek (67–100). Yalnız simge değişir (yüzde metni/ipucu sayısı yok). Seviye kısa aralıklı yoklanır
//! (kaydırma, popup, klavye/sistem sesi hepsini yakalar); `set_icon` yalnız durum değişince çağrılır.

use std::sync::atomic::{AtomicU8, Ordering};
use std::time::Duration;
use tauri::AppHandle;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Seviye {
    Sessiz = 0,
    Dusuk = 1,
    Orta = 2,
    Yuksek = 3,
}

pub fn seviye(v: i32, muted: bool) -> Seviye {
    if muted || v <= 0 {
        Seviye::Sessiz
    } else if v <= 33 {
        Seviye::Dusuk
    } else if v <= 66 {
        Seviye::Orta
    } else {
        Seviye::Yuksek
    }
}

/// Windows: görev çubuğu açık temadaysa koyu glif, değilse beyaz glif.
#[cfg(target_os = "windows")]
fn gorev_cubugu_acik() -> bool {
    use windows::Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD};
    let sub: Vec<u16> = "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize\0".encode_utf16().collect();
    let val_name: Vec<u16> = "SystemUsesLightTheme\0".encode_utf16().collect();
    let mut data: u32 = 0;
    let mut cb: u32 = std::mem::size_of::<u32>() as u32;
    let ok = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            windows::core::PCWSTR(sub.as_ptr()),
            windows::core::PCWSTR(val_name.as_ptr()),
            RRF_RT_REG_DWORD,
            None,
            Some(&mut data as *mut u32 as *mut std::ffi::c_void),
            Some(&mut cb),
        )
    };
    ok.is_ok() && data == 1
}
#[cfg(not(target_os = "windows"))]
fn gorev_cubugu_acik() -> bool {
    false
}

macro_rules! ikonlar {
    ($v:literal) => {
        (
            include_bytes!(concat!("../icons/tray-", $v, "-template.png")) as &'static [u8],
            include_bytes!(concat!("../icons/tray-", $v, "-white.png")) as &'static [u8],
            include_bytes!(concat!("../icons/tray-", $v, "-dark.png")) as &'static [u8],
        )
    };
}

/// (template, white, dark) PNG baytları. macOS template, Windows açık/koyu görev çubuğuna göre dark/white.
pub fn ikon_baytlari(s: Seviye, acik_cubuk: bool) -> &'static [u8] {
    let (template, white, dark) = match s {
        Seviye::Sessiz => ikonlar!("sessiz"),
        Seviye::Dusuk => ikonlar!("dusuk"),
        Seviye::Orta => ikonlar!("orta"),
        Seviye::Yuksek => ikonlar!("yuksek"),
    };
    if cfg!(target_os = "windows") {
        if acik_cubuk { dark } else { white }
    } else {
        template
    }
}

pub fn simdiki_seviye() -> Seviye {
    audio_seviye().unwrap_or(Seviye::Yuksek)
}

fn audio_seviye() -> Option<Seviye> {
    crate::audio::get_master().map(|(v, m)| seviye(v, m))
}

/// Başlangıç simgesi baytları (tepsi kurulurken).
pub fn baslangic_ikonu() -> (&'static [u8], Seviye) {
    let s = simdiki_seviye();
    (ikon_baytlari(s, gorev_cubugu_acik()), s)
}

/// Arka plan yoklaması: seviye (ya da Windows görev çubuğu teması) değişince simgeyi ana iş parçacığında günceller.
pub fn baslat(app: AppHandle, ilk: Seviye) {
    // 255 = hiç ayarlanmadı; anahtar = seviye*2 + açık_çubuk
    static SON: AtomicU8 = AtomicU8::new(255);
    SON.store(ilk as u8 * 2 + gorev_cubugu_acik() as u8, Ordering::Relaxed);
    let aralik = if cfg!(target_os = "windows") { Duration::from_millis(400) } else { Duration::from_millis(1500) };
    std::thread::spawn(move || loop {
        std::thread::sleep(aralik);
        let Some(s) = audio_seviye() else { continue };
        let acik = gorev_cubugu_acik();
        let anahtar = s as u8 * 2 + acik as u8;
        if SON.swap(anahtar, Ordering::Relaxed) == anahtar {
            continue;
        }
        let a2 = app.clone();
        let _ = app.run_on_main_thread(move || {
            let Some(tray) = a2.tray_by_id("main") else { return };
            if let Ok(img) = tauri::image::Image::from_bytes(ikon_baytlari(s, acik)) {
                #[cfg(target_os = "macos")]
                {
                    let _ = tray.set_icon_templated(Some(img));
                }
                #[cfg(not(target_os = "macos"))]
                {
                    let _ = tray.set_icon(Some(img));
                }
            }
        });
    });
}
