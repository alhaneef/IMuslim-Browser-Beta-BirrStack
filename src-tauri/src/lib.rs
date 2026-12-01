//! IMuslim Browser native core (Tauri 2).
//! BismiLLAH Ar-Rahman Ar-Raheem.
//!
//! The only bridge between the web layer and this machine (ARCHITECTURE
//! Section 5): validated, bounds-checked command families — notifications,
//! the OS credential vault (keyring), and atomic session persistence. No
//! eval, no shell-execution, no arbitrary-file commands exist. The UI layer
//! reaches these only through the capability allowlist (SPEC 15.2).

use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::Manager;
use tauri_plugin_notification::NotificationExt;

const SESSION_FILE_MAX_BYTES: u64 = 5 * 1024 * 1024;
const KEY_MAX: usize = 128;
const VALUE_MAX: usize = 64 * 1024;
const TITLE_MAX: usize = 80;
const BODY_MAX: usize = 400;

fn validate_key(key: &str) -> Result<(), String> {
    if key.is_empty() || key.len() > KEY_MAX {
        return Err("storage: key must be 1..=128 characters".into());
    }
    if !key
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' || c == ':')
    {
        return Err("storage: key contains forbidden characters".into());
    }
    Ok(())
}

fn validate_value(value: &str) -> Result<(), String> {
    if value.len() > VALUE_MAX {
        return Err("storage: value exceeds 64 KiB".into());
    }
    Ok(())
}

fn session_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("session: app data dir unavailable: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("session: cannot create data dir: {e}"))?;
    Ok(dir.join("session.json"))
}

/// Atomic write (temp file + rename) so a crash never corrupts the session.
fn atomic_write(path: &PathBuf, data: &str) -> Result<(), String> {
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, data).map_err(|e| format!("session: write failed: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| format!("session: rename failed: {e}"))?;
    Ok(())
}

#[derive(Serialize, Deserialize)]
struct SessionEnvelope {
    schema_version: u32,
    data: serde_json::Value,
}

#[tauri::command]
fn session_save(app: tauri::AppHandle, data: serde_json::Value) -> Result<(), String> {
    let serialized = serde_json::to_string(&data).map_err(|e| format!("session: serialize failed: {e}"))?;
    if serialized.len() as u64 > SESSION_FILE_MAX_BYTES {
        return Err("session: envelope exceeds 5 MiB".into());
    }
    let envelope = SessionEnvelope {
        schema_version: 1,
        data,
    };
    let text = serde_json::to_string(&envelope).map_err(|e| format!("session: serialize failed: {e}"))?;
    let path = session_path(&app)?;
    atomic_write(&path, &text)
}

#[tauri::command]
fn session_load(app: tauri::AppHandle) -> Result<Option<serde_json::Value>, String> {
    let path = session_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let text = fs::read_to_string(&path).map_err(|e| format!("session: read failed: {e}"))?;
    let envelope: SessionEnvelope =
        serde_json::from_str(&text).map_err(|e| format!("session: envelope malformed: {e}"))?;
    if envelope.schema_version != 1 {
        return Err("session: unknown schema version".into());
    }
    Ok(Some(envelope.data))
}

#[tauri::command]
fn notify_desktop(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
    if title.is_empty() || title.len() > TITLE_MAX {
        return Err("notify: title must be 1..=80 characters".into());
    }
    if body.is_empty() || body.len() > BODY_MAX {
        return Err("notify: body must be 1..=400 characters".into());
    }
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| format!("notify: failed: {e}"))
}

#[tauri::command]
fn secure_set(key: String, value: String) -> Result<(), String> {
    validate_key(&key)?;
    validate_value(&value)?;
    let entry = keyring::Entry::new("com.imuslim.browser", &key)
        .map_err(|e| format!("secure: keyring unavailable: {e}"))?;
    entry
        .set_password(&value)
        .map_err(|e| format!("secure: set failed: {e}"))
}

#[tauri::command]
fn secure_get(key: String) -> Result<Option<String>, String> {
    validate_key(&key)?;
    let entry = keyring::Entry::new("com.imuslim.browser", &key)
        .map_err(|e| format!("secure: keyring unavailable: {e}"))?;
    match entry.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(format!("secure: get failed: {e}")),
    }
}

#[tauri::command]
fn secure_delete(key: String) -> Result<(), String> {
    validate_key(&key)?;
    let entry = keyring::Entry::new("com.imuslim.browser", &key)
        .map_err(|e| format!("secure: keyring unavailable: {e}"))?;
    match entry.delete_credential() {
        Ok(()) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("secure: delete failed: {e}")),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_notification::init());
    // Single-instance is desktop-only: the plugin crate does not compile on
    // Android/iOS (dependency is target-gated in Cargo.toml).
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        // A second launch focuses the existing window (SPEC 5.7).
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.set_focus();
        }
    }));
    builder
        .invoke_handler(tauri::generate_handler![
            session_save,
            session_load,
            notify_desktop,
            secure_set,
            secure_get,
            secure_delete
        ])
        .run(tauri::generate_context!())
        .expect("error while running IMuslim Browser");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_bad_keys() {
        assert!(validate_key("").is_err());
        assert!(validate_key(&"k".repeat(KEY_MAX + 1)).is_err());
        assert!(validate_key("good.key-1_2:3").is_ok());
        assert!(validate_key("bad key with space").is_err());
        assert!(validate_key("../escape").is_err());
    }

    #[test]
    fn rejects_oversized_values() {
        assert!(validate_value(&"v".repeat(VALUE_MAX + 1)).is_err());
        assert!(validate_value("fine").is_ok());
    }

    #[test]
    fn atomic_write_roundtrips_and_replaces() {
        let dir = std::env::temp_dir().join("imuslim-session-test");
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("session.json");
        atomic_write(&path, "{\"a\":1}").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "{\"a\":1}");
        atomic_write(&path, "{\"a\":2}").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "{\"a\":2}");
        let _ = fs::remove_file(&path);
    }
}
