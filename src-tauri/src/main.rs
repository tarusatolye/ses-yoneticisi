#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if std::env::args().any(|a| a == "--probe") {
        ses_yoneticisi_lib::probe_cli();
        return;
    }
    ses_yoneticisi_lib::run();
}
