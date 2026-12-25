//! Keep the transient WebView2 data folder alive through browser shutdown.
//! This is only for the one-time handoff from older, blocking installers.
//! The normal profile is never removed.
use std::time::{Duration, Instant};
use tao::event_loop::EventLoopProxy;
use wry::WebView;

use crate::Ui;

#[cfg(windows)]
use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Environment5;

pub(crate) struct Shutdown {
    #[cfg(windows)]
    listener: (ICoreWebView2Environment5, i64),
    pub deadline: Instant,
}

impl Shutdown {
    #[cfg(windows)]
    pub fn observe(web: &WebView, proxy: EventLoopProxy<Ui>) -> Option<Self> {
        use webview2_com::BrowserProcessExitedEventHandler;
        use windows::core::Interface;
        use wry::WebViewExtWindows;

        let env = web.environment().cast::<ICoreWebView2Environment5>().ok()?;
        let mut token = 0;
        let handler = BrowserProcessExitedEventHandler::create(Box::new(move |_, _| {
            let _ = proxy.send_event(Ui::BrowserExited);
            Ok(())
        }));
        unsafe { env.add_BrowserProcessExited(&handler, &mut token) }.ok()?;
        Some(Self {
            listener: (env, token),
            deadline: Instant::now() + Duration::from_secs(3),
        })
    }

    #[cfg(not(windows))]
    pub fn observe(_: &WebView, _: EventLoopProxy<Ui>) -> Option<Self> {
        None
    }
}

#[cfg(windows)]
impl Drop for Shutdown {
    fn drop(&mut self) {
        let (env, token) = &self.listener;
        let _ = unsafe { env.remove_BrowserProcessExited(*token) };
    }
}
