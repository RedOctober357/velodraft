//! Windows fallback for the automatic private issue tracker. Tracking fields go to a
//! separate private repository. The desktop never asks GitHub for a credential.
use super::*;
use std::{
    io::{Read, Write},
    process::{Command, Stdio},
    time::{Duration, Instant},
};
const TRACKER: &str = "repos/RedOctober357/velodraft-feedback";
const CLOSED: &str = "Sync stopped. Check GitHub CLI sign-in, the connection and private repository permissions. Refresh before retrying.";
fn gh(route: &str, method: &str, body: Option<&Value>) -> Result<Value> {
    #[cfg(windows)]
    let exe = std::path::PathBuf::from(std::env::var_os("ProgramFiles").ok_or(CLOSED)?)
        .join("GitHub CLI")
        .join("gh.exe");
    #[cfg(not(windows))]
    let exe = std::path::PathBuf::from("/usr/bin/gh");
    if !exe.is_file() {
        return Err("Install GitHub CLI on the maintainer PC to sync the private tracker.".into());
    }
    let mut cmd = Command::new(exe);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd.args(["api", "--hostname", "github.com", "--method", method, route])
        .env("GH_PROMPT_DISABLED", "1")
        .env("GH_PAGER", "")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    if body.is_some() {
        cmd.args(["--input", "-"]).stdin(Stdio::piped());
    }
    let mut child = cmd.spawn().map_err(|_| CLOSED)?;
    if let Some(v) = body {
        let mut stdin = child.stdin.take().ok_or(CLOSED)?;
        stdin
            .write_all(&serde_json::to_vec(v).map_err(|_| CLOSED)?)
            .map_err(|_| CLOSED)?;
    }
    let start = Instant::now();
    let stdout = child.stdout.take().ok_or(CLOSED)?;
    let t = std::thread::spawn(move || {
        let mut bytes = Vec::new();
        stdout
            .take(15_000_000)
            .read_to_end(&mut bytes)
            .map(|_| bytes)
    });
    loop {
        if let Some(status) = child.try_wait().map_err(|_| CLOSED)? {
            if !status.success() {
                return Err(CLOSED.into());
            }
            break;
        }
        if start.elapsed() > Duration::from_secs(35) {
            let _ = child.kill();
            let _ = child.wait();
            return Err(CLOSED.into());
        }
        std::thread::sleep(Duration::from_millis(60));
    }
    let data = t.join().map_err(|_| CLOSED)?.map_err(|_| CLOSED)?;
    serde_json::from_slice(&data).map_err(|_| CLOSED.into())
}
pub fn verify_release(version: &str) -> Result<()> {
    if !valid_version(version) {
        return Err("Enter the published version, for example 1.0.0.".into());
    }
    let no = "Use a published Velodraft release with a Windows download. Mark work as Fixed or Verified until it ships.";
    let release = gh(
        &format!("repos/RedOctober357/velodraft/releases/tags/v{version}"),
        "GET",
        None,
    )
    .map_err(|_| no)?;
    if release["tag_name"] != format!("v{version}")
        || release["draft"] != false
        || !release["assets"].as_array().is_some_and(|a| {
            a.iter().any(|x| {
                x["name"] == format!("Velodraft-{version}-Windows-x64.zip")
                    && x["state"] == "uploaded"
            })
        })
    {
        return Err(no.into());
    }
    Ok(())
}
fn body(item: &Value, previous: Option<&str>) -> Result<Value> {
    let id = id(item)?;
    let field = |k: &str| item[k].as_str().unwrap_or("");
    let (state, kind, area, version) = (
        field("state"),
        field("kind"),
        field("area"),
        field("version"),
    );
    if !known("states", state)
        || !known("kinds", kind)
        || (!area.is_empty() && !known("areas", area))
        || !valid_version(version)
    {
        return Err(CLOSED.into());
    }
    let marker = format!("<!-- velodraft-feedback {id} -->");
    let end = "<!-- end-velodraft-feedback -->";
    let suffix = match previous {
        None => String::new(),
        Some(text) if text.starts_with(&marker) => text
            .split_once(end)
            .map(|(_, v)| v.to_owned())
            .ok_or(CLOSED)?,
        _ => {
            return Err(
                "The private issue has been edited. Check its report reference before syncing."
                    .into(),
            );
        }
    };
    let priority = if item["priority"] == true {
        "Check fabrication"
    } else {
        "Standard"
    };
    let area = if area.is_empty() { "General" } else { area };
    let release = if valid_version(field("release")) {
        field("release")
    } else {
        "Pending"
    };
    let original = if valid_id(field("duplicate")) {
        format!(
            "\n\nDuplicate of VD-{}.",
            &field("duplicate")[..10].to_uppercase()
        )
    } else {
        String::new()
    };
    let consent = if item["ai"] == true {
        "Allowed by sender"
    } else {
        "Human review only"
    };
    let refcode = format!("VD-{}", id[..10].to_uppercase());
    let title = format!("[{state}] {refcode} · {area} · {kind} · {priority}");
    let body = format!(
        "{marker}\n**{refcode}** · {priority}\n\n| Field | Value |\n| --- | --- |\n| Area | {area} |\n| Type | {kind} |\n| Reported in | {version} |\n| Progress | {state} |\n| Released in | {release} |\n| AI review | {consent} |{original}\n\nOpen **Feedback → Maintainer inbox** in Velodraft and find **{refcode}**. Private notes and pictures stay in the inbox. Add investigation notes below the divider or in issue comments.\n\n---\n{end}{suffix}"
    );
    Ok(
        json!({"title":title,"body":body,"state":if matches!(state,"Released"|"Closed"|"Duplicate"){"closed"}else{"open"}}),
    )
}
fn post_claimed(item: &Value, claimed: Instant) -> Result<u64> {
    let repo = gh(TRACKER, "GET", None)?;
    if repo["id"] != 1510773795u64
        || repo["archived"] != false
        || repo["disabled"] == true
        || repo["private"] != true
        || repo["visibility"] != "private"
        || repo["full_name"] != "RedOctober357/velodraft-feedback"
        || repo["has_issues"] != true
        || repo["permissions"]["push"] != true
    {
        return Err("Sync requires the private RedOctober357/velodraft-feedback repository with issues enabled.".into());
    }
    let mut found = Vec::new();
    for page in 1..=50 {
        if item["issue"].as_u64().is_some() {
            break;
        }
        check_deadline(claimed)?;
        let r = gh(
            &format!("{TRACKER}/issues?state=all&per_page=100&page={page}"),
            "GET",
            None,
        )?;
        let a = r.as_array().ok_or(CLOSED)?;
        found.extend(a.iter().filter(|x| x["pull_request"].is_null()).cloned());
        if a.len() < 100 {
            break;
        }
        if page == 50 {
            return Err("The index is too large for a complete duplicate check.".into());
        }
    }
    let id = id(item)?;
    let marker = format!("<!-- velodraft-feedback {id} -->");
    let mut matching = found
        .iter()
        .filter(|x| x["body"].as_str().is_some_and(|s| s.starts_with(&marker)));
    // A just-created issue may not be visible in list responses yet.
    // For a stored link, read its exact issue number and verify the marker.
    let linked = if let Some(n) = item["issue"].as_u64() {
        let target = gh(&format!("{TRACKER}/issues/{n}"), "GET", None)?;
        if target["number"] != n
            || !target["pull_request"].is_null()
            || !target["body"]
                .as_str()
                .is_some_and(|s| s.starts_with(&marker))
        {
            return Err("The linked issue ID has changed. Review the tracker.".into());
        }
        Some(target)
    } else {
        None
    };
    let scan = matching.next();
    let existing = linked.as_ref().or(scan);
    if matching.next().is_some() {
        return Err(
            "More than one private issue has this ID. Review the tracker before continuing.".into(),
        );
    }
    let issue = existing.and_then(|x| x["number"].as_u64());
    if !item["issue"].is_null() && item["issue"].as_u64() != issue {
        return Err("The private issue reference changed. No new issue was created.".into());
    }
    let data = body(item, existing.and_then(|x| x["body"].as_str()))?;
    check_deadline(claimed)?;
    let number = if let Some(n) = issue {
        if existing.is_some_and(|x| ["title", "body", "state"].iter().any(|&k| x[k] != data[k])) {
            gh(&format!("{TRACKER}/issues/{n}"), "PATCH", Some(&data))?;
        }
        n
    } else {
        let created = gh(
            &format!("{TRACKER}/issues"),
            "POST",
            Some(&json!({"title":data["title"],"body":data["body"]})),
        )?;
        let n = created["number"]
            .as_u64()
            .filter(|v| *v > 0)
            .ok_or(CLOSED)?;
        if created["body"] != data["body"] {
            return Err(CLOSED.into());
        }
        if data["state"] == "closed" {
            gh(
                &format!("{TRACKER}/issues/{n}"),
                "PATCH",
                Some(&json!({"state":"closed"})),
            )?;
        }
        n
    };
    Ok(number)
}

// A 150 s server lease spans the list/issue write. Leave room for the last
// CLI call, even if the repo has grown past one page of issues.
fn check_deadline(start: Instant) -> Result<()> {
    if start.elapsed().as_secs() >= 100 {
        return Err("Tracker lookup took too long. Refresh the inbox to retry.".into());
    }
    Ok(())
}
fn deliver(requested: Option<&str>) -> Result<Option<Value>> {
    let started = Instant::now();
    let q = requested.map_or_else(|| json!({}), |v| json!({"id":v}));
    let job = remote::owner("claim", &q)?;
    let item = &job["item"];
    if item.is_null() {
        return Ok(None);
    }
    let key = id(item)?;
    if requested.is_some_and(|r| r != key) {
        return Err(CLOSED.into());
    }
    let lease = job["lease"]
        .as_str()
        .filter(|l| l.len() == 36)
        .ok_or(CLOSED)?;
    let rev = item["rev"].as_u64().ok_or(CLOSED)?;
    let issue = match post_claimed(item, started) {
        Ok(issue) => issue,
        Err(e) => {
            let _ = remote::owner("defer", &json!({"id":key,"lease":lease}));
            return Err(e);
        }
    };
    let saved = remote::owner(
        "ack",
        &json!({"id":key,"rev":rev,"issue":issue,"lease":lease}),
    )?;
    if saved["issue"] != issue {
        return Err(CLOSED.into());
    }
    Ok(Some(json!({"id":key,"issue":issue})))
}

pub fn sync(items: &[Value]) -> Result<Value> {
    if items.is_empty() || items.len() > MAX_SHARED {
        return Err("Select up to 12 reports.".into());
    }
    let mut links = vec![];
    for item in items {
        let result = deliver(Some(id(item)?))?
            .ok_or("This report is already syncing. Refresh the inbox in a moment.")?;
        links.push(result)
    }
    Ok(json!({"links":links}))
}

// Only the maintainer profile can pick up a delayed delivery. Work once at
// launch, independently of UI requests. Most launches have nothing to do.
pub fn resume_pending() {
    for _ in 0..MAX_SHARED {
        if !matches!(deliver(None), Ok(Some(_))) {
            break;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn mirror_is_generated() {
        let mut item = json!({"id":"a".repeat(32),"state":"Reviewed","area":"Notching","priority":true,"kind":"Idea","version":"1.0.0","note":"private note","image":"private image"});
        let text = body(&item, None).unwrap();
        assert!(
            !text.to_string().contains("private note")
                && !text.to_string().contains("private image")
        );
        let prev = format!("{}\nMy test plan", text["body"].as_str().unwrap());
        assert!(
            body(&item, Some(&prev)).unwrap()["body"]
                .as_str()
                .unwrap()
                .ends_with("My test plan")
        );
        item["area"] = json!("other data");
        assert!(body(&item, None).is_err())
    }
}
