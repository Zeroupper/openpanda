//! Notifications for phones with the app closed. Expo passes them on to Google
//! and Apple.

use crate::store::Push;
use serde_json::{Value, json};
use std::{
    collections::HashMap,
    sync::mpsc::Receiver,
    time::{Duration, Instant},
};

const EXPO: &str = "https://exp.host/--/api/v2/push/send";
const MOST_AT_ONCE: usize = 100;
/// The same one is not sent again for this long.
const QUIET: Duration = Duration::from_secs(60);
/// A challenge nobody saw by then is old news.
const LASTS_SECONDS: u32 = 24 * 60 * 60;

fn message(push: &Push) -> Value {
    json!({
        "to": push.phone,
        "title": push.title,
        "body": push.body,
        "channelId": "friends",
        "priority": "high",
        "sound": "default",
        "ttl": LASTS_SECONDS,
    })
}

/// Runs for as long as the server does, on a thread of its own.
pub fn send_all(waiting: Receiver<Push>, forget: impl Fn(&str)) {
    let agent: ureq::Agent =
        ureq::Agent::config_builder().timeout_global(Some(Duration::from_secs(10))).build().into();
    let mut sent = HashMap::new();
    while let Ok(first) = waiting.recv() {
        sent.retain(|_, at: &mut Instant| at.elapsed() < QUIET);
        let mut pushes: Vec<Push> =
            std::iter::once(first).chain(waiting.try_iter()).take(MOST_AT_ONCE).collect();
        pushes.retain(|p| sent.insert((p.phone.clone(), p.title.clone()), Instant::now()).is_none());
        if pushes.is_empty() {
            continue;
        }
        let messages: Vec<Value> = pushes.iter().map(message).collect();
        let answer = agent.post(EXPO).send_json(&messages).and_then(|mut r| r.body_mut().read_json());
        let answer: Value = match answer {
            Ok(answer) => answer,
            Err(e) => {
                eprintln!("push: {e}");
                continue;
            }
        };
        for (push, ticket) in pushes.iter().zip(answer["data"].as_array().into_iter().flatten()) {
            match ticket["details"]["error"].as_str() {
                Some("DeviceNotRegistered") => forget(&push.phone),
                Some(error) => eprintln!("push: {error}"),
                None => {}
            }
        }
    }
}
