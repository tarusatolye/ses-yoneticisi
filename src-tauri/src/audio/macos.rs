use super::{AudioDeviceInfo, AudioState};
use crate::state::EqProfile;
use std::ffi::c_void;
use std::process::Command;
use std::sync::atomic::{AtomicI32, Ordering};

// ---- Minimal CoreAudio / CoreFoundation FFI (no extra crates) ----
#[repr(C)]
struct PropertyAddress {
    selector: u32,
    scope: u32,
    element: u32,
}

#[link(name = "CoreAudio", kind = "framework")]
extern "C" {
    fn AudioObjectGetPropertyDataSize(
        id: u32,
        addr: *const PropertyAddress,
        qual_size: u32,
        qual: *const c_void,
        size: *mut u32,
    ) -> i32;
    fn AudioObjectGetPropertyData(
        id: u32,
        addr: *const PropertyAddress,
        qual_size: u32,
        qual: *const c_void,
        size: *mut u32,
        data: *mut c_void,
    ) -> i32;
    fn AudioObjectAddPropertyListener(
        id: u32,
        addr: *const PropertyAddress,
        proc_: extern "C" fn(u32, u32, *const PropertyAddress, *mut c_void) -> i32,
        client: *mut c_void,
    ) -> i32;
    fn AudioObjectRemovePropertyListener(
        id: u32,
        addr: *const PropertyAddress,
        proc_: extern "C" fn(u32, u32, *const PropertyAddress, *mut c_void) -> i32,
        client: *mut c_void,
    ) -> i32;
    fn AudioObjectSetPropertyData(
        id: u32,
        addr: *const PropertyAddress,
        qual_size: u32,
        qual: *const c_void,
        size: u32,
        data: *const c_void,
    ) -> i32;
}

#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    fn CFStringGetCString(s: *const c_void, buf: *mut u8, size: isize, enc: u32) -> u8;
    fn CFRelease(cf: *const c_void);
}

const SYSTEM_OBJECT: u32 = 1;
const K_DEVICES: u32 = 0x6465_7623; // 'dev#'
const K_DEFAULT_OUT: u32 = 0x644F_7574; // 'dOut'
const K_DEFAULT_IN: u32 = 0x6449_6E20; // 'dIn '
const K_STREAMS: u32 = 0x7374_6D23; // 'stm#'
const K_NAME: u32 = 0x6C6E_616D; // 'lnam'
const SCOPE_GLOBAL: u32 = 0x676C_6F62; // 'glob'
const SCOPE_OUTPUT: u32 = 0x6F75_7470; // 'outp'
const SCOPE_INPUT: u32 = 0x696E_7074; // 'inpt'
const UTF8: u32 = 0x0800_0100;

fn addr(selector: u32, scope: u32) -> PropertyAddress {
    PropertyAddress { selector, scope, element: 0 }
}

fn device_ids() -> Vec<u32> {
    let a = addr(K_DEVICES, SCOPE_GLOBAL);
    let mut size: u32 = 0;
    unsafe {
        if AudioObjectGetPropertyDataSize(SYSTEM_OBJECT, &a, 0, std::ptr::null(), &mut size) != 0 || size == 0 {
            return Vec::new();
        }
        let mut ids = vec![0u32; size as usize / 4];
        if AudioObjectGetPropertyData(SYSTEM_OBJECT, &a, 0, std::ptr::null(), &mut size, ids.as_mut_ptr() as *mut c_void) != 0 {
            return Vec::new();
        }
        ids
    }
}

fn stream_count(id: u32, scope: u32) -> usize {
    let a = addr(K_STREAMS, scope);
    let mut size: u32 = 0;
    unsafe {
        if AudioObjectGetPropertyDataSize(id, &a, 0, std::ptr::null(), &mut size) != 0 {
            return 0;
        }
    }
    size as usize / 4
}

fn device_name(id: u32) -> String {
    let a = addr(K_NAME, SCOPE_GLOBAL);
    let mut cf: *const c_void = std::ptr::null();
    let mut size = std::mem::size_of::<*const c_void>() as u32;
    unsafe {
        if AudioObjectGetPropertyData(id, &a, 0, std::ptr::null(), &mut size, &mut cf as *mut _ as *mut c_void) != 0 || cf.is_null() {
            return format!("Aygıt {}", id);
        }
        let mut buf = [0u8; 256];
        let ok = CFStringGetCString(cf, buf.as_mut_ptr(), buf.len() as isize, UTF8);
        CFRelease(cf);
        if ok == 0 {
            return format!("Aygıt {}", id);
        }
        let end = buf.iter().position(|&b| b == 0).unwrap_or(buf.len());
        String::from_utf8_lossy(&buf[..end]).to_string()
    }
}

fn default_output() -> u32 {
    let a = addr(K_DEFAULT_OUT, SCOPE_GLOBAL);
    let mut id: u32 = 0;
    let mut size = 4u32;
    unsafe {
        AudioObjectGetPropertyData(SYSTEM_OBJECT, &a, 0, std::ptr::null(), &mut size, &mut id as *mut _ as *mut c_void);
    }
    id
}

fn default_input() -> u32 {
    let a = addr(K_DEFAULT_IN, SCOPE_GLOBAL);
    let mut id: u32 = 0;
    let mut size = 4u32;
    unsafe {
        AudioObjectGetPropertyData(SYSTEM_OBJECT, &a, 0, std::ptr::null(), &mut size, &mut id as *mut _ as *mut c_void);
    }
    id
}

/// macOS'ta giriş sesi için sessize alma yoktur: sessize alma = seviye 0; önceki seviye burada saklanır.
static INPUT_SAVED: AtomicI32 = AtomicI32::new(0);

fn osascript(script: &str) -> String {
    Command::new("osascript")
        .args(["-e", script])
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_default()
}

// ---- Ana çıkış seviyesi: CoreAudio'dan doğrudan (osascript süreci yok; birkaç mikrosaniye) ----
const K_VIRTUAL_MAIN_VOLUME: u32 = 0x766D_7663; // 'vmvc' (sistem ses tuşlarının kullandığı sanal ana seviye)
const K_MUTE: u32 = 0x6D75_7465; // 'mute'

fn out_addr(selector: u32) -> PropertyAddress {
    PropertyAddress { selector, scope: SCOPE_OUTPUT, element: 0 }
}

fn get_f32(dev: u32, a: &PropertyAddress) -> Option<f32> {
    let mut v: f32 = 0.0;
    let mut size = 4u32;
    let st = unsafe { AudioObjectGetPropertyData(dev, a, 0, std::ptr::null(), &mut size, &mut v as *mut _ as *mut c_void) };
    (st == 0).then_some(v)
}

fn get_u32(dev: u32, a: &PropertyAddress) -> Option<u32> {
    let mut v: u32 = 0;
    let mut size = 4u32;
    let st = unsafe { AudioObjectGetPropertyData(dev, a, 0, std::ptr::null(), &mut size, &mut v as *mut _ as *mut c_void) };
    (st == 0).then_some(v)
}

/// Varsayılan çıkış cihazının ana seviyesi ve sessiz durumu. Seviye yoksa (ör. HDMI) `None`.
pub fn get_master() -> Option<(i32, bool)> {
    let dev = default_output();
    if dev == 0 {
        return None;
    }
    let v = get_f32(dev, &out_addr(K_VIRTUAL_MAIN_VOLUME))?;
    let muted = get_u32(dev, &out_addr(K_MUTE)).map(|m| m != 0).unwrap_or(false);
    Some((((v * 100.0).round() as i32).clamp(0, 100), muted))
}

/// Ana seviyeyi CoreAudio ile doğrudan yazar; desteklenmiyorsa Err (çağıran osascript'e düşer).
pub fn set_master_fast(volume: i32, muted: bool) -> Result<(), String> {
    let dev = default_output();
    if dev == 0 {
        return Err("çıkış cihazı yok".into());
    }
    let v: f32 = volume.clamp(0, 100) as f32 / 100.0;
    let a = out_addr(K_VIRTUAL_MAIN_VOLUME);
    let st = unsafe { AudioObjectSetPropertyData(dev, &a, 0, std::ptr::null(), 4, &v as *const _ as *const c_void) };
    if st != 0 {
        return Err(format!("CoreAudio {}", st));
    }
    let m: u32 = muted as u32;
    let am = out_addr(K_MUTE);
    unsafe { AudioObjectSetPropertyData(dev, &am, 0, std::ptr::null(), 4, &m as *const _ as *const c_void) };
    Ok(())
}

// ---- Olay tabanlı izleme: seviye/sessiz/varsayılan cihaz değişince geri çağrı ----
static WAKE: std::sync::OnceLock<std::sync::mpsc::SyncSender<()>> = std::sync::OnceLock::new();
static BOUND: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);

extern "C" fn dinleyici(_id: u32, _n: u32, _a: *const PropertyAddress, _c: *mut c_void) -> i32 {
    // CoreAudio iş parçacığında yalnız uyandır; okuma/güncelleme işçide (kuyruk 1: art arda olaylar birleşir)
    if let Some(tx) = WAKE.get() {
        let _ = tx.try_send(());
    }
    0
}

fn bagla(dev: u32) {
    let old = BOUND.swap(dev, Ordering::Relaxed);
    for (id, sel) in [(old, K_VIRTUAL_MAIN_VOLUME), (old, K_MUTE)] {
        if id != 0 {
            unsafe { AudioObjectRemovePropertyListener(id, &out_addr(sel), dinleyici, std::ptr::null_mut()) };
        }
    }
    if dev != 0 {
        for sel in [K_VIRTUAL_MAIN_VOLUME, K_MUTE] {
            unsafe { AudioObjectAddPropertyListener(dev, &out_addr(sel), dinleyici, std::ptr::null_mut()) };
        }
    }
}

/// Seviye/sessiz/varsayılan cihaz değişiminde `f(seviye, sessiz)` çağrılır (işçi iş parçacığı; ilk çağrı hemen).
pub fn izle(f: impl Fn(i32, bool) + Send + 'static) {
    let (tx, rx) = std::sync::mpsc::sync_channel::<()>(1);
    if WAKE.set(tx).is_err() {
        return;
    }
    let a = addr(K_DEFAULT_OUT, SCOPE_GLOBAL);
    unsafe { AudioObjectAddPropertyListener(SYSTEM_OBJECT, &a, dinleyici, std::ptr::null_mut()) };
    bagla(default_output());
    std::thread::spawn(move || {
        if let Some((v, m)) = get_master() {
            f(v, m);
        }
        while rx.recv().is_ok() {
            let dev = default_output();
            if dev != BOUND.load(Ordering::Relaxed) {
                bagla(dev); // varsayılan cihaz değişti: dinleyicileri yeni cihaza taşı
            }
            if let Some((v, m)) = get_master() {
                f(v, m);
            }
        }
    });
}

pub fn get_state(active_eq_profile_id: &str, eq_profiles: &[EqProfile]) -> AudioState {
    let master_volume = osascript("output volume of (get volume settings)")
        .parse::<i32>()
        .map(|v| v.clamp(0, 100))
        .unwrap_or(50);
    let master_muted = osascript("output muted of (get volume settings)") == "true";

    let raw_in = osascript("input volume of (get volume settings)")
        .parse::<i32>()
        .map(|v| v.clamp(0, 100))
        .ok();
    let saved = INPUT_SAVED.load(Ordering::Relaxed);
    let (input_volume, input_muted) = match raw_in {
        Some(0) if saved > 0 => (saved, true),
        Some(v) => (v, false),
        None => (50, false),
    };

    let def_out = default_output();
    let def_in = default_input();
    let mut devices = Vec::new();
    let mut input_devices = Vec::new();
    for id in device_ids() {
        let out = stream_count(id, SCOPE_OUTPUT) > 0;
        let inp = stream_count(id, SCOPE_INPUT) > 0;
        if out {
            devices.push(AudioDeviceInfo {
                id: id.to_string(),
                name: device_name(id),
                is_default: id == def_out,
                is_input: false,
            });
        }
        if inp {
            input_devices.push(AudioDeviceInfo {
                id: id.to_string(),
                name: device_name(id),
                is_default: id == def_in,
                is_input: true,
            });
        }
    }

    AudioState {
        master_volume,
        master_muted,
        devices,
        input_devices,
        input_volume,
        input_muted,
        // macOS has no public per-application volume API; the mixer stays empty.
        sessions: Vec::new(),
        equalizer_backend: "CoreAudio".to_string(),
        equalizer_available: false,
        active_eq_profile_id: active_eq_profile_id.to_string(),
        eq_profiles: eq_profiles.to_vec(),
    }
}

pub fn set_master_volume(volume: i32, muted: bool) -> Result<(), String> {
    if set_master_fast(volume, muted).is_ok() {
        return Ok(());
    }
    let script = format!(
        "set volume output volume {} output muted {}",
        volume.clamp(0, 100),
        if muted { "true" } else { "false" }
    );
    Command::new("osascript")
        .args(["-e", &script])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn set_default_device(device_id: &str) -> Result<(), String> {
    let id: u32 = device_id.parse().map_err(|_| "Geçersiz aygıt kimliği".to_string())?;
    let a = addr(K_DEFAULT_OUT, SCOPE_GLOBAL);
    let status = unsafe {
        AudioObjectSetPropertyData(SYSTEM_OBJECT, &a, 0, std::ptr::null(), 4, &id as *const _ as *const c_void)
    };
    if status == 0 {
        Ok(())
    } else {
        Err(format!("Çıkış aygıtı değiştirilemedi (CoreAudio {})", status))
    }
}

pub fn set_default_input_device(device_id: &str) -> Result<(), String> {
    let id: u32 = device_id.parse().map_err(|_| "Geçersiz aygıt kimliği".to_string())?;
    let a = addr(K_DEFAULT_IN, SCOPE_GLOBAL);
    let status = unsafe {
        AudioObjectSetPropertyData(SYSTEM_OBJECT, &a, 0, std::ptr::null(), 4, &id as *const _ as *const c_void)
    };
    if status == 0 {
        Ok(())
    } else {
        Err(format!("Giriş aygıtı değiştirilemedi (CoreAudio {})", status))
    }
}

pub fn set_input_volume(volume: i32, muted: bool) -> Result<(), String> {
    let cur = osascript("input volume of (get volume settings)").parse::<i32>().unwrap_or(0);
    let target = if muted {
        if cur > 0 {
            INPUT_SAVED.store(cur, Ordering::Relaxed);
        }
        0
    } else {
        let v = volume.clamp(0, 100);
        INPUT_SAVED.store(0, Ordering::Relaxed);
        v
    };
    Command::new("osascript")
        .args(["-e", &format!("set volume input volume {}", target)])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn set_session_volume(_session_id: &str, _volume: i32, _muted: bool) -> Result<(), String> {
    Err("macOS uygulama bazlı ses seviyesini desteklemez".to_string())
}

pub fn apply_eq_bands(_bands: &[i32]) -> Result<bool, String> {
    // 10-band EQ needs a system-wide audio driver on macOS; not available yet.
    Ok(false)
}
