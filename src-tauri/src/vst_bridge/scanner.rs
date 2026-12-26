use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use walkdir::WalkDir;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScannedNativePlugin {
    pub id: String,
    pub name: String,
    pub vendor: String,
    pub version: String,
    pub format: String,   // "vst3" | "clap" | "vst2"
    pub category: String, // "instrument" | "effect"
    pub arch: String,     // "x64" | "x86" | "unknown"
    pub compatible: bool,
    pub path: String,
    pub class_ids: Vec<String>,
}

pub fn default_windows_plugin_dirs() -> Vec<String> {
    vec![
        r"C:\Program Files\Common Files\VST3".to_string(),
        r"C:\Program Files\VSTplugins".to_string(),
        r"C:\Program Files (x86)\VSTplugins".to_string(),
        r"C:\Program Files\Common Files\CLAP".to_string(),
    ]
}

/// Safely inspects a Windows PE binary header to distinguish 64-bit (x64) from legacy 32-bit (x86).
pub fn inspect_pe_arch(binary_path: &Path) -> String {
    let mut file = match File::open(binary_path) {
        Ok(f) => f,
        Err(_) => return "unknown".to_string(),
    };

    let mut dos_hdr = [0u8; 64];
    if file.read_exact(&mut dos_hdr).is_err() {
        return "unknown".to_string();
    }
    if &dos_hdr[0..2] != b"MZ" {
        return "unknown".to_string();
    }

    let pe_offset = u32::from_le_bytes([dos_hdr[60], dos_hdr[61], dos_hdr[62], dos_hdr[63]]) as u64;
    if file.seek(SeekFrom::Start(pe_offset)).is_err() {
        return "unknown".to_string();
    }

    let mut pe_hdr = [0u8; 6];
    if file.read_exact(&mut pe_hdr).is_err() {
        return "unknown".to_string();
    }
    if &pe_hdr[0..4] != b"PE\0\0" {
        return "unknown".to_string();
    }

    let machine = u16::from_le_bytes([pe_hdr[4], pe_hdr[5]]);
    match machine {
        0x8664 => "x64".to_string(),
        0x014c => "x86".to_string(),
        0xaa64 => "arm64".to_string(),
        _ => "unknown".to_string(),
    }
}

fn parse_vst3_moduleinfo(bundle_dir: &Path) -> Option<(String, String, String, String, Vec<String>)> {
    let info_path = bundle_dir
        .join("Contents")
        .join("Resources")
        .join("moduleinfo.json");
    let raw = fs::read_to_string(info_path).ok()?;
    let json: serde_json::Value = serde_json::from_str(&raw).ok()?;

    let name = json
        .get("Name")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let version = json
        .get("Version")
        .and_then(|v| v.as_str())
        .unwrap_or("1.0.0")
        .to_string();
    let vendor = json
        .get("Factory Info")
        .and_then(|f| f.get("Vendor"))
        .and_then(|v| v.as_str())
        .unwrap_or("Unknown Vendor")
        .to_string();

    let mut category = "effect".to_string();
    let mut class_ids = Vec::new();
    if let Some(classes) = json.get("Classes").and_then(|c| c.as_array()) {
        for cls in classes {
            if let Some(cid) = cls.get("CID").and_then(|v| v.as_str()) {
                class_ids.push(cid.to_string());
            }
            if let Some(sub) = cls.get("Sub Categories").and_then(|v| v.as_array()) {
                for s in sub {
                    if s.as_str().map(|x| x.to_lowercase().contains("instrument")).unwrap_or(false) {
                        category = "instrument".to_string();
                    }
                }
            }
        }
    }

    Some((name, vendor, version, category, class_ids))
}

fn find_vst3_binary_inside_bundle(bundle_dir: &Path) -> Option<PathBuf> {
    let x64_dir = bundle_dir.join("Contents").join("x86_64-win");
    if x64_dir.is_dir() {
        if let Ok(entries) = fs::read_dir(x64_dir) {
            for e in entries.flatten() {
                if e.path().extension().and_then(|s| s.to_str()) == Some("vst3") {
                    return Some(e.path());
                }
            }
        }
    }
    None
}

pub fn scan_plugin_directories(custom_dirs: &[String]) -> Vec<ScannedNativePlugin> {
    let mut dirs = default_windows_plugin_dirs();
    for d in custom_dirs {
        if !dirs.contains(d) {
            dirs.push(d.clone());
        }
    }

    let mut results = Vec::new();
    let mut seen_paths = std::collections::HashSet::new();

    for dir_str in dirs {
        let root = Path::new(&dir_str);
        if !root.exists() {
            continue;
        }

        for entry in WalkDir::new(root).max_depth(4).into_iter().flatten() {
            let path = entry.path();
            let ext = path
                .extension()
                .and_then(|e| e.to_str())
                .map(|s| s.to_lowercase())
                .unwrap_or_default();

            if ext != "vst3" && ext != "clap" && ext != "dll" {
                continue;
            }
            // Skip nested binaries inside an already-scanned .vst3 bundle directory
            if path.components().any(|c| {
                let s = c.as_os_str().to_string_lossy();
                s.ends_with(".vst3") && Path::new(&*s) != path.file_name().map(Path::new).unwrap_or(Path::new(""))
            }) {
                continue;
            }

            let path_str = path.to_string_lossy().to_string();
            if !seen_paths.insert(path_str.clone()) {
                continue;
            }

            let stem = path
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Unknown Plugin")
                .to_string();

            let mut name = stem.clone();
            let mut vendor = "Local Plugin".to_string();
            let mut version = "1.0.0".to_string();
            let mut category = "effect".to_string();
            let mut class_ids = Vec::new();

            let binary_for_pe = if ext == "vst3" && path.is_dir() {
                if let Some((mi_name, mi_vendor, mi_ver, mi_cat, mi_cids)) =
                    parse_vst3_moduleinfo(path)
                {
                    if !mi_name.is_empty() {
                        name = mi_name;
                    }
                    vendor = mi_vendor;
                    version = mi_ver;
                    category = mi_cat;
                    class_ids = mi_cids;
                }
                find_vst3_binary_inside_bundle(path).unwrap_or_else(|| path.to_path_buf())
            } else {
                path.to_path_buf()
            };

            let arch = if binary_for_pe.is_file() {
                inspect_pe_arch(&binary_for_pe)
            } else {
                "unknown".to_string()
            };
            let compatible = arch != "x86"; // Protect 64-bit host from 32-bit DLL crashes

            let format = if ext == "dll" {
                "vst2".to_string()
            } else {
                ext
            };

            results.push(ScannedNativePlugin {
                id: format!("native-{}", results.len() + 1),
                name,
                vendor,
                version,
                format,
                category,
                arch,
                compatible,
                path: path_str,
                class_ids,
            });
        }
    }

    results
}
