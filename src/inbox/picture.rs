use super::{Payload, Result};
use base64::{Engine, engine::general_purpose::STANDARD};
use std::io::Cursor;
use velodraft::feedback::{MAX_IMAGE, MAX_PIXELS};
const INVALID: &str = "Unable to read this crop. Try a smaller area or use text only.";
// Rebuild from opaque pixels only. Neither metadata, unselected pixels nor
// editor layers can survive this boundary. The app flattens on a white canvas.
pub fn normalize(p: &mut Payload) -> Result<()> {
    p.validate()?;
    if let Some(image) = p.image.as_mut() {
        let bytes = STANDARD.decode(&*image).map_err(|_| INVALID)?;
        *image = STANDARD.encode(clean(&bytes)?);
    }
    Ok(())
}
pub fn clean(input: &[u8]) -> Result<Vec<u8>> {
    if input.len() > MAX_IMAGE {
        return Err(INVALID.into());
    }
    let decoder = png::Decoder::new_with_limits(
        Cursor::new(input),
        png::Limits {
            bytes: 32 * 1024 * 1024,
        },
    );
    let mut reader = decoder.read_info().map_err(|_| INVALID)?;
    let info = reader.info();
    let (w, h) = (info.width, info.height);
    if !(8..=6000).contains(&w)
        || !(8..=6000).contains(&h)
        || w as u64 * h as u64 > MAX_PIXELS
        || info.bit_depth != png::BitDepth::Eight
        || info.animation_control.is_some()
        || info.trns.is_some()
        || !matches!(info.color_type, png::ColorType::Rgb | png::ColorType::Rgba)
    {
        return Err(INVALID.into());
    }
    let mut pixels = vec![0; reader.output_buffer_size().ok_or(INVALID)?];
    let frame = reader.next_frame(&mut pixels).map_err(|_| INVALID)?;
    pixels.truncate(frame.buffer_size());
    if frame.color_type == png::ColorType::Rgba {
        let mut flat = Vec::with_capacity((w * h * 3) as usize);
        for px in pixels.chunks_exact(4) {
            if px[3] != 255 {
                return Err("Flatten the image before attaching it.".into());
            }
            flat.extend_from_slice(&px[..3])
        }
        pixels = flat
    }
    let mut out = Vec::new();
    {
        let mut enc = png::Encoder::new(&mut out, w, h);
        enc.set_color(png::ColorType::Rgb);
        enc.set_depth(png::BitDepth::Eight);
        let mut writer = enc.write_header().map_err(|_| INVALID)?;
        writer.write_image_data(&pixels).map_err(|_| INVALID)?;
        writer.finish().map_err(|_| INVALID)?;
    }
    if out.len() > MAX_IMAGE {
        return Err("Choose a smaller crop for a picture under 1.5 MB.".into());
    }
    Ok(out)
}
