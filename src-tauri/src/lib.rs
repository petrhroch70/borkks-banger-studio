mod midi_bridge;
mod vst_bridge;

use midi_bridge::{midi_connect_all, midi_list_devices, midi_send, NativeMidiState};

use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use vst_bridge::host::{
    vst_add_custom_folder, vst_get_slots, vst_load_plugin, vst_scan_plugins, vst_set_parameter,
    vst_unload_plugin, VstHostState,
};

fn sanitize_segment(input: &str) -> String {
    input
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(64)
        .collect()
}

fn resolve_storage_dir(app: &AppHandle, namespace: &str) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Unable to resolve app_data_dir: {e}"))?;
    let safe_ns = sanitize_segment(namespace);
    if safe_ns.is_empty() {
        return Err("Invalid storage namespace".to_string());
    }
    let dir = base.join("BorkksBangerStudio").join(safe_ns);
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create storage directory: {e}"))?;
    Ok(dir)
}

#[tauri::command]
fn get_runtime_info() -> serde_json::Value {
    serde_json::json!({
        "platform": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "version": "1.1.0",
        "vstBridgeAvailable": true
    })
}

#[tauri::command]
fn bbs_storage_get(app: AppHandle, namespace: String, key: String) -> Result<Option<String>, String> {
    let dir = resolve_storage_dir(&app, &namespace)?;
    let safe_key = sanitize_segment(&key);
    if safe_key.is_empty() {
        return Ok(None);
    }
    let path = dir.join(format!("{safe_key}.json"));
    if !path.exists() {
        return Ok(None);
    }
    fs::read_to_string(path)
        .map(Some)
        .map_err(|e| format!("Storage read failed: {e}"))
}

#[tauri::command]
fn bbs_storage_set(
    app: AppHandle,
    namespace: String,
    key: String,
    json_value: String,
) -> Result<(), String> {
    let dir = resolve_storage_dir(&app, &namespace)?;
    let safe_key = sanitize_segment(&key);
    if safe_key.is_empty() {
        return Err("Invalid storage key".to_string());
    }
    let path = dir.join(format!("{safe_key}.json"));
    fs::write(path, json_value).map_err(|e| format!("Storage write failed: {e}"))
}

#[tauri::command]
fn bbs_storage_remove(app: AppHandle, namespace: String, key: String) -> Result<(), String> {
    let dir = resolve_storage_dir(&app, &namespace)?;
    let safe_key = sanitize_segment(&key);
    if safe_key.is_empty() {
        return Ok(());
    }
    let path = dir.join(format!("{safe_key}.json"));
    if path.exists() {
        fs::remove_file(path).map_err(|e| format!("Storage remove failed: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn bbs_storage_list(app: AppHandle, namespace: String) -> Result<Vec<String>, String> {
    let dir = resolve_storage_dir(&app, &namespace)?;
    let mut keys = Vec::new();
    let entries = fs::read_dir(dir).map_err(|e| format!("Storage list failed: {e}"))?;
    for entry in entries.flatten() {
        if let Some(name) = entry.file_name().to_str() {
            if let Some(stem) = name.strip_suffix(".json") {
                keys.push(stem.to_string());
            }
        }
    }
    Ok(keys)
}

#[tauri::command]
fn bbs_save_binary_file(
    app: AppHandle,
    default_name: String,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    let safe_name: String = default_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == '.')
        .take(96)
        .collect();
    let file_name = if safe_name.is_empty() {
        "banger-export.bin".to_string()
    } else {
        safe_name
    };

    // Show native Windows Save File dialog via tauri-plugin-dialog
    let chosen = app
        .dialog()
        .file()
        .set_file_name(&file_name)
        .blocking_save_file();

    match chosen {
        Some(file_path) => {
            let target = file_path
                .into_path()
                .map_err(|e| format!("Invalid save path: {e}"))?;
            fs::write(&target, bytes).map_err(|e| format!("Binary export write failed: {e}"))?;
            Ok(Some(target.to_string_lossy().to_string()))
        }
        None => Ok(None),
    }
}

#[tauri::command]
fn bbs_open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http/https external URLs are permitted".to_string());
    }
    if trimmed.chars().any(|c| c.is_control() || c == '"' || c == '`' || c == '\'') {
        return Err("Invalid characters in URL".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", trimmed])
            .spawn()
            .map_err(|e| format!("Failed to open URL in Windows browser: {e}"))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open URL on macOS: {e}"))?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open URL on Linux: {e}"))?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(VstHostState::default())
        .manage(NativeMidiState::default())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_runtime_info,
            bbs_storage_get,
            bbs_storage_set,
            bbs_storage_remove,
            bbs_storage_list,
            bbs_save_binary_file,
            bbs_open_external_url,
            midi_list_devices,
            midi_connect_all,
            midi_send,
            vst_scan_plugins,
            vst_add_custom_folder,
            vst_get_slots,
            vst_load_plugin,
            vst_unload_plugin,
            vst_set_parameter
        ])
        .run(tauri::generate_context!())
        .expect("error while running BORKK'S BANGER STUDIO");
}
