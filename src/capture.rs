//! Snapshot of this app's WebView only. There is no desktop capture or disk file.
use crate::Ui;
use tao::event_loop::EventLoopProxy;
use wry::WebView;
const UNAVAILABLE: &str = "Couldn’t capture this view. Paste a snip or continue with a text note.";
#[cfg(windows)]
pub fn start(web: &WebView, id: u64, proxy: EventLoopProxy<Ui>) -> Result<(), String> {
    use base64::{Engine, engine::general_purpose::STANDARD};
    use webview2_com::{
        CapturePreviewCompletedHandler,
        Microsoft::Web::WebView2::Win32::COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
    };
    use windows::Win32::{
        System::Com::{IStream, STREAM_SEEK_END, STREAM_SEEK_SET},
        UI::Shell::SHCreateMemStream,
    };
    use wry::WebViewExtWindows;
    fn collect_png(stream: &IStream) -> Option<serde_json::Value> {
        let mut length = 0u64;
        // The callback owns a reference to the same in-memory stream that WebView2 has finished writing.
        unsafe {
            stream.Seek(0, STREAM_SEEK_END, Some(&mut length)).ok()?;
            if !(48..=32 * 1024 * 1024).contains(&length) {
                return None;
            }
            stream.Seek(0, STREAM_SEEK_SET, None).ok()?;
            let mut data = vec![0u8; length as usize];
            let mut n = 0;
            stream
                .Read(data.as_mut_ptr().cast(), length as u32, Some(&mut n))
                .ok()
                .ok()?;
            if n as u64 != length || !data.starts_with(b"\x89PNG\r\n\x1a\n") {
                return None;
            }
            Some(serde_json::Value::String(STANDARD.encode(data)))
        }
    }
    let controller = web.controller();
    let core = unsafe { controller.CoreWebView2() }.map_err(|_| UNAVAILABLE)?;
    let stream = unsafe { SHCreateMemStream(None) }.ok_or(UNAVAILABLE)?;
    let reader = stream.clone();
    let finished = CapturePreviewCompletedHandler::create(Box::new(move |res| {
        let answer = res
            .ok()
            .and_then(|_| collect_png(&reader))
            .ok_or_else(|| UNAVAILABLE.to_owned());
        let _ = proxy.send_event(Ui::Reply(id, answer));
        Ok(())
    }));
    unsafe {
        core.CapturePreview(
            COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
            &stream,
            &finished,
        )
    }
    .map_err(|_| UNAVAILABLE.to_owned())
}
#[cfg(not(windows))]
pub fn start(_: &WebView, _: u64, _: EventLoopProxy<Ui>) -> Result<(), String> {
    Err(UNAVAILABLE.into())
}
