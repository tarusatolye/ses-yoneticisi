use super::{AudioAppSession, AudioDeviceInfo, AudioState, EQ_FREQS};
use crate::state::EqProfile;
use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;
use windows::core::{GUID, HRESULT, Interface, PCWSTR, PWSTR};
use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
use windows::Win32::Foundation::{CloseHandle, MAX_PATH};
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{
    eCapture, eConsole, eRender, IAudioSessionControl2, IAudioSessionEnumerator, IAudioSessionManager2,
    IMMDevice, IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
};
use windows::Win32::System::Com::StructuredStorage::PropVariantClear;
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_APARTMENTTHREADED, STGM_READ,
};
use windows::Win32::System::Registry::{
    RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_LOCAL_MACHINE, KEY_READ, REG_SZ,
};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION,
};

struct ComGuard;

impl ComGuard {
    fn new() -> Self {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        }
        Self
    }
}

fn pwstr_to_string(pwstr: PWSTR) -> String {
    if pwstr.is_null() {
        return String::new();
    }
    unsafe { pwstr.to_string().unwrap_or_default() }
}

fn get_device_friendly_name(dev: &IMMDevice) -> String {
    unsafe {
        if let Ok(store) = dev.OpenPropertyStore(STGM_READ) {
            if let Ok(mut prop) = store.GetValue(&PKEY_Device_FriendlyName) {
                let s = prop.to_string();
                let _ = PropVariantClear(&mut prop);
                if !s.is_empty() {
                    return s;
                }
            }
        }
    }
    "Ses Çıkışı".to_string()
}

fn resolve_process_name(pid: u32) -> String {
    if pid == 0 {
        return "Sistem Sesleri".to_string();
    }
    unsafe {
        if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            let mut buf = [0u16; MAX_PATH as usize];
            let mut len = buf.len() as u32;
            let ok = QueryFullProcessImageNameW(
                handle,
                PROCESS_NAME_WIN32,
                PWSTR(buf.as_mut_ptr()),
                &mut len,
            );
            let _ = CloseHandle(handle);
            if ok.is_ok() && len > 0 {
                let full = String::from_utf16_lossy(&buf[..len as usize]);
                if let Some(stem) = std::path::Path::new(&full)
                    .file_stem()
                    .and_then(|s| s.to_str())
                {
                    return stem.to_string();
                }
            }
        }
    }
    format!("Uygulama ({})", pid)
}

fn find_eq_apo_config_path() -> Option<PathBuf> {
    unsafe {
        let sub: Vec<u16> = "SOFTWARE\\EqualizerAPO\0".encode_utf16().collect();
        let val_name: Vec<u16> = "ConfigPath\0".encode_utf16().collect();
        let mut hkey = HKEY::default();
        if RegOpenKeyExW(
            HKEY_LOCAL_MACHINE,
            PCWSTR(sub.as_ptr()),
            0,
            KEY_READ,
            &mut hkey,
        )
        .is_ok()
        {
            let mut buf = [0u8; 1024];
            let mut cb = buf.len() as u32;
            let mut reg_type = REG_SZ.0;
            let res = RegQueryValueExW(
                hkey,
                PCWSTR(val_name.as_ptr()),
                None,
                Some(&mut reg_type as *mut u32 as *mut _),
                Some(buf.as_mut_ptr()),
                Some(&mut cb),
            );
            let _ = RegCloseKey(hkey);
            if res.is_ok() && cb >= 2 {
                let wide_slice = std::slice::from_raw_parts(
                    buf.as_ptr() as *const u16,
                    (cb as usize) / 2,
                );
                let s = String::from_utf16_lossy(wide_slice)
                    .trim_end_matches('\0')
                    .to_string();
                if !s.is_empty() {
                    let p = PathBuf::from(s);
                    if p.exists() {
                        return Some(p);
                    }
                }
            }
        }
    }
    let fallback = PathBuf::from(r"C:\Program Files\EqualizerAPO\config");
    if fallback.exists() {
        Some(fallback)
    } else {
        None
    }
}

pub fn get_state(active_eq_profile_id: &str, eq_profiles: &[EqProfile]) -> AudioState {
    let _com = ComGuard::new();
    let mut master_volume = 50;
    let mut master_muted = false;
    let mut devices = Vec::new();
    let mut input_devices = Vec::new();
    let mut input_volume = 50;
    let mut input_muted = false;
    let mut sessions = Vec::new();

    unsafe {
        if let Ok(enumr) =
            CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL)
        {
            let default_id = enumr
                .GetDefaultAudioEndpoint(eRender, eConsole)
                .ok()
                .and_then(|d| d.GetId().ok().map(pwstr_to_string))
                .unwrap_or_default();

            if let Ok(def_dev) = enumr.GetDefaultAudioEndpoint(eRender, eConsole) {
                if let Ok(vol) = def_dev.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                    if let Ok(scalar) = vol.GetMasterVolumeLevelScalar() {
                        master_volume = (scalar * 100.0).round().clamp(0.0, 100.0) as i32;
                    }
                    if let Ok(muted) = vol.GetMute() {
                        master_muted = muted.as_bool();
                    }
                }

                if let Ok(mgr) = def_dev.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                    if let Ok(session_enum) = mgr.GetSessionEnumerator() {
                        let count = session_enum.GetCount().unwrap_or(0);
                        let mut seen = HashSet::new();
                        for idx in 0..count {
                            if let Ok(ctrl) = session_enum.GetSession(idx) {
                                let pid = ctrl
                                    .cast::<IAudioSessionControl2>()
                                    .ok()
                                    .and_then(|c2| c2.GetProcessId().ok())
                                    .unwrap_or(0);
                                let sid = ctrl
                                    .cast::<IAudioSessionControl2>()
                                    .ok()
                                    .and_then(|c2| c2.GetSessionIdentifier().ok())
                                    .map(pwstr_to_string)
                                    .unwrap_or_else(|| format!("pid:{}", pid));

                                let key = format!("{}:{}", pid, sid);
                                if !seen.insert(key) {
                                    continue;
                                }

                                let name = ctrl
                                    .GetDisplayName()
                                    .ok()
                                    .map(pwstr_to_string)
                                    .filter(|n| !n.is_empty() && !n.starts_with('@'))
                                    .unwrap_or_else(|| resolve_process_name(pid));

                                if let Ok(simple) = ctrl.cast::<ISimpleAudioVolume>() {
                                    let vol = simple
                                        .GetMasterVolume()
                                        .map(|v| (v * 100.0).round().clamp(0.0, 100.0) as i32)
                                        .unwrap_or(100);
                                    let muted = simple
                                        .GetMute()
                                        .map(|m| m.as_bool())
                                        .unwrap_or(false);
                                    sessions.push(AudioAppSession {
                                        id: sid,
                                        name,
                                        process_id: pid,
                                        volume: vol,
                                        muted,
                                    });
                                }
                            }
                        }
                    }
                }
            }

            // Giriş (kayıt) uç noktaları: varsayılan giriş sesi/sessiz ve cihaz listesi.
            let default_in_id = enumr
                .GetDefaultAudioEndpoint(eCapture, eConsole)
                .ok()
                .and_then(|d| d.GetId().ok().map(pwstr_to_string))
                .unwrap_or_default();
            if let Ok(def_in) = enumr.GetDefaultAudioEndpoint(eCapture, eConsole) {
                if let Ok(vol) = def_in.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                    if let Ok(scalar) = vol.GetMasterVolumeLevelScalar() {
                        input_volume = (scalar * 100.0).round().clamp(0.0, 100.0) as i32;
                    }
                    if let Ok(muted) = vol.GetMute() {
                        input_muted = muted.as_bool();
                    }
                }
            }
            if let Ok(collection) = enumr.EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE) {
                let count = collection.GetCount().unwrap_or(0);
                for i in 0..count {
                    if let Ok(dev) = collection.Item(i) {
                        let id = dev.GetId().ok().map(pwstr_to_string).unwrap_or_default();
                        let name = get_device_friendly_name(&dev);
                        input_devices.push(AudioDeviceInfo {
                            is_default: id == default_in_id,
                            id,
                            name,
                            is_input: true,
                        });
                    }
                }
            }

            if let Ok(collection) = enumr.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE) {
                let count = collection.GetCount().unwrap_or(0);
                for i in 0..count {
                    if let Ok(dev) = collection.Item(i) {
                        let id = dev.GetId().ok().map(pwstr_to_string).unwrap_or_default();
                        let name = get_device_friendly_name(&dev);
                        devices.push(AudioDeviceInfo {
                            is_default: id == default_id,
                            id,
                            name,
                            is_input: false,
                        });
                    }
                }
            }
        }
    }

    let eq_path = find_eq_apo_config_path();
    AudioState {
        master_volume,
        master_muted,
        devices,
        input_devices,
        input_volume,
        input_muted,
        sessions,
        equalizer_backend: if eq_path.is_some() {
            "EqualizerAPO".to_string()
        } else {
            "ProfileOnly".to_string()
        },
        equalizer_available: eq_path.is_some(),
        active_eq_profile_id: active_eq_profile_id.to_string(),
        eq_profiles: eq_profiles.to_vec(),
    }
}

pub fn get_master() -> Result<(i32, bool), String> {
    let _com = ComGuard::new();
    unsafe {
        let enumr: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
            .map_err(|e| format!("MMDeviceEnumerator error: {:?}", e))?;
        let def_dev = enumr
            .GetDefaultAudioEndpoint(eRender, eConsole)
            .map_err(|e| format!("GetDefaultAudioEndpoint error: {:?}", e))?;
        let endpoint: IAudioEndpointVolume = def_dev
            .Activate(CLSCTX_ALL, None)
            .map_err(|e| format!("IAudioEndpointVolume error: {:?}", e))?;
        let v = endpoint.GetMasterVolumeLevelScalar().map_err(|e| format!("{:?}", e))?;
        let m = endpoint.GetMute().map_err(|e| format!("{:?}", e))?.as_bool();
        Ok(((v * 100.0).round() as i32, m))
    }
}

pub fn set_master_volume(volume: i32, muted: bool) -> Result<(), String> {
    let _com = ComGuard::new();
    unsafe {
        let enumr: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
            .map_err(|e| format!("MMDeviceEnumerator error: {:?}", e))?;
        let def_dev = enumr
            .GetDefaultAudioEndpoint(eRender, eConsole)
            .map_err(|e| format!("GetDefaultAudioEndpoint error: {:?}", e))?;
        let endpoint: IAudioEndpointVolume = def_dev
            .Activate(CLSCTX_ALL, None)
            .map_err(|e| format!("IAudioEndpointVolume error: {:?}", e))?;
        let scalar = (volume as f32 / 100.0).clamp(0.0, 1.0);
        endpoint
            .SetMasterVolumeLevelScalar(scalar, std::ptr::null())
            .map_err(|e| format!("SetMasterVolumeLevelScalar error: {:?}", e))?;
        endpoint
            .SetMute(muted, std::ptr::null())
            .map_err(|e| format!("SetMute error: {:?}", e))?;
    }
    Ok(())
}

// Undocumented COM IPolicyConfig interface for switching default Windows audio output device.
#[repr(C)]
struct IPolicyConfigVtbl {
    base: windows::core::IUnknown_Vtbl,
    _get_mix_format: *const std::ffi::c_void,
    _get_device_format: *const std::ffi::c_void,
    _reset_device_format: *const std::ffi::c_void,
    _set_device_format: *const std::ffi::c_void,
    _get_processing_period: *const std::ffi::c_void,
    _set_processing_period: *const std::ffi::c_void,
    _get_share_mode: *const std::ffi::c_void,
    _set_share_mode: *const std::ffi::c_void,
    _get_property_value: *const std::ffi::c_void,
    _set_property_value: *const std::ffi::c_void,
    set_default_endpoint: unsafe extern "system" fn(
        this: *mut std::ffi::c_void,
        wsz_device_id: PCWSTR,
        role: u32,
    ) -> HRESULT,
    _set_endpoint_visibility: *const std::ffi::c_void,
}

#[repr(transparent)]
struct IPolicyConfig(windows::core::IUnknown);

unsafe impl Interface for IPolicyConfig {
    type Vtable = IPolicyConfigVtbl;
    const IID: GUID = GUID::from_u128(0xf8679f50_850a_41cf_9c72_430f290290c8);
}

impl Clone for IPolicyConfig {
    fn clone(&self) -> Self {
        Self(self.0.clone())
    }
}

pub fn set_default_device(device_id: &str) -> Result<(), String> {
    let _com = ComGuard::new();
    let clsid_policy_config = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);
    unsafe {
        let cfg: IPolicyConfig = CoCreateInstance(&clsid_policy_config, None, CLSCTX_ALL)
            .map_err(|e| format!("IPolicyConfig açılamadı: {:?}", e))?;
        let mut wide: Vec<u16> = device_id.encode_utf16().collect();
        wide.push(0);
        let vtbl = cfg.vtable();
        let raw = cfg.as_raw();
        for role in [0u32, 1u32, 2u32] {
            let hr = (vtbl.set_default_endpoint)(raw, PCWSTR(wide.as_ptr()), role);
            if hr.is_err() {
                return Err(format!("Varsayılan ses cihazı değiştirilemedi: {:?}", hr));
            }
        }
    }
    Ok(())
}

/// Varsayılan giriş (mikrofon) uç noktasının ses düzeyi ve sessiz durumu.
pub fn set_input_volume(volume: i32, muted: bool) -> Result<(), String> {
    let _com = ComGuard::new();
    unsafe {
        let enumr: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
            .map_err(|e| format!("MMDeviceEnumerator error: {:?}", e))?;
        let def_dev = enumr
            .GetDefaultAudioEndpoint(eCapture, eConsole)
            .map_err(|e| format!("GetDefaultAudioEndpoint error: {:?}", e))?;
        let endpoint: IAudioEndpointVolume = def_dev
            .Activate(CLSCTX_ALL, None)
            .map_err(|e| format!("IAudioEndpointVolume error: {:?}", e))?;
        endpoint
            .SetMasterVolumeLevelScalar((volume as f32 / 100.0).clamp(0.0, 1.0), std::ptr::null())
            .map_err(|e| format!("SetMasterVolumeLevelScalar error: {:?}", e))?;
        endpoint
            .SetMute(muted, std::ptr::null())
            .map_err(|e| format!("SetMute error: {:?}", e))?;
    }
    Ok(())
}

/// IPolicyConfig uç nokta kimliğiyle çalışır; giriş uç noktaları için de aynı çağrı geçerlidir.
pub fn set_default_input_device(device_id: &str) -> Result<(), String> {
    set_default_device(device_id)
}

pub fn set_session_volume(session_id: &str, volume: i32, muted: bool) -> Result<(), String> {
    let _com = ComGuard::new();
    unsafe {
        let enumr: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
            .map_err(|e| format!("{:?}", e))?;
        let def_dev = enumr
            .GetDefaultAudioEndpoint(eRender, eConsole)
            .map_err(|e| format!("{:?}", e))?;
        let mgr = def_dev
            .Activate::<IAudioSessionManager2>(CLSCTX_ALL, None)
            .map_err(|e| format!("{:?}", e))?;
        let session_enum: IAudioSessionEnumerator = mgr
            .GetSessionEnumerator()
            .map_err(|e| format!("{:?}", e))?;
        let count = session_enum.GetCount().unwrap_or(0);
        let scalar = (volume as f32 / 100.0).clamp(0.0, 1.0);
        for idx in 0..count {
            if let Ok(ctrl) = session_enum.GetSession(idx) {
                let sid = ctrl
                    .cast::<IAudioSessionControl2>()
                    .ok()
                    .and_then(|c2| c2.GetSessionIdentifier().ok())
                    .map(pwstr_to_string)
                    .unwrap_or_default();
                if sid == session_id {
                    if let Ok(simple) = ctrl.cast::<ISimpleAudioVolume>() {
                        simple
                            .SetMasterVolume(scalar, std::ptr::null())
                            .map_err(|e| format!("{:?}", e))?;
                        simple
                            .SetMute(muted, std::ptr::null())
                            .map_err(|e| format!("{:?}", e))?;
                        return Ok(());
                    }
                }
            }
        }
    }
    Ok(())
}

pub fn apply_eq_bands(bands: &[i32]) -> Result<bool, String> {
    let Some(cfg_dir) = find_eq_apo_config_path() else {
        return Ok(false);
    };

    let points: Vec<String> = EQ_FREQS
        .iter()
        .enumerate()
        .map(|(i, freq)| {
            let db = bands.get(i).copied().unwrap_or(0).clamp(-12, 12);
            format!("{} {}", freq, db)
        })
        .collect();

    let ses_yoneticisi_eq_file = cfg_dir.join("ses_yoneticisi_eq.txt");
    let content = format!(
        "# Ses Yöneticisi (Tarus) 10-Band Equalizer\nGraphicEQ: {}\n",
        points.join("; ")
    );
    fs::write(&ses_yoneticisi_eq_file, content)
        .map_err(|e| format!("Equalizer APO yapılandırması yazılamadı: {}", e))?;

    let main_cfg = cfg_dir.join("config.txt");
    if let Ok(existing) = fs::read_to_string(&main_cfg) {
        if !existing.contains("ses_yoneticisi_eq.txt") {
            let updated = format!("{}\nInclude: ses_yoneticisi_eq.txt\n", existing.trim_end());
            let _ = fs::write(&main_cfg, updated);
        }
    }
    Ok(true)
}

// ---- Olay tabanlı izleme: ana seviye/sessiz (IAudioEndpointVolume bildirimi) + varsayılan cihaz değişimi ----
use std::sync::mpsc::{channel, Sender};
use std::sync::Arc;
use windows::core::implement;
use windows::Win32::Media::Audio::Endpoints::{IAudioEndpointVolumeCallback, IAudioEndpointVolumeCallback_Impl};
use windows::Win32::Media::Audio::{
    EDataFlow, ERole, IMMNotificationClient, IMMNotificationClient_Impl, AUDIO_VOLUME_NOTIFICATION_DATA, DEVICE_STATE,
};
use windows::Win32::UI::Shell::PropertiesSystem::PROPERTYKEY;

type Geri = Arc<dyn Fn(i32, bool) + Send + Sync>;

#[implement(IAudioEndpointVolumeCallback)]
struct SesBildirimi {
    f: Geri,
}

impl IAudioEndpointVolumeCallback_Impl for SesBildirimi_Impl {
    fn OnNotify(&self, pnotify: *mut AUDIO_VOLUME_NOTIFICATION_DATA) -> windows::core::Result<()> {
        if let Some(n) = unsafe { pnotify.as_ref() } {
            (self.f)(((n.fMasterVolume * 100.0).round() as i32).clamp(0, 100), n.bMuted.as_bool());
        }
        Ok(())
    }
}

#[implement(IMMNotificationClient)]
struct CihazBildirimi {
    tx: Sender<()>,
}

impl IMMNotificationClient_Impl for CihazBildirimi_Impl {
    fn OnDeviceStateChanged(&self, _id: &PCWSTR, _state: DEVICE_STATE) -> windows::core::Result<()> {
        Ok(())
    }
    fn OnDeviceAdded(&self, _id: &PCWSTR) -> windows::core::Result<()> {
        Ok(())
    }
    fn OnDeviceRemoved(&self, _id: &PCWSTR) -> windows::core::Result<()> {
        Ok(())
    }
    fn OnDefaultDeviceChanged(&self, flow: EDataFlow, role: ERole, _id: &PCWSTR) -> windows::core::Result<()> {
        if flow == eRender && role == eConsole {
            let _ = self.tx.send(());
        }
        Ok(())
    }
    fn OnPropertyValueChanged(&self, _id: &PCWSTR, _key: &PROPERTYKEY) -> windows::core::Result<()> {
        Ok(())
    }
}

/// Seviye/sessiz/varsayılan cihaz değişiminde `f(seviye, sessiz)` çağrılır (ilk çağrı hemen). Yoklama yok.
pub fn izle(f: impl Fn(i32, bool) + Send + Sync + 'static) {
    let f: Geri = Arc::new(f);
    std::thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, windows::Win32::System::Com::COINIT_MULTITHREADED);
        let Ok(enumr) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) else { return };
        let (tx, rx) = channel::<()>();
        let cihaz_cb: IMMNotificationClient = CihazBildirimi { tx }.into();
        let _ = enumr.RegisterEndpointNotificationCallback(&cihaz_cb);
        let ses_cb: IAudioEndpointVolumeCallback = SesBildirimi { f: f.clone() }.into();
        let mut bagli: Option<IAudioEndpointVolume> = None;
        loop {
            // (Yeniden) bağlan: eski uç noktadan ayrıl, yeni varsayılana kayıt ol, mevcut değeri bildir
            if let Some(old) = bagli.take() {
                let _ = old.UnregisterControlChangeNotify(&ses_cb);
            }
            if let Ok(dev) = enumr.GetDefaultAudioEndpoint(eRender, eConsole) {
                if let Ok(ep) = dev.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                    if ep.RegisterControlChangeNotify(&ses_cb).is_ok() {
                        if let (Ok(v), Ok(m)) = (ep.GetMasterVolumeLevelScalar(), ep.GetMute()) {
                            f(((v * 100.0).round() as i32).clamp(0, 100), m.as_bool());
                        }
                        bagli = Some(ep);
                    }
                }
            }
            if rx.recv().is_err() {
                break;
            }
            while rx.try_recv().is_ok() {}
        }
    });
}
