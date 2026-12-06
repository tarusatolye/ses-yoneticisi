//! Tepsi simgesi ses seviyesine göre dört durumdan birini gösterir: sessiz, düşük (0–33), orta (34–66),
//! yüksek (67–100). Yalnız simge değişir (yüzde metni/ipucu sayısı yok).
//!
//! Güncelleme OLAY tabanlıdır: macOS'ta CoreAudio özellik dinleyicileri, Windows'ta IAudioEndpointVolume
//! bildirimleri (`audio::izle_master`); tepsi kaydırması ve popup de değişimi doğrudan `guncelle`'ye bildirir.
//! PNG'ler açılışta bir kez çözülür (önbellek); `set_icon` yalnız seviye (ya da Windows görev çubuğu teması)
//! değişince, ana iş parçacığında çağrılır. `SES_TRAY_LOG=1` ile her güncellemenin zaman damgası stderr'e yazılır.

use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::OnceLock;
use std::time::Instant;
use tauri::image::Image;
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

/// Çözülmüş RGBA önbelleği: [seviye][açık_çubuk] (macOS'ta ikinci boyut aynı template).
struct Hazir {
    rgba: Vec<u8>,
    w: u32,
    h: u32,
}
static ONBELLEK: OnceLock<Vec<Hazir>> = OnceLock::new();
static APP: OnceLock<AppHandle> = OnceLock::new();
static SON: AtomicU8 = AtomicU8::new(255); // seviye*2 + açık_çubuk; 255 = henüz yok
static T0: OnceLock<Instant> = OnceLock::new();

fn onbellek() -> &'static Vec<Hazir> {
    ONBELLEK.get_or_init(|| {
        let mut v = Vec::new();
        for s in [Seviye::Sessiz, Seviye::Dusuk, Seviye::Orta, Seviye::Yuksek] {
            for acik in [false, true] {
                let img = Image::from_bytes(ikon_baytlari(s, acik)).expect("tepsi simgesi çözülemedi");
                v.push(Hazir { rgba: img.rgba().to_vec(), w: img.width(), h: img.height() });
            }
        }
        v
    })
}

fn hazir(s: Seviye, acik: bool) -> Image<'static> {
    let h = &onbellek()[s as usize * 2 + acik as usize];
    Image::new_owned(h.rgba.clone(), h.w, h.h)
}

fn log(ne: &str, s: Seviye) {
    if std::env::var_os("SES_TRAY_LOG").is_some() {
        let t = T0.get_or_init(Instant::now).elapsed().as_micros();
        eprintln!("[tray {:>10} us] {} -> {}", t, ne, s as u8);
    }
}

/// Başlangıç simgesi ve seviyesi (tepsi kurulurken).
pub fn baslangic_ikonu() -> (Image<'static>, Seviye) {
    let s = audio_seviye().unwrap_or(Seviye::Yuksek);
    (hazir(s, gorev_cubugu_acik()), s)
}

fn audio_seviye() -> Option<Seviye> {
    crate::audio::get_master().map(|(v, m)| seviye(v, m))
}

fn uygula(app: &AppHandle, s: Seviye, acik: bool) {
    let a2 = app.clone();
    let _ = app.run_on_main_thread(move || {
        let Some(tray) = a2.tray_by_id("main") else { return };
        let img = hazir(s, acik);
        #[cfg(target_os = "macos")]
        let _ = tray.set_icon_templated(Some(img));
        #[cfg(not(target_os = "macos"))]
        let _ = tray.set_icon(Some(img));
        log("set_icon", s);
    });
}

/// Seviye/sessiz bilgisi geldi: seviye değiştiyse simgeyi hemen günceller (her iş parçacığından çağrılabilir).
pub fn guncelle(v: i32, muted: bool) {
    let Some(app) = APP.get() else { return };
    let s = seviye(v, muted);
    let acik = gorev_cubugu_acik();
    let anahtar = s as u8 * 2 + acik as u8;
    log("olay", s);
    if SON.swap(anahtar, Ordering::Relaxed) != anahtar {
        uygula(app, s, acik);
    }
}

/// Olay dinleyicilerini kurar. `ilk`: tepsi kurulurken gösterilen simgenin seviyesi.
pub fn baslat(app: AppHandle, ilk: Seviye) {
    let _ = APP.set(app);
    SON.store(ilk as u8 * 2 + gorev_cubugu_acik() as u8, Ordering::Relaxed);
    crate::audio::izle_master(guncelle);
    // Windows: görev çubuğu açık/koyu teması değişimi için ucuz yoklama (ses OLAYDAN gelir, burada okunmaz)
    #[cfg(target_os = "windows")]
    std::thread::spawn(|| loop {
        std::thread::sleep(std::time::Duration::from_secs(2));
        let acik = gorev_cubugu_acik();
        let eski = SON.load(Ordering::Relaxed);
        if eski != 255 && (eski % 2 == 1) != acik {
            if let (Some(app), s) = (APP.get(), eski / 2) {
                let sev = match s { 0 => Seviye::Sessiz, 1 => Seviye::Dusuk, 2 => Seviye::Orta, _ => Seviye::Yuksek };
                SON.store(s * 2 + acik as u8, Ordering::Relaxed);
                uygula(app, sev, acik);
            }
        }
    });
}
