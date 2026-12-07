//! Windows: görev çubuğu (bildirim alanı) simgesinin üzerinde fare tekerleği
//! ile ana sesi 2'şer 2'şer artırıp azaltır. Windows tepsi simgelerine tekerlek
//! olayı iletmediği için düşük seviyeli fare kancası kullanılır ve imleç
//! simgenin dikdörtgeninin içindeyken tekerlek yakalanır.

use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, OnceLock};
use tauri::tray::TrayIcon;
use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, GetMessageW, SetWindowsHookExW, MSG, MSLLHOOKSTRUCT, WH_MOUSE_LL,
    WM_MOUSEWHEEL,
};

pub const ADIM: i32 = 2;

static TRAY: OnceLock<TrayIcon> = OnceLock::new();
static GONDER: OnceLock<Mutex<Sender<i32>>> = OnceLock::new();

unsafe extern "system" fn kanca(kod: i32, w: WPARAM, l: LPARAM) -> LRESULT {
    if kod >= 0 && w.0 as u32 == WM_MOUSEWHEEL {
        let bilgi = &*(l.0 as *const MSLLHOOKSTRUCT);
        let delta = (bilgi.mouseData >> 16) as i16 as i32;
        if delta != 0 {
            if let Some(Ok(Some(r))) = TRAY.get().map(|t| t.rect()) {
                let (px, py) = (bilgi.pt.x as f64, bilgi.pt.y as f64);
                let pos = r.position.to_physical::<f64>(1.0);
                let boy = r.size.to_physical::<f64>(1.0);
                if px >= pos.x && px < pos.x + boy.width && py >= pos.y && py < pos.y + boy.height {
                    if let Some(g) = GONDER.get() {
                        if let Ok(g) = g.lock() {
                            let _ = g.send(if delta > 0 { ADIM } else { -ADIM });
                        }
                    }
                    return LRESULT(1); // tekerlek altındaki pencereye gitmesin
                }
            }
        }
    }
    CallNextHookEx(None, kod, w, l)
}

pub fn baslat(tray: TrayIcon) {
    if TRAY.set(tray).is_err() {
        return;
    }
    let (tx, rx) = channel::<i32>();
    let _ = GONDER.set(Mutex::new(tx));

    // Ses değişikliği kanca iş parçacığını bekletmesin diye ayrı iş parçacığında.
    std::thread::spawn(move || {
        while let Ok(mut toplam) = rx.recv() {
            while let Ok(d) = rx.try_recv() {
                toplam += d;
            }
            if let Ok((v, muted)) = crate::audio::windows::get_master() {
                let yeni = (v + toplam).clamp(0, 100);
                let sessiz = if yeni > 0 { false } else { muted };
                let _ = crate::audio::windows::set_master_volume(yeni, sessiz);
                crate::tray_icon::guncelle_kaydirma(yeni, sessiz); // simge ve ipucu aynı adımda güncellenir
            }
        }
    });

    std::thread::spawn(|| unsafe {
        if SetWindowsHookExW(WH_MOUSE_LL, Some(kanca), None, 0).is_err() {
            return;
        }
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {}
    });
}
