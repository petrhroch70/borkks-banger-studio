use midir::{Ignore, MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection};
use serde::Serialize;
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeMidiDevice {
    pub id: String,
    pub name: String,
    pub direction: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct NativeMidiPayload {
    device_id: String,
    device_name: String,
    data: Vec<u8>,
}

#[derive(Default)]
pub struct NativeMidiState {
    inputs: Mutex<HashMap<String, MidiInputConnection<()>>>,
    outputs: Mutex<HashMap<String, MidiOutputConnection>>,
}

#[tauri::command]
pub fn midi_list_devices() -> Result<Vec<NativeMidiDevice>, String> {
    let mut devices = Vec::new();

    if let Ok(midi_in) = MidiInput::new("BBS-Scan-In") {
        for (idx, port) in midi_in.ports().iter().enumerate() {
            let name = midi_in
                .port_name(port)
                .unwrap_or_else(|_| format!("MIDI Input {}", idx + 1));
            devices.push(NativeMidiDevice {
                id: format!("win-in-{idx}-{name}"),
                name,
                direction: "input".to_string(),
            });
        }
    }

    if let Ok(midi_out) = MidiOutput::new("BBS-Scan-Out") {
        for (idx, port) in midi_out.ports().iter().enumerate() {
            let name = midi_out
                .port_name(port)
                .unwrap_or_else(|_| format!("MIDI Output {}", idx + 1));
            devices.push(NativeMidiDevice {
                id: format!("win-out-{idx}-{name}"),
                name,
                direction: "output".to_string(),
            });
        }
    }

    Ok(devices)
}

#[tauri::command]
pub fn midi_connect_all(
    app: AppHandle,
    state: State<'_, NativeMidiState>,
) -> Result<Vec<NativeMidiDevice>, String> {
    let devices = midi_list_devices()?;

    let mut active_inputs = state
        .inputs
        .lock()
        .map_err(|_| "Failed to lock MIDI inputs".to_string())?;

    // Drop stale connections that are no longer present
    let current_in_ids: Vec<String> = devices
        .iter()
        .filter(|d| d.direction == "input")
        .map(|d| d.id.clone())
        .collect();
    active_inputs.retain(|id, _| current_in_ids.contains(id));

    // Open any newly connected Windows MIDI input ports
    if let Ok(probe_in) = MidiInput::new("BBS-Probe-In") {
        let ports = probe_in.ports();
        for (idx, port) in ports.iter().enumerate() {
            let name = probe_in
                .port_name(port)
                .unwrap_or_else(|_| format!("MIDI Input {}", idx + 1));
            let dev_id = format!("win-in-{idx}-{name}");
            if active_inputs.contains_key(&dev_id) {
                continue;
            }
            if let Ok(mut conn_in) = MidiInput::new("BBS-In") {
                conn_in.ignore(Ignore::None);
                let conn_ports = conn_in.ports();
                if let Some(target_port) = conn_ports.get(idx) {
                    let app_clone = app.clone();
                    let id_clone = dev_id.clone();
                    let name_clone = name.clone();
                    if let Ok(conn) = conn_in.connect(
                        target_port,
                        &format!("bbs-in-{idx}"),
                        move |_stamp, message, _| {
                            if !message.is_empty() {
                                let _ = app_clone.emit(
                                    "bbs-midi-message",
                                    NativeMidiPayload {
                                        device_id: id_clone.clone(),
                                        device_name: name_clone.clone(),
                                        data: message.to_vec(),
                                    },
                                );
                            }
                        },
                        (),
                    ) {
                        active_inputs.insert(dev_id, conn);
                    }
                }
            }
        }
    }

    Ok(devices)
}

#[tauri::command]
pub fn midi_send(
    state: State<'_, NativeMidiState>,
    output_id: String,
    bytes: Vec<u8>,
) -> Result<bool, String> {
    let mut active_outputs = state
        .outputs
        .lock()
        .map_err(|_| "Failed to lock MIDI outputs".to_string())?;

    if !active_outputs.contains_key(&output_id) {
        if let Ok(midi_out) = MidiOutput::new("BBS-Out") {
            let ports = midi_out.ports();
            let mut matched_idx = None;
            for (idx, port) in ports.iter().enumerate() {
                let name = midi_out
                    .port_name(port)
                    .unwrap_or_else(|_| format!("MIDI Output {}", idx + 1));
                if format!("win-out-{idx}-{name}") == output_id {
                    matched_idx = Some(idx);
                    break;
                }
            }
            if let Some(idx) = matched_idx {
                if let Some(port) = ports.get(idx) {
                    if let Ok(conn) = midi_out.connect(port, &format!("bbs-out-{idx}")) {
                        active_outputs.insert(output_id.clone(), conn);
                    }
                }
            }
        }
    }

    if let Some(conn) = active_outputs.get_mut(&output_id) {
        if conn.send(&bytes).is_ok() {
            return Ok(true);
        }
        // Connection dropped (unplugged) — remove from cache
        active_outputs.remove(&output_id);
    }
    Ok(false)
}
