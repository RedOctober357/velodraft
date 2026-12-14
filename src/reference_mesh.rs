//! Private reference geometry on the drawing. The dimensions, holds and
//! machining operations always come from the parametric design.
//!
//! tri1 stores little-endian f32 XYZ vertices, then triangle indices
//! (u16 up to 65,535 vertices, u32 beyond). No file names, materials,
//! scripts, original document metadata or external resources are needed.
use base64::{Engine, engine::general_purpose::STANDARD};
use serde::Deserialize;
use serde_json::Value;
use std::collections::HashSet;

const MAX_FACES: usize = 200_000;
const TOTAL_FACES: usize = 350_000;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Mesh<'a> {
    codec: &'a str,
    mount: &'a str,
    side: &'a str,
    vertices: usize,
    faces: usize,
    data: &'a str,
    #[serde(rename = "visible")]
    _visible: bool,
    #[serde(rename = "flip")]
    _flip: bool,
    x: f64,
    y: f64,
    z: f64,
    turn: f64,
}
fn invalid() -> String {
    "Check the saved hardware model, its position and its triangle data. Reopen the original model to replace a damaged reference.".into()
}
pub fn verify(drawing: &Value) -> Result<(), String> {
    let Some(models) = drawing.get("models") else {
        return Ok(());
    };
    let rows = models.as_array().ok_or_else(invalid)?;
    if rows.len() > 4 {
        return Err(invalid());
    }
    let mut occupied = HashSet::new();
    let mut total = 0;
    for row in rows {
        let mesh = Mesh::deserialize(row).map_err(|_| invalid())?;
        if mesh.codec != "tri1"
            || !matches!(mesh.mount, "dropout" | "yoke")
            || !matches!(mesh.side, "drive" | "left" | "pair" | "whole")
            || mesh.side == "whole" && mesh.mount != "yoke"
            || !(1..=MAX_FACES).contains(&mesh.faces)
            || !(3..=mesh.faces * 3).contains(&mesh.vertices)
            || mesh.turn.abs() > 360.
            || [mesh.x, mesh.y, mesh.z].iter().any(|v| v.abs() > 1000.)
        {
            return Err(invalid());
        }
        for side in ["drive", "left"] {
            if (mesh.side == side || matches!(mesh.side, "pair" | "whole"))
                && !occupied.insert((mesh.mount, side))
            {
                return Err("Choose only one hardware reference per part and side.".into());
            }
        }
        total += mesh.faces;
        if total > TOTAL_FACES {
            return Err("Simplify the reference models to 350,000 total triangles.".into());
        }
        let split = 12 * mesh.vertices;
        let index = if mesh.vertices <= 65535 { 2 } else { 4 };
        let nbytes = split + mesh.faces * 3 * index;
        if mesh.data.len() != nbytes.div_ceil(3) * 4 {
            return Err(invalid());
        }
        let raw = STANDARD.decode(mesh.data).map_err(|_| invalid())?;
        if raw.len() != nbytes {
            return Err(invalid());
        }
        for v in raw[..split].chunks_exact(4) {
            let n = f32::from_le_bytes(v.try_into().unwrap());
            if !n.is_finite() || n.abs() > 2000. {
                return Err(invalid());
            }
        }
        for v in raw[split..].chunks_exact(index) {
            let id = if index == 2 {
                u16::from_le_bytes(v.try_into().unwrap()) as usize
            } else {
                u32::from_le_bytes(v.try_into().unwrap()) as usize
            };
            if id >= mesh.vertices {
                return Err(invalid());
            }
        }
    }
    Ok(())
}

// Part presets are local. Keep heavy meshes out of settings.json, AI
// payloads and the workshop configuration file. The renderer supplies a
// short opaque key. No user path or file extension crosses this boundary.
use crate::storage;
use std::{
    fs,
    path::{Path, PathBuf},
};
fn lookup(data: &Path, key: &str) -> Result<PathBuf, String> {
    let (a, b) = key.split_once('-').ok_or("Invalid hardware preset.")?;
    if a.is_empty()
        || b.is_empty()
        || a.len() > 8
        || b.len() > 32
        || !a.bytes().chain(b.bytes()).all(|v| v.is_ascii_hexdigit())
    {
        return Err("Invalid hardware preset.".into());
    }
    Ok(data
        .join("Hardware library")
        .join(format!("part-{key}.json")))
}
pub fn store(data: &Path, models: &Value) -> Result<Value, String> {
    let rows = models
        .as_array()
        .filter(|p| !p.is_empty())
        .ok_or_else(invalid)?;
    let key = storage::unique();
    let record = serde_json::json!({"format":"velodraft.hardware.v1","key":key,"models":rows});
    verify(&record)?;
    storage::save_json(&lookup(data, &key)?, &record, false)?;
    Ok(serde_json::json!({"key":key,"count":rows.len()}))
}
pub fn recall(data: &Path, key: &str) -> Result<Value, String> {
    let file = lookup(data, key)?;
    if file.is_symlink() {
        return Err(invalid());
    }
    let mut record = storage::read_json(&file).map_err(|_| {
        "Saved model unavailable. Turn off Include saved model to use just the dimensions."
            .to_string()
    })?;
    if record["format"] != "velodraft.hardware.v1"
        || record["key"] != key
        || record["models"].as_array().is_none_or(Vec::is_empty)
    {
        return Err(invalid());
    }
    verify(&record)?;
    Ok(record["models"].take())
}
// Called on explicit replacement/removal of one preset only. Commit the
// new settings before retiring the previous record. Never touch a CAD file.
pub fn retire(data: &Path, key: &str) -> Result<(), String> {
    let target = lookup(data, key)?;
    let settings = storage::read_json(&data.join("settings.json"))?;
    if settings["parts"]
        .as_array()
        .is_none_or(|parts| parts.iter().any(|p| p["reference"]["key"] == key))
    {
        return Ok(());
    }
    if target.exists() {
        recall(data, key)?;
        fs::remove_file(target).map_err(storage::explain)?;
    }
    Ok(())
}
