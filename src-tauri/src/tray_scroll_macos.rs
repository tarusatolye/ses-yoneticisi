//! macOS: menü çubuğundaki tepsi simgesinin üzerinde fare tekeri/izleme paneli kaydırmasıyla ana sesi
//! 2'şer 2'şer artırıp azaltır (Windows'taki `tray_scroll.rs` ile aynı ADIM). tray-icon kaydırma olayı vermediği
//! için NSEvent kaydırma izleyicileri kullanılır: genel (öteki uygulamalar önde) + yerel (bu uygulama etkin).
//! İzin gerektirmez (fare olayları). Yön: sistemin «doğal kaydırma» tercihi yok sayılır; yukarı = artır.

use block2::RcBlock;
use objc2_app_kit::{NSEvent, NSEventMask};
use std::ptr::NonNull;
use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, OnceLock};
use tauri::{AppHandle, Position};

pub const ADIM: i32 = 2;
/// İzleme paneli: bu kadar nokta kaydırma = 1 adım. Fare tekeri (satır birimi): 1 çentik = 1 adım.
const PANEL_ESIK: f64 = 12.0;
/// Tek olayın katkısı bu değerle sınırlanır (ivmeli hızlı kaydırmada ses sıçramasın).
const OLAY_AZAMI: f64 = 120.0;

#[repr(C)]
struct CGRect {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}
#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGMainDisplayID() -> u32;
    fn CGDisplayBounds(id: u32) -> CGRect;
}

static GONDER: OnceLock<Mutex<Sender<i32>>> = OnceLock::new();
static BIRIKIM: Mutex<f64> = Mutex::new(0.0);

/// İmleç tepsi simgesinin üzerinde mi? (ekran noktaları, sol-üst başlangıç)
fn simge_uzerinde(app: &AppHandle) -> bool {
    let Some(tray) = app.tray_by_id("main") else { return false };
    let Ok(Some(r)) = tray.rect() else { return false };
    let scale = app.primary_monitor().ok().flatten().map(|m| m.scale_factor()).unwrap_or(1.0);
    let (px, py) = match r.position {
        Position::Physical(p) => (p.x as f64 / scale, p.y as f64 / scale),
        Position::Logical(p) => (p.x, p.y),
    };
    let (w, h) = match r.size {
        tauri::Size::Physical(s) => (s.width as f64 / scale, s.height as f64 / scale),
        tauri::Size::Logical(s) => (s.width, s.height),
    };
    let loc = NSEvent::mouseLocation(); // sol-alt başlangıç
    let ust = unsafe { CGDisplayBounds(CGMainDisplayID()) }.h;
    let (mx, my) = (loc.x, ust - loc.y);
    mx >= px && mx < px + w && my >= py && my < py + h
}

/// Kaydırma olayını işler; tepsi üzerindeyse true (yerel izleyicide olay yutulur).
fn isle(app: &AppHandle, e: &NSEvent) -> bool {
    if !simge_uzerinde(app) {
        *BIRIKIM.lock().unwrap() = 0.0;
        return false;
    }
    // Eylemsizlik (parmak kalktıktan sonraki) olaylarını sayma
    if !e.momentumPhase().is_empty() {
        return true;
    }
    let precise = e.hasPreciseScrollingDeltas();
    let mut dy = if precise { e.scrollingDeltaY() } else { e.deltaY() };
    // Teslim edilen delta, cihazın «doğal kaydırma» ayarına göre ters gelmiş olabilir (olay başına bayrak):
    // ayarı yok say, fiziksel yukarı = pozitif.
    if e.isDirectionInvertedFromDevice() {
        dy = -dy;
    }
    dy = dy.clamp(-OLAY_AZAMI, OLAY_AZAMI);
    let esik = if precise { PANEL_ESIK } else { 1.0 };
    let adim = {
        let mut b = BIRIKIM.lock().unwrap();
        *b += dy;
        let n = (*b / esik).trunc();
        *b -= n * esik;
        n as i32
    };
    if adim != 0 {
        if let Some(g) = GONDER.get() {
            if let Ok(g) = g.lock() {
                let _ = g.send(adim * ADIM);
            }
        }
    }
    true
}

/// Ana iş parçacığında (setup) çağrılır.
pub fn baslat(app: AppHandle) {
    let (tx, rx) = channel::<i32>();
    let _ = GONDER.set(Mutex::new(tx));

    // Ses yazımı (CoreAudio) olay izleyicisini bekletmesin: ayrı işçi; art arda adımlar birleşir.
    std::thread::spawn(move || {
        while let Ok(mut toplam) = rx.recv() {
            while let Ok(d) = rx.try_recv() {
                toplam += d;
            }
            let Some((v, muted)) = crate::audio::get_master() else { continue };
            let yeni = (v + toplam).clamp(0, 100);
            let sessiz = if yeni > 0 { false } else { muted };
            if yeni != v || sessiz != muted {
                let _ = crate::audio::set_master_volume(yeni, sessiz);
                crate::tray_icon::guncelle_kaydirma(yeni, sessiz); // simge, ipucu ve geçici % aynı adımda güncellenir
            }
        }
    });

    let a1 = app.clone();
    let genel = RcBlock::new(move |e: NonNull<NSEvent>| {
        isle(&a1, unsafe { e.as_ref() });
    });
    let a2 = app;
    let yerel = RcBlock::new(move |e: NonNull<NSEvent>| -> *mut NSEvent {
        if isle(&a2, unsafe { e.as_ref() }) { std::ptr::null_mut() } else { e.as_ptr() }
    });
    unsafe {
        // İzleyiciler uygulama ömrü boyunca yaşar; Retained düşürülmesin
        let g = NSEvent::addGlobalMonitorForEventsMatchingMask_handler(NSEventMask::ScrollWheel, &genel);
        let y = NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::ScrollWheel, &yerel);
        std::mem::forget(g);
        std::mem::forget(y);
    }
    std::mem::forget(genel);
    std::mem::forget(yerel);
}
