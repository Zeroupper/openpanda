//! Friends of OpenPanda: profiles without a login, weekly scores, cheers,
//! challenges, and progress to take along to another phone.

mod push;
mod store;
mod tasks;

use axum::{
    Json, Router,
    body::{Body, to_bytes},
    extract::{
        FromRequestParts, Path, Request, State,
        ws::{Message, WebSocket, WebSocketUpgrade},
    },
    http::{HeaderMap, StatusCode, header, request::Parts},
    middleware::{self, Next},
    response::{Html, IntoResponse, Response},
    routing::{delete, get, post, put},
};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    env,
    net::{IpAddr, Ipv4Addr, Ipv6Addr},
    sync::{Arc, Mutex, MutexGuard, mpsc},
    time::{Duration, Instant},
};
use store::{LanguageRequest, NewChallenge, No, Phone, Progress, Push, Report, Score, Store, View, read_tag};
use tasks::NewTask;
use tokio::{
    sync::{Notify, Semaphore},
    time::{interval, timeout},
};

/// Of the progress in one course.
const MOST_BYTES: usize = 16 * 1024 * 1024;
/// So that they fit in memory together.
const UPLOADS_AT_ONCE: usize = 12;
const UPLOAD_LASTS: Duration = Duration::from_secs(60);
/// How often an open app has to show that it is still there.
const BEAT: Duration = Duration::from_secs(25);
/// The app says it every 5 seconds.
const READY_LASTS: Duration = Duration::from_secs(12);
const SEND_LASTS: Duration = Duration::from_secs(10);

struct Server {
    store: Mutex<Store>,
    /// Who has the app open. Woken when something they see has changed.
    live: Mutex<HashMap<i64, Arc<Notify>>>,
    /// Who waits at the start of which race, and when they last said so.
    ready: Mutex<HashMap<i64, (i64, Instant)>>,
    pushes: mpsc::Sender<Push>,
    uploads: Semaphore,
    calls: Limit,
    /// Of what makes or opens a profile.
    logins: Limit,
    /// Shared by an address.
    tasks: Limit,
}

type App = State<Arc<Server>>;
type Reply<T> = Result<Json<T>, No>;

impl Server {
    fn store(&self) -> MutexGuard<'_, Store> {
        self.store.lock().expect("a panic ends the server")
    }
    /// Never while waiting for the store: that is always locked first.
    fn live(&self) -> MutexGuard<'_, HashMap<i64, Arc<Notify>>> {
        self.live.lock().expect("a panic ends the server")
    }
    /// Also only after the store.
    fn ready(&self) -> MutexGuard<'_, HashMap<i64, (i64, Instant)>> {
        self.ready.lock().expect("a panic ends the server")
    }
    fn wake(&self, users: &[i64]) {
        let live = self.live();
        users.iter().filter_map(|id| live.get(id)).for_each(|news| news.notify_one());
    }
    /// Tells those whose app is closed. An open one shows it by itself.
    fn push(&self, store: &Store, from: i64, to: &[i64], kind: &str) -> Result<(), No> {
        for to in to {
            if let Some(push) = store.push(from, *to, kind)? {
                let _ = self.pushes.send(push);
            }
        }
        Ok(())
    }
    fn view(&self, store: &Store, me: i64) -> Result<View, No> {
        let mut view = store.view(me)?;
        let live = self.live();
        for friend in &mut view.friends {
            friend.online = live.contains_key(&friend.person.id);
        }
        Ok(view)
    }
}

/// How often one address may call until the count starts again.
struct Limit {
    most: u32,
    counts: Mutex<HashMap<IpAddr, u32>>,
}

impl Limit {
    fn new(most: u32) -> Self {
        Self { most, counts: Mutex::default() }
    }
    fn allows(&self, address: IpAddr) -> bool {
        let mut counts = self.counts.lock().expect("a panic ends the server");
        let count = counts.entry(address).or_default();
        *count += 1;
        *count <= self.most
    }
    fn reset(&self) {
        *self.counts.lock().expect("a panic ends the server") = HashMap::new();
    }
}

/// As Caddy saw it. One home has many IPv6 addresses, with the same first half.
fn address(headers: &HeaderMap) -> IpAddr {
    let forwarded = headers.get("x-forwarded-for").and_then(|h| h.to_str().ok());
    let last = forwarded.and_then(|h| h.rsplit(',').next()?.trim().parse().ok());
    match last.unwrap_or(IpAddr::V4(Ipv4Addr::LOCALHOST)) {
        IpAddr::V6(ip) => IpAddr::V6(Ipv6Addr::from(u128::from(ip) >> 64 << 64)),
        ip => ip,
    }
}

async fn limit(State(app): App, request: Request, next: Next) -> Response {
    if !app.calls.allows(address(request.headers())) {
        return No::TooMany.into_response();
    }
    next.run(request).await
}

impl IntoResponse for No {
    fn into_response(self) -> Response {
        let (status, why) = match self {
            No::Auth => (StatusCode::UNAUTHORIZED, "auth"),
            No::BadName => (StatusCode::BAD_REQUEST, "name"),
            No::BadEmail => (StatusCode::BAD_REQUEST, "email"),
            No::NoSuchTag => (StatusCode::NOT_FOUND, "tag"),
            No::Yourself => (StatusCode::BAD_REQUEST, "yourself"),
            No::TooMany => (StatusCode::TOO_MANY_REQUESTS, "many"),
            No::BadRequest => (StatusCode::BAD_REQUEST, "request"),
            No::Broken => (StatusCode::INTERNAL_SERVER_ERROR, "broken"),
        };
        (status, Json(HashMap::from([("error", why)]))).into_response()
    }
}

fn token(headers: &HeaderMap) -> Result<&str, No> {
    let header = headers.get(header::AUTHORIZATION).and_then(|h| h.to_str().ok());
    header.and_then(|h| h.strip_prefix("Bearer ")).ok_or(No::Auth)
}

/// Whose phone is calling.
struct Me(i64);

impl FromRequestParts<Arc<Server>> for Me {
    type Rejection = No;
    async fn from_request_parts(parts: &mut Parts, app: &Arc<Server>) -> Result<Self, No> {
        app.store().user(token(&parts.headers)?).map(Me)
    }
}

/// Whose saved progress is asked for.
struct Reader(i64);

impl FromRequestParts<Arc<Server>> for Reader {
    type Rejection = No;
    async fn from_request_parts(parts: &mut Parts, app: &Arc<Server>) -> Result<Self, No> {
        app.store().reader(token(&parts.headers)?).map(Reader)
    }
}

#[derive(Deserialize)]
struct NewProfile {
    name: String,
    recovery: String,
}
#[derive(Deserialize)]
struct Login {
    recovery: String,
}
#[derive(Deserialize)]
struct Name {
    name: String,
}
#[derive(Deserialize)]
struct Tag {
    tag: String,
}
#[derive(Deserialize)]
struct Cheer {
    kind: String,
}

/// `No` when leaving the start again.
#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Ready {
    Together,
    Alone,
    No,
}
#[derive(Deserialize)]
struct Start {
    ready: Ready,
}

#[derive(Serialize)]
struct Opened {
    token: String,
    view: View,
}

fn open(
    app: &Server,
    headers: &HeaderMap,
    get: impl FnOnce(&Store) -> Result<(i64, String), No>,
) -> Reply<Opened> {
    if !app.logins.allows(address(headers)) {
        return Err(No::TooMany);
    }
    let store = app.store();
    let (me, token) = get(&store)?;
    // The phone it was on until now.
    app.wake(&[me]);
    Ok(Json(Opened { token, view: app.view(&store, me)? }))
}

async fn create(State(app): App, headers: HeaderMap, Json(p): Json<NewProfile>) -> Reply<Opened> {
    open(&app, &headers, |s| s.create(&p.name, &p.recovery))
}

async fn login(State(app): App, headers: HeaderMap, Json(l): Json<Login>) -> Reply<Opened> {
    open(&app, &headers, |s| s.login(&l.recovery))
}

/// Does something, answers with how everything is after it, and shows it to the
/// others it changes something for.
fn act(app: &Server, me: i64, action: impl FnOnce(&Store) -> Result<Vec<i64>, No>) -> Reply<View> {
    let (changed, view) =
        app.store().atomic(|store| Ok((action(store)?, app.view(store, me)?)))?;
    app.wake(&changed);
    Ok(Json(view))
}

async fn sync(State(app): App, Me(me): Me, Json(score): Json<Score>) -> Reply<View> {
    act(&app, me, |s| s.score(me, &score))
}

async fn rename(State(app): App, Me(me): Me, Json(n): Json<Name>) -> Reply<View> {
    act(&app, me, |s| s.rename(me, &n.name))
}

async fn befriend(State(app): App, Me(me): Me, Json(t): Json<Tag>) -> Reply<View> {
    act(&app, me, |s| {
        let changed = s.befriend(me, &t.tag)?;
        let asked = changed.first().is_some_and(|&other| s.is_asking(me, other) == Ok(true));
        if asked {
            app.push(s, me, &changed, "asking")?;
        }
        Ok(changed)
    })
}

async fn part(State(app): App, Me(me): Me, Path(id): Path<i64>) -> Reply<View> {
    act(&app, me, |s| s.part(me, id))
}

async fn block(State(app): App, Me(me): Me, Path(id): Path<i64>) -> Reply<View> {
    act(&app, me, |s| s.block(me, id))
}

async fn cheer(State(app): App, Me(me): Me, Path(id): Path<i64>, Json(c): Json<Cheer>) -> Reply<View> {
    act(&app, me, |s| s.cheer(me, id, &c.kind))
}

async fn challenge(
    State(app): App,
    Me(me): Me,
    Path(id): Path<i64>,
    Json(c): Json<NewChallenge>,
) -> Reply<View> {
    act(&app, me, |s| {
        let changed = s.challenge(me, id, &c)?;
        app.push(s, me, &changed, "challenge")?;
        Ok(changed)
    })
}

async fn accept(State(app): App, Me(me): Me, Path(id): Path<i64>) -> Reply<View> {
    act(&app, me, |s| accept_challenge(&app, s, me, id))
}

fn accept_challenge(app: &Server, store: &Store, me: i64, id: i64) -> Result<Vec<i64>, No> {
    let changed = store.accept_challenge(me, id)?;
    app.push(store, me, &changed, "ready")?;
    Ok(changed)
}

async fn set_phone(State(app): App, Me(me): Me, Json(p): Json<Phone>) -> Result<StatusCode, No> {
    app.store().set_phone(me, &p)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn play(State(app): App, Me(me): Me, Path(id): Path<i64>, Json(p): Json<Progress>) -> Reply<View> {
    act(&app, me, |s| s.play_challenge(me, id, &p))
}

/// Two who are both ready run off at the same moment.
async fn start(State(app): App, Me(me): Me, Path(id): Path<i64>, Json(s): Json<Start>) -> Reply<View> {
    act(&app, me, |store| {
        let rival = store.rival(me, id)?;
        let mut ready = app.ready();
        ready.remove(&me);
        let runners = match s.ready {
            Ready::No => return Ok(vec![]),
            Ready::Alone => vec![me],
            Ready::Together if store.rival_has_started(me, id)? => vec![me],
            Ready::Together => match rival.iter().find(|r| {
                ready.get(r).is_some_and(|(race, at)| *race == id && at.elapsed() < READY_LASTS)
            }) {
                Some(rival) => {
                    ready.remove(rival);
                    vec![me, *rival]
                }
                None => {
                    ready.insert(me, (id, Instant::now()));
                    return accept_challenge(&app, store, me, id);
                }
            },
        };
        store.start_race(&runners, id)?;
        Ok(rival)
    })
}

async fn drop_challenge(State(app): App, Me(me): Me, Path(id): Path<i64>) -> Reply<View> {
    act(&app, me, |s| s.drop_challenge(me, id))
}

async fn delete_profile(State(app): App, Me(me): Me) -> Result<StatusCode, No> {
    let friends = app.store().delete(me)?;
    app.wake(&friends);
    app.wake(&[me]);
    Ok(StatusCode::NO_CONTENT)
}

/// Sends the view whenever it changes, for as long as the app is open.
async fn live(
    State(app): App,
    Me(me): Me,
    headers: HeaderMap,
    upgrade: WebSocketUpgrade,
) -> Result<Response, No> {
    let token = token(&headers)?.to_owned();
    Ok(upgrade.max_message_size(1024).on_upgrade(async move |mut socket| {
        let news = Arc::new(Notify::new());
        news.notify_one(); // How everything is now.
        if let Some(older) = app.live().insert(me, news.clone()) {
            older.notify_one();
        }
        show_online(&app, me);
        send_news(&app, me, &token, &news, &mut socket).await;
        {
            let mut live = app.live();
            if live.get(&me).is_some_and(|n| Arc::ptr_eq(n, &news)) {
                live.remove(&me);
                app.ready().remove(&me);
            }
        }
        show_online(&app, me);
    }))
}

fn show_online(app: &Server, me: i64) {
    let friends = app.store().friends(me);
    app.wake(&friends.unwrap_or_default());
}

/// None when the profile is gone, on another phone, or in a newer connection.
fn latest(app: &Server, me: i64, token: &str, news: &Arc<Notify>) -> Option<String> {
    let store = app.store();
    if store.user(token) != Ok(me) || !Arc::ptr_eq(app.live().get(&me)?, news) {
        return None;
    }
    serde_json::to_string(&app.view(&store, me).ok()?).ok()
}

async fn send_news(app: &Server, me: i64, token: &str, news: &Arc<Notify>, socket: &mut WebSocket) {
    let mut beats = interval(BEAT);
    let mut is_there = true;
    loop {
        let message = tokio::select! {
            _ = news.notified() => match latest(app, me, token, news) {
                Some(view) => view,
                None => return,
            },
            // The app sends the empty message back.
            _ = beats.tick() => match std::mem::take(&mut is_there) {
                true => String::new(),
                false => return,
            },
            answer = socket.recv() => match answer {
                Some(Ok(_)) => {
                    is_there = true;
                    continue;
                }
                _ => return,
            },
        };
        if !matches!(timeout(SEND_LASTS, socket.send(Message::Text(message.into()))).await, Ok(Ok(()))) {
            return;
        }
    }
}

async fn save_progress(
    State(app): App,
    Path(course): Path<String>,
    headers: HeaderMap,
    body: Body,
) -> Result<StatusCode, No> {
    app.store().user(token(&headers)?)?;
    let _turn = app.uploads.acquire().await.map_err(|_| No::Broken)?;
    let file = timeout(UPLOAD_LASTS, to_bytes(body, MOST_BYTES)).await;
    let file = file.ok().and_then(Result::ok).ok_or(No::BadRequest)?;
    // Asked again: the profile may have moved to another phone meanwhile.
    let store = app.store();
    store.save_progress(store.user(token(&headers)?)?, &course, &file)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn saved_courses(State(app): App, Reader(me): Reader) -> Reply<Vec<String>> {
    app.store().saved_courses(me).map(Json)
}

async fn progress(State(app): App, Reader(me): Reader, Path(course): Path<String>) -> Result<Vec<u8>, No> {
    app.store().progress(me, &course)
}

/// What a shared link opens: a button into the app, and where to get it.
async fn invite(Path(tag): Path<String>) -> Result<Html<String>, No> {
    let (name, digits) = read_tag(&tag).ok_or(No::NoSuchTag)?;
    let page = include_str!("invite.html");
    Ok(Html(page.replace("{name}", name).replace("{digits}", &format!("{digits:04}"))))
}

async fn request_language(
    State(app): App,
    headers: HeaderMap,
    Json(r): Json<LanguageRequest>,
) -> Result<StatusCode, No> {
    if !app.logins.allows(address(&headers)) {
        return Err(No::TooMany);
    }
    app.store().request_language(&r)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn report(State(app): App, headers: HeaderMap, Json(r): Json<Report>) -> Result<StatusCode, No> {
    if !app.logins.allows(address(&headers)) {
        return Err(No::TooMany);
    }
    app.store().report(&r)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn share(State(app): App, headers: HeaderMap, Json(t): Json<NewTask>) -> Reply<Option<i64>> {
    if !app.tasks.allows(address(&headers)) {
        return Err(No::TooMany);
    }
    app.store().share(&t).map(Json)
}

async fn shared(
    State(app): App,
    Path((course, level, topic)): Path<(String, String, String)>,
) -> Reply<Vec<i64>> {
    app.store().shared(&course, &level, &topic).map(Json)
}

async fn take(State(app): App, Path(id): Path<i64>) -> Result<Response, No> {
    let task = app.store().take(id)?;
    Ok(([(header::CONTENT_TYPE, "application/json")], task).into_response())
}

/// Mail programs open links by themselves, so only the button on it unsubscribes.
async fn unsubscribe_page() -> Html<&'static str> {
    Html(include_str!("unsubscribe.html"))
}

async fn unsubscribe(State(app): App, Path(token): Path<String>) -> Result<&'static str, No> {
    app.store().unsubscribe(&token)?;
    Ok("Done. Your email address is deleted.")
}

fn number(name: &str, default: u32) -> u32 {
    env::var(name).ok().and_then(|v| v.parse().ok()).unwrap_or(default)
}

async fn stopped() {
    use tokio::signal::unix::{SignalKind, signal};
    let mut stop = signal(SignalKind::terminate()).expect("signals work");
    tokio::select! { _ = stop.recv() => {}, _ = tokio::signal::ctrl_c() => {} }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let data = env::var("STATE_DIRECTORY").unwrap_or_else(|_| "data".into());
    std::fs::create_dir_all(&data)?;
    let (pushes, waiting) = mpsc::channel();
    let app = Arc::new(Server {
        store: Mutex::new(Store::open(&format!("{data}/friends.db"))?),
        live: Mutex::default(),
        ready: Mutex::default(),
        pushes,
        uploads: Semaphore::new(UPLOADS_AT_ONCE),
        calls: Limit::new(number("CALLS_PER_MINUTE", 300)),
        logins: Limit::new(number("LOGINS_PER_HOUR", 30)),
        tasks: Limit::new(number("TASKS_PER_HOUR", 60)),
    });

    let pushing = app.clone();
    std::thread::spawn(move || {
        push::send_all(waiting, |phone| {
            let _ = pushing.store().forget_phone(phone);
        })
    });

    let timed = app.clone();
    tokio::spawn(async move {
        let mut minutes = interval(Duration::from_secs(60));
        for minute in 0u64.. {
            minutes.tick().await;
            timed.calls.reset();
            if minute % 60 == 0 {
                timed.logins.reset();
                timed.tasks.reset();
                // What went wrong is in the log, and the next hour tries again.
                let _ = timed.store().clean();
            }
        }
    });

    let routes = Router::new()
        .route("/profile", post(create).delete(delete_profile))
        .route("/login", post(login))
        .route("/sync", post(sync))
        .route("/name", post(rename))
        .route("/phone", put(set_phone))
        .route("/friends", post(befriend))
        .route("/friends/{id}", delete(part))
        .route("/friends/{id}/block", post(block))
        .route("/friends/{id}/cheer", post(cheer))
        .route("/friends/{id}/challenge", post(challenge))
        .route("/challenges/{id}", post(play).delete(drop_challenge))
        .route("/challenges/{id}/accept", post(accept))
        .route("/challenges/{id}/start", post(start))
        .route("/live", get(live))
        .route("/progress", get(saved_courses))
        .route("/progress/{course}", put(save_progress).get(progress))
        .route("/languages", post(request_language))
        .route("/reports", post(report))
        .route("/tasks", post(share))
        .route("/tasks/{id}", get(take))
        .route("/tasks/{course}/{level}/{topic}", get(shared))
        .route("/unsubscribe/{token}", get(unsubscribe_page).post(unsubscribe))
        .route("/add/{tag}", get(invite))
        // OpenRouter only returns to web pages. The code it adds is of no use here:
        // the app has the secret that goes with it.
        .route("/openrouter", get(|| async { Html(include_str!("openrouter.html")) }))
        .layer(middleware::from_fn_with_state(app.clone(), limit))
        .route("/health", get(|| async { "ok" }))
        .with_state(app);

    let listener = tokio::net::TcpListener::bind(("127.0.0.1", number("PORT", 8140) as u16)).await?;
    axum::serve(listener, routes).with_graceful_shutdown(stopped()).await?;
    Ok(())
}
