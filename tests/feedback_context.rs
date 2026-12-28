use velodraft::feedback::{Context, Payload};

#[test]
fn rear_hardware_uses_a_stable_feedback_category() {
    let mut report = Payload {
        kind: "Confusing".into(),
        note: "Review the model list".into(),
        sender: String::new(),
        expected: String::new(),
        priority: false,
        ai: true,
        version: env!("CARGO_PKG_VERSION").into(),
        context: Some(Context {
            area: "Design".into(),
            tool: "Hardware".into(),
            end: String::new(),
            units: "mm".into(),
            scale: 125,
        }),
        image: None,
    };
    report.validate().unwrap();
    report.context.as_mut().unwrap().tool = "Private panel name".into();
    let msg = report.validate().unwrap_err();
    assert!(msg.contains("Include screen details"));
    assert!(!msg.contains("Private panel name"));
    report.context = None;
    report.validate().unwrap();
}
