mod audio;
mod state;
#[cfg(target_os = "windows")]
mod tray_scroll;

use crate::audio::AudioState;
use crate::state::{apply_windows_startup, config_path, load_config, save_config, SesConfig, SesSettings};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, State};

const POPUP_WIDTH: f64 = 340.0;

struct AppState(Mutex<SesConfig>);

/// Açılır pencere (etiket "main") konumlandırma durumu.
struct PopupState {
    /// Tepsi simgesi dikdörtgeni (fiziksel px): x, y, w, h
    tray_rect: Mutex<Option<(f64, f64, f64, f64)>>,
    last_hidden: Mutex<Option<Instant>>,
}

#[tauri::command]
fn get_config_path() -> String {
    config_path().to_string_lossy().to_string()
}

#[tauri::command]
fn get_settings(state: State<AppState>) -> SesSettings {
    let cfg = state.0.lock().unwrap();
    cfg.settings.clone()
}

#[tauri::command]
fn update_settings(app: AppHandle, state: State<AppState>, settings: SesSettings) -> SesSettings {
    let mut cfg = state.0.lock().unwrap();
    let prev_startup = cfg.settings.start_at_login;
    cfg.settings = settings;
    if cfg.settings.start_at_login != prev_startup {
        apply_windows_startup(cfg.settings.start_at_login);
    }
    save_config(&cfg);
    let out = cfg.settings.clone();
    drop(cfg);
    let _ = app.emit("config-changed", ());
    out
}

/// Yalnız https:// adreslerini sistemin varsayılan tarayıcısında açar (kabuk çağrısı yok).
#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    if !url.starts_with("https://") || url.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("yalnız https adresleri açılır".into());
    }
    #[cfg(target_os = "macos")]
    let mut cmd = std::process::Command::new("open");
    #[cfg(target_os = "windows")]
    let mut cmd = {
        let mut c = std::process::Command::new("rundll32");
        c.arg("url.dll,FileProtocolHandler");
        c
    };
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let mut cmd = std::process::Command::new("xdg-open");
    cmd.arg(&url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_audio_state(state: State<AppState>) -> AudioState {
    let cfg = state.0.lock().unwrap();
    audio::get_state(&cfg.active_eq_profile_id, &cfg.eq_profiles)
}

#[tauri::command]
fn set_master_volume(volume: i32, muted: bool) -> Result<(), String> {
    audio::set_master_volume(volume, muted)
}

#[tauri::command]
fn set_default_device(device_id: String) -> Result<(), String> {
    audio::set_default_device(&device_id)
}

#[tauri::command]
fn set_input_volume(volume: i32, muted: bool) -> Result<(), String> {
    audio::set_input_volume(volume, muted)
}

#[tauri::command]
fn set_default_input_device(device_id: String) -> Result<(), String> {
    audio::set_default_input_device(&device_id)
}

#[tauri::command]
fn set_session_volume(session_id: String, volume: i32, muted: bool) -> Result<(), String> {
    audio::set_session_volume(&session_id, volume, muted)
}

#[tauri::command]
fn set_eq_profile(app: AppHandle, state: State<AppState>, profile_id: String, bands: Vec<i32>) -> Result<AudioState, String> {
    let (active_id, profiles) = {
        let mut cfg = state.0.lock().unwrap();
        cfg.active_eq_profile_id = profile_id.clone();
        for p in &mut cfg.eq_profiles {
            if p.id == profile_id {
                p.bands = bands.clone();
            }
        }
        save_config(&cfg);
        (cfg.active_eq_profile_id.clone(), cfg.eq_profiles.clone())
    };
    let _ = audio::apply_eq_bands(&bands)?;
    let _ = app.emit("config-changed", ());
    Ok(audio::get_state(&active_id, &profiles))
}

#[tauri::command]
fn resize_popup(app: AppHandle, height: f64) {
    if let Some(w) = app.get_webview_window("main") {
        let h = height.clamp(120.0, 900.0);
        let _ = w.set_size(LogicalSize::new(POPUP_WIDTH, h));
        if w.is_visible().unwrap_or(false) {
            position_popup(&app);
        }
    }
}

#[tauri::command]
fn open_settings(app: AppHandle) {
    show_window(&app, Some("ayarlar"));
}

// ------------------------------------------------------------------ pencere yönetimi

fn position_popup(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else { return };
    let rect = *app.state::<PopupState>().tray_rect.lock().unwrap();
    let Ok(size) = win.outer_size() else { return };
    let (w, h) = (size.width as f64, size.height as f64);
    let scale = win.scale_factor().unwrap_or(1.0);
    let gap = 6.0 * scale;

    let (cx, cy, ty, th) = match rect {
        Some((x, y, rw, rh)) => (x + rw / 2.0, y + rh / 2.0, y, rh),
        None => {
            // Tepsi konumu bilinmiyor: birincil ekranın sağ alt köşesi
            let Ok(Some(mon)) = app.primary_monitor() else { return };
            let p = mon.position();
            let s = mon.size();
            (
                p.x as f64 + s.width as f64 - w / 2.0 - 12.0 * scale,
                p.y as f64 + s.height as f64 - 1.0,
                p.y as f64 + s.height as f64 - 48.0 * scale,
                48.0 * scale,
            )
        }
    };
    let mon = app.monitor_from_point(cx, cy).ok().flatten().or_else(|| app.primary_monitor().ok().flatten());
    let (mx, my, mw, mh) = match &mon {
        Some(m) => (m.position().x as f64, m.position().y as f64, m.size().width as f64, m.size().height as f64),
        None => (0.0, 0.0, 1920.0, 1080.0),
    };
    let x = (cx - w / 2.0).clamp(mx + 8.0 * scale, (mx + mw - w - 8.0 * scale).max(mx));
    // Tepsi ekranın alt yarısındaysa (Windows) pencere yukarı, değilse (macOS menü çubuğu) aşağı açılır.
    let y = if cy > my + mh / 2.0 { ty - h - gap } else { ty + th + gap };
    let _ = win.set_position(tauri::PhysicalPosition::new(x.round() as i32, y.round() as i32));
}

fn show_popup(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else { return };
    position_popup(app);
    let _ = win.show();
    let _ = win.set_focus();
    let _ = app.emit("popup-shown", ());
}

fn toggle_popup(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else { return };
    if win.is_visible().unwrap_or(false) {
        let _ = win.hide();
        return;
    }
    // Odak kaybıyla az önce kapandıysa aynı tıklamada yeniden açma
    let recent = app
        .state::<PopupState>()
        .last_hidden
        .lock()
        .unwrap()
        .map(|t| t.elapsed() < Duration::from_millis(300))
        .unwrap_or(false);
    if !recent {
        show_popup(app);
    }
}

/// Ana pencereyi (EQ, Ayarlar, Hakkında) açar/öne getirir; açılır pencere kapanır.
/// macOS'ta pencere açıkken Dock simgesi görünür (Regular); kapanınca tepsi uygulamasına döner (Accessory).
fn show_window(app: &AppHandle, page: Option<&str>) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.hide();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
    }
    if let Some(w) = app.get_webview_window("pencere") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        if let Some(p) = page {
            let _ = w.emit("navigate", p.to_string());
        }
    }
}

pub fn probe_cli() {
    let cfg = load_config();
    let st = audio::get_state(&cfg.active_eq_profile_id, &cfg.eq_profiles);
    println!(
        "Ses Yöneticisi {} | Master={}% (Muted={}) | EQ={} (Available={}) | Devices={} | Sessions={}",
        env!("CARGO_PKG_VERSION"),
        st.master_volume,
        st.master_muted,
        st.equalizer_backend,
        st.equalizer_available,
        st.devices.len(),
        st.sessions.len()
    );
    for d in &st.devices {
        println!(" - Device: {} (Default={})", d.name, d.is_default);
    }
    println!(" Giriş: Volume={}% Muted={} | Devices={}", st.input_volume, st.input_muted, st.input_devices.len());
    for d in &st.input_devices {
        println!(" - Input: {} (Default={})", d.name, d.is_default);
    }
    for s in &st.sessions {
        println!(" - Session: {} [pid={}] Vol={}% Muted={}", s.name, s.process_id, s.volume, s.muted);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial = load_config();
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(AppState(Mutex::new(initial)))
        .manage(PopupState { tray_rect: Mutex::new(None), last_hidden: Mutex::new(None) })
        .setup(|app| {
            // Tepsi uygulaması: macOS'ta Dock simgesi yalnız ana pencere açıkken görünür.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let en = app.state::<AppState>().0.lock().map(|c| c.settings.language == "en").unwrap_or(false);
            let (open_l, quit_l) = if en { ("Open", "Quit") } else { ("Aç", "Çık") };
            let open_item = MenuItem::with_id(app, "open_app", open_l, true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", quit_l, true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

            let tray_bytes: &[u8] = {
                #[cfg(target_os = "windows")]
                {
                    let light_taskbar = {
                        use windows::Win32::System::Registry::{
                            RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD,
                        };
                        let sub: Vec<u16> =
                            "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize\0"
                                .encode_utf16()
                                .collect();
                        let val_name: Vec<u16> =
                            "SystemUsesLightTheme\0".encode_utf16().collect();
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
                    };
                    if light_taskbar {
                        include_bytes!("../icons/tray-dark.png")
                    } else {
                        include_bytes!("../icons/tray-white.png")
                    }
                }
                #[cfg(not(target_os = "windows"))]
                {
                    include_bytes!("../icons/tray-template.png")
                }
            };

            let mut tray_builder = TrayIconBuilder::with_id("main")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("Ses Yöneticisi · Ses Mikseri & Ekolayzır");
            if let Ok(img) = tauri::image::Image::from_bytes(tray_bytes) {
                #[cfg(target_os = "macos")]
                {
                    tray_builder = tray_builder.icon_templated(img);
                }
                #[cfg(not(target_os = "macos"))]
                {
                    tray_builder = tray_builder.icon(img);
                }
            } else if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _tray = tray_builder
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open_app" => show_window(app, None),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        rect,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        let scale = app
                            .get_webview_window("main")
                            .and_then(|w| w.scale_factor().ok())
                            .unwrap_or(1.0);
                        let p = rect.position.to_physical::<f64>(scale);
                        let sz = rect.size.to_physical::<f64>(scale);
                        *app.state::<PopupState>().tray_rect.lock().unwrap() = Some((p.x, p.y, sz.width, sz.height));
                        toggle_popup(app);
                    }
                })
                .build(app)?;

            #[cfg(target_os = "windows")]
            tray_scroll::baslat(_tray);

            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::Focused(false) if window.label() == "main" => {
                let _ = window.hide();
                *window.app_handle().state::<PopupState>().last_hidden.lock().unwrap() = Some(Instant::now());
            }
            tauri::WindowEvent::CloseRequested { api, .. } if window.label() == "pencere" => {
                // Kapatınca uygulama tepside kalır; Dock simgesi kalkar.
                api.prevent_close();
                let _ = window.hide();
                #[cfg(target_os = "macos")]
                {
                    let _ = window.app_handle().set_activation_policy(tauri::ActivationPolicy::Accessory);
                }
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            get_config_path,
            open_external,
            update_settings,
            get_audio_state,
            set_master_volume,
            set_default_device,
            set_input_volume,
            set_default_input_device,
            set_session_volume,
            set_eq_profile,
            resize_popup,
            open_settings
        ])
        .build(tauri::generate_context!())
        .expect("error while building ses-yoneticisi")
        .run(|handle, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                // Dock simgesine tıklama: ana pencere
                show_window(handle, None);
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (handle, event);
        });
}
