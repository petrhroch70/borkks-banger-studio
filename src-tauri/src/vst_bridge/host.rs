use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::State;

use super::scanner::{scan_plugin_directories, ScannedNativePlugin};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginSlotState {
    pub slot_id: String,
    pub plugin_id: String,
    pub plugin_name: String,
    pub format: String,
    pub bypassed: bool,
    pub parameters: HashMap<String, f32>,
}

#[derive(Default)]
pub struct VstHostState {
    pub custom_folders: Mutex<Vec<String>>,
    pub catalog: Mutex<Vec<ScannedNativePlugin>>,
    pub slots: Mutex<Vec<PluginSlotState>>,
}

#[tauri::command]
pub fn vst_scan_plugins(state: State<'_, VstHostState>) -> Result<Vec<ScannedNativePlugin>, String> {
    let folders = state
        .custom_folders
        .lock()
        .map_err(|_| "Failed to lock custom_folders".to_string())?
        .clone();
    let scanned = scan_plugin_directories(&folders);
    if let Ok(mut cat) = state.catalog.lock() {
        *cat = scanned.clone();
    }
    Ok(scanned)
}

#[tauri::command]
pub fn vst_add_custom_folder(
    state: State<'_, VstHostState>,
    folder_path: String,
) -> Result<Vec<String>, String> {
    let clean = folder_path.trim().to_string();
    if clean.is_empty() {
        return Err("Empty folder path".to_string());
    }
    let mut folders = state
        .custom_folders
        .lock()
        .map_err(|_| "Failed to lock custom_folders".to_string())?;
    if !folders.contains(&clean) {
        folders.push(clean);
    }
    Ok(folders.clone())
}

#[tauri::command]
pub fn vst_get_slots(state: State<'_, VstHostState>) -> Result<Vec<PluginSlotState>, String> {
    let slots = state
        .slots
        .lock()
        .map_err(|_| "Failed to lock slots".to_string())?;
    Ok(slots.clone())
}

#[tauri::command]
pub fn vst_load_plugin(
    state: State<'_, VstHostState>,
    plugin_id: String,
) -> Result<PluginSlotState, String> {
    let found = {
        let catalog = state
            .catalog
            .lock()
            .map_err(|_| "Failed to lock catalog".to_string())?;
        catalog.iter().find(|p| p.id == plugin_id).cloned()
    };

    let plugin = found.ok_or_else(|| format!("Plugin {plugin_id} not found in scan catalog"))?;
    if !plugin.compatible {
        return Err(format!(
            "Plugin {} is 32-bit (x86) and safely blocked on 64-bit host",
            plugin.name
        ));
    }

    let mut params = HashMap::new();
    params.insert("mix".to_string(), 0.75);
    params.insert("drive".to_string(), 0.5);

    let slot = PluginSlotState {
        slot_id: format!("slot-{}", plugin.id),
        plugin_id: plugin.id,
        plugin_name: plugin.name,
        format: plugin.format,
        bypassed: false,
        parameters: params,
    };

    let mut slots = state
        .slots
        .lock()
        .map_err(|_| "Failed to lock slots".to_string())?;
    slots.retain(|s| s.slot_id != slot.slot_id);
    slots.push(slot.clone());
    Ok(slot)
}

#[tauri::command]
pub fn vst_unload_plugin(state: State<'_, VstHostState>, slot_id: String) -> Result<(), String> {
    let mut slots = state
        .slots
        .lock()
        .map_err(|_| "Failed to lock slots".to_string())?;
    slots.retain(|s| s.slot_id != slot_id);
    Ok(())
}

#[tauri::command]
pub fn vst_set_parameter(
    state: State<'_, VstHostState>,
    slot_id: String,
    param_id: String,
    value: f32,
) -> Result<(), String> {
    let mut slots = state
        .slots
        .lock()
        .map_err(|_| "Failed to lock slots".to_string())?;
    let slot = slots
        .iter_mut()
        .find(|s| s.slot_id == slot_id)
        .ok_or_else(|| format!("Slot {slot_id} not found"))?;
    slot.parameters.insert(param_id, value.clamp(0.0, 1.0));
    Ok(())
}
