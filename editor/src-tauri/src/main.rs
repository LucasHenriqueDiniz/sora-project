// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! The desktop side of the editor only moves files. What they mean lives in core/.

use serde::Serialize;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;
use tauri::Manager;

const STORY_FILE: &str = "story.json";
const ART_FOLDERS: [&str; 8] = ["places", "people", "items", "games", "videos", "music", "sounds", "voices"];
/// The stories that come with the editor, in the folder `samples` next to it.
const SAMPLES: [&str; 2] = ["a-day-with-rin", "tour"];

type Files = BTreeMap<String, u64>;

#[derive(Serialize)]
struct Story {
    texts: BTreeMap<String, String>,
    /// Every file with when it last changed, in milliseconds.
    files: Files,
}

/// Where new stories go when nobody picks another place.
#[tauri::command]
fn stories_folder(app: tauri::AppHandle) -> Result<String, String> {
    let documents = app.path().document_dir().map_err(|e| e.to_string())?;
    Ok(documents.join("Sora").to_string_lossy().into_owned())
}

#[tauri::command]
async fn read_story(app: tauri::AppHandle, path: String) -> Result<Story, String> {
    let folder = story_folder(&path)?;
    // The window may show the pictures of the stories it opened, and of no other folder.
    app.asset_protocol_scope().allow_directory(&folder, true).map_err(|e| e.to_string())?;
    let files = files_in(&folder)?;
    let mut texts = BTreeMap::new();
    for file in files.keys().filter(|file| is_text(file)) {
        let text = fs::read_to_string(folder.join(file)).map_err(|e| format!("Could not read {}: {}", file, e))?;
        texts.insert(file.clone(), text);
    }
    Ok(Story { texts, files })
}

#[tauri::command]
async fn list_files(path: String) -> Result<Files, String> {
    files_in(&story_folder(&path)?)
}

#[tauri::command]
async fn write_text(path: String, file: String, text: String) -> Result<(), String> {
    if !is_text(&file) {
        return Err(format!("The editor does not write {}.", file));
    }
    write_safely(&story_folder(&path)?.join(file), text.as_bytes())
}

#[tauri::command]
async fn import_file(path: String, file: String, data: Vec<u8>) -> Result<(), String> {
    let art = file.split('/').next().is_some_and(|folder| ART_FOLDERS.contains(&folder));
    if !art || !is_inside(&file) {
        return Err(format!("The editor does not write {}.", file));
    }
    write_safely(&story_folder(&path)?.join(file), &data)
}

/// Makes a folder with a story inside. Never touches a folder that has something in it.
#[tauri::command]
async fn create_story(folder: String, name: String, texts: BTreeMap<String, String>) -> Result<String, String> {
    if !is_inside(&name) || name.contains('/') {
        return Err(format!("A folder cannot be called {}.", name));
    }
    let story = Path::new(&folder).join(name);
    if !is_empty(&story) {
        return Err(format!("{} already exists and is not empty.", story.display()));
    }
    for (file, text) in texts.iter().filter(|(file, _)| is_text(file)) {
        write_safely(&story.join(file), text.as_bytes())?;
    }
    Ok(story.to_string_lossy().into_owned())
}

/// Puts a copy of a sample where it can be changed, or gives back the copy made before.
#[tauri::command]
async fn copy_sample(app: tauri::AppHandle, folder: String, name: String) -> Result<String, String> {
    if !SAMPLES.contains(&name.as_str()) {
        return Err(format!("There is no sample called {}.", name));
    }
    let sample = app.path().resource_dir().map_err(|e| e.to_string())?.join("samples").join(&name);
    let copy = Path::new(&folder).join(&name);
    if !copy.join(STORY_FILE).exists() {
        if !is_empty(&copy) {
            return Err(format!("{} already exists and is not empty.", copy.display()));
        }
        // The story file goes last: it is what makes the folder a story.
        let mut files: Vec<String> = files_in(&sample)?.into_keys().collect();
        files.sort_by_key(|file| file == STORY_FILE);
        for file in files {
            let content = fs::read(sample.join(&file)).map_err(|e| format!("Could not read the sample: {}", e))?;
            write_safely(&copy.join(&file), &content)?;
        }
    }
    Ok(copy.to_string_lossy().into_owned())
}

/// Puts an exported game in the Downloads folder. Never takes the place of a file that is there.
#[tauri::command]
async fn save_game(app: tauri::AppHandle, name: String, page: String) -> Result<String, String> {
    let title = name.strip_suffix(".html").filter(|title| is_inside(title) && !title.contains('/'));
    let title = title.ok_or_else(|| format!("A game cannot be called {}.", name))?;
    let downloads = app.path().download_dir().map_err(|e| e.to_string())?;
    let mut file = downloads.join(&name);
    let mut number = 2;
    while file.exists() {
        file = downloads.join(format!("{} ({}).html", title, number));
        number += 1;
    }
    write_safely(&file, page.as_bytes())?;
    Ok(file.to_string_lossy().into_owned())
}

/// Opens a game in the browser, or its folder with the file picked.
#[tauri::command]
async fn show_game(app: tauri::AppHandle, file: String, how: String) -> Result<(), String> {
    let path = PathBuf::from(&file);
    let downloads = app.path().download_dir().map_err(|e| e.to_string())?;
    if path.parent() != Some(downloads.as_path()) || path.extension() != Some("html".as_ref()) || !path.is_file() {
        return Err("This game is not there any more. Export it again.".to_string());
    }
    open_with_system(&path, how == "folder").map_err(|e| format!("Could not open {}: {}", file, e))
}

#[cfg(windows)]
fn open_with_system(file: &Path, folder: bool) -> std::io::Result<()> {
    use std::os::windows::process::CommandExt;
    let quoted = format!("\"{}\"", file.display());
    // Explorer reads its arguments in its own way, so they go as they are.
    let argument = if folder { format!("/select,{}", quoted) } else { quoted };
    std::process::Command::new("explorer.exe").raw_arg(argument).spawn().map(|_| ())
}

#[cfg(target_os = "macos")]
fn open_with_system(file: &Path, folder: bool) -> std::io::Result<()> {
    let mut command = std::process::Command::new("open");
    if folder {
        command.arg("-R");
    }
    command.arg(file).spawn().map(|_| ())
}

#[cfg(all(unix, not(target_os = "macos")))]
fn open_with_system(file: &Path, folder: bool) -> std::io::Result<()> {
    let target = if folder { file.parent().unwrap_or(file) } else { file };
    std::process::Command::new("xdg-open").arg(target).spawn().map(|_| ())
}

fn story_folder(path: &str) -> Result<PathBuf, String> {
    let folder = PathBuf::from(path);
    if folder.join(STORY_FILE).is_file() {
        Ok(folder)
    } else if folder.is_dir() {
        Err(format!("There is no story.json in {}.", path))
    } else {
        Err(format!("{} is not there any more.", path))
    }
}

fn is_text(file: &str) -> bool {
    let script = file.strip_prefix("scenes/").and_then(|name| name.strip_suffix(".vn"));
    file == STORY_FILE || script.is_some_and(|name| !name.is_empty() && !name.contains(['/', '\\', ':']))
}

/// Plain names only: nothing that climbs out of the folder or names another disk.
fn is_inside(file: &str) -> bool {
    !file.is_empty()
        && !file.contains(['\\', ':', '*', '?', '"', '<', '>', '|'])
        && Path::new(file).components().all(|part| matches!(part, Component::Normal(_)))
}

fn is_empty(folder: &Path) -> bool {
    fs::read_dir(folder).map(|mut entries| entries.next().is_none()).unwrap_or(true)
}

fn files_in(folder: &Path) -> Result<Files, String> {
    fn walk(folder: &Path, before: &str, found: &mut Files) -> std::io::Result<()> {
        for entry in fs::read_dir(folder)? {
            let entry = entry?;
            let name = format!("{}{}", before, entry.file_name().to_string_lossy());
            let about = entry.metadata()?;
            if about.is_dir() {
                walk(&entry.path(), &format!("{}/", name), found)?;
            } else {
                let changed = about.modified()?.duration_since(UNIX_EPOCH).unwrap_or_default();
                found.insert(name, changed.as_millis() as u64);
            }
        }
        Ok(())
    }
    let mut found = Files::new();
    walk(folder, "", &mut found).map_err(|e| format!("Could not look inside {}: {}", folder.display(), e))?;
    Ok(found)
}

/// Writes next to the file and then swaps, so a crash halfway never leaves half a script.
fn write_safely(path: &Path, content: &[u8]) -> Result<(), String> {
    let mut draft = path.as_os_str().to_owned();
    draft.push(".writing");
    fs::create_dir_all(path.parent().unwrap_or(path))
        .and_then(|_| fs::write(&draft, content))
        .and_then(|_| fs::rename(&draft, path))
        .map_err(|e| format!("Could not write {}: {}", path.display(), e))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            stories_folder,
            read_story,
            list_files,
            write_text,
            import_file,
            create_story,
            copy_sample,
            save_game,
            show_game,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_writes_inside_the_story() {
        assert!(is_text("story.json") && is_text("scenes/01-start.vn"));
        assert!(!is_text("scenes/../../a.vn") && !is_text("other.json") && !is_text("scenes/.vn"));
        assert!(is_inside("people/rin/happy.webp"));
        for bad in ["", "../a.png", "places/../../a.png", "/etc/a.png", "C:/a.png", "places\\..\\a.png"] {
            assert!(!is_inside(bad), "{bad}");
        }
    }
}
