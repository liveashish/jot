mod notes;
mod settings;

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

/// Change the global hotkey at runtime and persist it.
#[tauri::command]
fn set_hotkey(app: AppHandle, accelerator: String) -> Result<(), String> {
    let shortcut: Shortcut = accelerator
        .parse()
        .map_err(|_| format!("invalid hotkey: {accelerator}"))?;
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();
    gs.register(shortcut).map_err(|e| e.to_string())?;
    let mut s = settings::load();
    s.hotkey = accelerator;
    settings::save(&s);
    Ok(())
}

/// Temporarily unregister the global hotkey (while recording a new one).
#[tauri::command]
fn suspend_hotkey(app: AppHandle) {
    let _ = app.global_shortcut().unregister_all();
}

/// Re-register the saved global hotkey.
#[tauri::command]
fn resume_hotkey(app: AppHandle) {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();
    if let Ok(s) = settings::load().hotkey.parse::<Shortcut>() {
        let _ = gs.register(s);
    }
}

/// Toggle launch-at-login and persist it.
#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    use tauri_plugin_autostart::ManagerExt;
    let mgr = app.autolaunch();
    if enabled {
        mgr.enable().map_err(|e| e.to_string())?;
    } else {
        mgr.disable().map_err(|e| e.to_string())?;
    }
    let mut s = settings::load();
    s.launch_at_login = enabled;
    settings::save(&s);
    Ok(())
}

fn toggle_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        if win.is_visible().unwrap_or(false) {
            let _ = win.hide();
        } else {
            let _ = win.show();
            let _ = win.set_focus();
        }
    }
}

fn show_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    // Any registered hotkey toggles the floating window.
                    if event.state == ShortcutState::Pressed {
                        toggle_window(app);
                    }
                })
                .build(),
        )
        .on_window_event(|window, event| {
            // Never destroy the window (Cmd+W / close) — just hide it so the app
            // stays resident and can be re-summoned with ⌥N or the tray icon.
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .invoke_handler(tauri::generate_handler![
            notes::list_notes,
            notes::read_note,
            notes::write_note,
            notes::create_note,
            notes::delete_note,
            notes::search_notes,
            notes::open_external,
            notes::mark_viewed,
            settings::get_settings,
            set_hotkey,
            set_autostart,
            suspend_hotkey,
            resume_hotkey
        ])
        .setup(|app| {
            // Menu-bar-only app: no Dock icon.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            // Apply saved settings: global hotkey + launch-at-login.
            let cfg = settings::load();
            if let Ok(shortcut) = cfg.hotkey.parse::<Shortcut>() {
                let _ = app.global_shortcut().register(shortcut);
            }
            {
                use tauri_plugin_autostart::ManagerExt;
                let mgr = app.autolaunch();
                let _ = if cfg.launch_at_login {
                    mgr.enable()
                } else {
                    mgr.disable()
                };
            }

            // Menu-bar tray icon + menu.
            let show_i = MenuItem::with_id(app, "show", "Show Jot", true, None::<&str>)?;
            let new_i = MenuItem::with_id(app, "new", "New Note", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit Jot", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &new_i, &quit_i])?;

            let _tray = TrayIconBuilder::with_id("jot-tray")
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "new" => {
                        show_window(app);
                        let _ = app.emit("new-note", ());
                    }
                    "show" => show_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_window(tray.app_handle());
                    }
                })
                .build(app)?;

            // Show the window on launch so opening the app always reveals it
            // (the ⌥N hotkey needs macOS Accessibility permission first, so we
            // never rely on it for the very first launch).
            show_window(app.handle());

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Jot");
}
