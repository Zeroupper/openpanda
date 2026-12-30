//! Everything the server knows, in one SQLite file.

use crate::tasks::{NewTask, Task};
use rusqlite::{Connection, OptionalExtension, Result as Sql, Row, params};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    cell::Cell,
    collections::HashMap,
    time::{SystemTime, UNIX_EPOCH},
};

const DAY: i64 = 24 * 60 * 60 * 1000;
const CHEERS_LAST: i64 = 3 * DAY;
const CHALLENGES_LAST: i64 = 14 * DAY;
const REPORTS_LAST: i64 = 90 * DAY;
/// Longer than any answer of the tutor.
const MOST_REPORTED: usize = 64 * 1024;
const MOST_FRIENDS: i64 = 100;
const MOST_OPEN_CHALLENGES: i64 = 5;
const MOST_QUESTIONS: u32 = 20;
/// About one subject at one level. More would only be more of the same.
const MOST_TASKS: usize = 30;
/// Of all subjects together: anyone can make up a course.
const MOST_TASKS_EVER: i64 = 20_000;
/// One report removes a new exercise; one that more people did takes a few.
const NEW_UNTIL_TAKEN: i64 = 10;
const REPORTS_TO_REMOVE: i64 = 3;
/// Of all saved progress together: the disk is shared.
const MOST_PROGRESS: usize = 10 * 1024 * 1024 * 1024;

const TABLES: &str = "
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  -- What someone deletes is gone from the file too.
  PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    digits INTEGER NOT NULL,
    lower_name TEXT NOT NULL,
    -- Hashes: what is in here opens no profile.
    recovery BLOB NOT NULL UNIQUE,
    token BLOB NOT NULL UNIQUE,
    streak INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 0,
    week TEXT NOT NULL DEFAULT '',
    day TEXT NOT NULL DEFAULT '',
    UNIQUE (lower_name, digits)
  );
  -- What one is to the other: asked, friend or blocked. Friends have a row each.
  CREATE TABLE IF NOT EXISTS links (
    who INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    whom INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    kind TEXT NOT NULL,
    -- Of whom, as it was then: only friends see a new one.
    name TEXT NOT NULL,
    digits INTEGER NOT NULL,
    PRIMARY KEY (who, whom)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS links_whom ON links (whom);
  -- Only the last one.
  CREATE TABLE IF NOT EXISTS cheers (
    who INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    whom INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    kind TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (whom, who)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS cheers_who ON cheers (who);
  CREATE TABLE IF NOT EXISTS challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    who INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    whom INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    course TEXT NOT NULL,
    cards TEXT NOT NULL,
    total INTEGER NOT NULL,
    who_right INTEGER NOT NULL,
    whom_right INTEGER,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS challenges_who ON challenges (who);
  CREATE INDEX IF NOT EXISTS challenges_whom ON challenges (whom);
  -- Encrypted on the phone: nobody can read it here.
  CREATE TABLE IF NOT EXISTS progress (
    user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
    course TEXT NOT NULL,
    file BLOB NOT NULL,
    PRIMARY KEY (user, course)
  );
";

/// Both play at the same time, or one after the other: how far each one is. Those
/// from before this were sent after the first one had played.
const LIVE_CHALLENGES: &str = "
  BEGIN;
  ALTER TABLE challenges ADD COLUMN accepted INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE challenges ADD COLUMN who_done INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE challenges ADD COLUMN whom_done INTEGER NOT NULL DEFAULT 0;
  UPDATE challenges SET who_done = total, whom_done = IIF(whom_right IS NULL, 0, total),
    accepted = whom_right IS NOT NULL, whom_right = IFNULL(whom_right, 0);
  PRAGMA user_version = 1;
  COMMIT;
";

const LOOKS: &str = "
  BEGIN;
  ALTER TABLE users ADD COLUMN look TEXT NOT NULL DEFAULT '';
  PRAGMA user_version = 2;
  COMMIT;
";

/// When each one ran off, or 0, and the ms from there to each right answer.
const RACES: &str = "
  BEGIN;
  ALTER TABLE challenges ADD COLUMN who_start INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE challenges ADD COLUMN whom_start INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE challenges ADD COLUMN who_run TEXT NOT NULL DEFAULT '';
  ALTER TABLE challenges ADD COLUMN whom_run TEXT NOT NULL DEFAULT '';
  PRAGMA user_version = 3;
  COMMIT;
";
/// Where to reach the phone when the app is closed, and what to say there in its
/// language: a title and a text for each kind of news, as JSON.
const PHONES: &str = "
  BEGIN;
  ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT '';
  ALTER TABLE users ADD COLUMN words TEXT NOT NULL DEFAULT '';
  CREATE INDEX users_phone ON users (phone);
  PRAGMA user_version = 4;
  COMMIT;
";

/// Whether the most right answers win, and not the fastest.
const BY_RIGHT: &str = "
  BEGIN;
  ALTER TABLE challenges ADD COLUMN by_right INTEGER NOT NULL DEFAULT 0;
  PRAGMA user_version = 5;
  COMMIT;
";

/// Who wants which language, and where to tell them it is there.
const LANGUAGES: &str = "
  BEGIN;
  CREATE TABLE languages (
    email TEXT NOT NULL,
    known TEXT NOT NULL,
    target TEXT NOT NULL,
    -- When they agreed to news about the app, or 0.
    news INTEGER NOT NULL,
    -- For the link to unsubscribe, in every email.
    token TEXT NOT NULL UNIQUE,
    at INTEGER NOT NULL,
    PRIMARY KEY (email, known, target)
  );
  PRAGMA user_version = 6;
  COMMIT;
";

/// What the AI tutor answered that someone found offensive, and which model it was.
const REPORTS: &str = "
  BEGIN;
  CREATE TABLE reports (
    answer TEXT NOT NULL,
    model TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  PRAGMA user_version = 7;
  COMMIT;
";

/// Exercises to share. How often one was taken and reported, but not by whom.
const TASKS: &str = "
  BEGIN;
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course TEXT NOT NULL,
    level TEXT NOT NULL,
    topic TEXT NOT NULL,
    task TEXT NOT NULL,
    taken INTEGER NOT NULL DEFAULT 0,
    reports INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX tasks_slot ON tasks (course, level, topic);
  PRAGMA user_version = 8;
  COMMIT;
";

/// Time for 3, 2, 1.
const COUNTDOWN: i64 = 4000;

/// Why not. The app has the words for each.
#[derive(Debug, PartialEq)]
pub enum No {
    /// Not a profile, or one that has moved to another phone.
    Auth,
    BadName,
    BadEmail,
    NoSuchTag,
    Yourself,
    TooMany,
    BadRequest,
    Broken,
}

impl From<rusqlite::Error> for No {
    fn from(e: rusqlite::Error) -> Self {
        eprintln!("database: {e}");
        No::Broken
    }
}

type Answer<T> = Result<T, No>;
/// Whose view an action has changed, besides the one who did it.
type Changed = Answer<Vec<i64>>;

#[derive(Serialize)]
pub struct Person {
    pub id: i64,
    pub name: String,
    pub tag: String,
}

#[derive(Serialize)]
pub struct Friend {
    #[serde(flatten)]
    pub person: Person,
    streak: u32,
    points: u32,
    /// The Monday the points are of, and the day the friend was last here.
    week: String,
    day: String,
    /// How their panda looks, as the app wrote it.
    look: String,
    /// The last one from them.
    cheer: Option<String>,
    /// Whether they have the app open.
    pub online: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Challenge {
    pub id: i64,
    friend: i64,
    /// Whether it was me who started it.
    mine: bool,
    course: String,
    cards: String,
    total: u32,
    /// Whether the most right answers win, and not the fastest.
    by_right: bool,
    accepted: bool,
    /// How many questions each has answered, and how many of them right.
    my_done: u32,
    my_right: u32,
    friend_done: u32,
    friend_right: u32,
    pub my_start: i64,
    pub friend_start: i64,
    my_run: String,
    friend_run: String,
    at: i64,
}

/// All the friends screen shows. The answer to every action.
#[derive(Serialize)]
pub struct View {
    /// A higher one is newer.
    version: i64,
    /// The time here: a phone has its own.
    now: i64,
    pub me: Person,
    pub friends: Vec<Friend>,
    /// Who asks to be friends, and who has not answered yet.
    pub asking: Vec<Person>,
    pub asked: Vec<Person>,
    pub blocked: Vec<Person>,
    pub challenges: Vec<Challenge>,
}

#[derive(Deserialize)]
pub struct Score {
    pub streak: u32,
    pub points: u32,
    pub week: String,
    pub day: String,
    /// Older apps do not send it.
    pub look: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewChallenge {
    pub course: String,
    pub cards: String,
    pub total: u32,
    /// Older apps do not send it.
    #[serde(default)]
    pub by_right: bool,
}

#[derive(Deserialize)]
pub struct Progress {
    pub done: u32,
    pub right: u32,
    /// Older apps do not send it.
    pub run: Option<String>,
}

#[derive(Deserialize)]
pub struct LanguageRequest {
    pub email: String,
    pub known: String,
    pub target: String,
    /// Whether they agreed to news about the app.
    pub news: bool,
}

#[derive(Deserialize)]
pub struct Report {
    pub answer: String,
    pub model: String,
    /// The shared exercise it is in, if it is in one.
    pub task: Option<i64>,
}

pub type Words = HashMap<String, (String, String)>;

/// Without a token when the phone allows no notifications.
#[derive(Deserialize)]
pub struct Phone {
    pub token: String,
    pub words: Words,
}

/// A notification for a closed app.
#[derive(Debug, PartialEq)]
pub struct Push {
    pub phone: String,
    pub title: String,
    pub body: String,
}

pub fn hash(secret: &str) -> [u8; 32] {
    Sha256::digest(secret).into()
}

fn random<const N: usize>() -> [u8; N] {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).expect("the system has randomness");
    bytes
}

fn new_token() -> String {
    random::<32>().iter().map(|b| format!("{b:02x}")).collect()
}

fn now() -> i64 {
    let since = SystemTime::now().duration_since(UNIX_EPOCH);
    since.expect("the clock is past 1970").as_millis() as i64
}

fn valid_name(name: &str) -> bool {
    (2..=16).contains(&name.chars().count()) && name.chars().all(char::is_alphanumeric)
}

fn valid_course(course: &str) -> bool {
    (2..=20).contains(&course.len()) && course.bytes().all(|b| b.is_ascii_lowercase())
}

fn valid_look(look: &str) -> bool {
    look.len() <= 300 && look.bytes().all(|b| b.is_ascii_alphanumeric() || b":,".contains(&b))
}

fn valid_email(email: &str) -> bool {
    let has_domain = email.split_once('@').is_some_and(|(name, domain)| {
        !name.is_empty()
            && domain.contains('.')
            && domain.split('.').all(|part| !part.is_empty() && part.chars().all(|c| c.is_alphanumeric() || c == '-'))
    });
    has_domain && email.len() <= 254 && !email.contains(|c: char| c.is_whitespace() || c.is_control())
}

fn valid_language(language: &str) -> bool {
    (2..=40).contains(&language.chars().count()) && !language.contains(char::is_control)
}

fn valid_date(date: &str) -> bool {
    date.len() == 10 && date.bytes().all(|b| b.is_ascii_digit() || b == b'-')
}

/// `Anna#0042`, or `Anna-0042` as in a link.
pub fn read_tag(tag: &str) -> Option<(&str, u32)> {
    let (name, digits) = tag.trim().rsplit_once(['#', '-'])?;
    let is_tag = valid_name(name) && digits.len() == 4 && digits.bytes().all(|b| b.is_ascii_digit());
    is_tag.then(|| (name, digits.parse().unwrap_or_default()))
}

/// From a row that starts with id, name, digits.
fn person(row: &Row) -> Sql<Person> {
    let (name, digits): (String, u32) = (row.get(1)?, row.get(2)?);
    Ok(Person { id: row.get(0)?, tag: format!("{name}#{digits:04}"), name })
}

pub struct Store {
    db: Connection,
    version: Cell<i64>,
}

impl Store {
    pub fn open(path: &str) -> Sql<Self> {
        let db = Connection::open(path)?;
        db.set_prepared_statement_cache_capacity(64);
        db.execute_batch(TABLES)?;
        let version: usize = db.query_row("PRAGMA user_version", [], |r| r.get(0))?;
        for step in [LIVE_CHALLENGES, LOOKS, RACES, PHONES, BY_RIGHT, LANGUAGES, REPORTS, TASKS].iter().skip(version) {
            db.execute_batch(step)?;
        }
        // From the time, so that it also goes up over a restart.
        Ok(Self { db, version: Cell::new(now()) })
    }

    fn run(&self, sql: &str, params: impl rusqlite::Params) -> Sql<usize> {
        self.db.prepare_cached(sql)?.execute(params)
    }

    fn one<T: rusqlite::types::FromSql>(&self, sql: &str, params: impl rusqlite::Params) -> Sql<Option<T>> {
        self.db.prepare_cached(sql)?.query_row(params, |r| r.get(0)).optional()
    }

    fn all<T>(&self, sql: &str, params: impl rusqlite::Params, read: fn(&Row) -> Sql<T>) -> Sql<Vec<T>> {
        self.db.prepare_cached(sql)?.query_map(params, read)?.collect()
    }

    /// All of it happens, or nothing.
    pub fn atomic<T>(&self, action: impl FnOnce(&Self) -> Answer<T>) -> Answer<T> {
        let transaction = self.db.unchecked_transaction()?;
        let answer = action(self)?;
        transaction.commit()?;
        Ok(answer)
    }

    /// Digits that make the name one of a kind.
    fn free_digits(&self, name: &str) -> Answer<u32> {
        for _ in 0..20 {
            let digits = u32::from_le_bytes(random()) % 10_000;
            let sql = "SELECT 1 FROM users WHERE lower_name = ? AND digits = ?";
            if self.one::<i64>(sql, params![name.to_lowercase(), digits])?.is_none() {
                return Ok(digits);
            }
        }
        Err(No::BadName)
    }

    /// The token of the new profile, for its phone only.
    pub fn create(&self, name: &str, recovery: &str) -> Answer<(i64, String)> {
        if !valid_name(name) {
            return Err(No::BadName);
        }
        if recovery.len() != 64 {
            return Err(No::BadRequest);
        }
        let token = new_token();
        self.run(
            "INSERT INTO users (name, lower_name, digits, recovery, token) VALUES (?, ?, ?, ?, ?)",
            params![name, name.to_lowercase(), self.free_digits(name)?, hash(recovery), hash(&token)],
        )?;
        Ok((self.db.last_insert_rowid(), token))
    }

    /// Moves the profile to the phone that asks: the token of the last one stops
    /// working.
    pub fn login(&self, recovery: &str) -> Answer<(i64, String)> {
        let token = new_token();
        let sql = "UPDATE users SET token = ?, phone = '' WHERE recovery = ? RETURNING id";
        let id = self.one(sql, params![hash(&token), hash(recovery)])?.ok_or(No::Auth)?;
        Ok((id, token))
    }

    pub fn user(&self, token: &str) -> Answer<i64> {
        self.one("SELECT id FROM users WHERE token = ?", [hash(token)])?.ok_or(No::Auth)
    }

    /// Whose saved progress it is: the phone with the profile, or one with the code
    /// that is about to take it over.
    pub fn reader(&self, secret: &str) -> Answer<i64> {
        let sql = "SELECT id FROM users WHERE token = ?1 OR recovery = ?1";
        self.one(sql, [hash(secret)])?.ok_or(No::Auth)
    }

    pub fn delete(&self, me: i64) -> Changed {
        let friends = self.friends(me)?;
        self.run("DELETE FROM users WHERE id = ?", [me])?;
        Ok(friends)
    }

    pub fn friends(&self, me: i64) -> Changed {
        Ok(self.all("SELECT whom FROM links WHERE who = ? AND kind = 'friend'", [me], |r| r.get(0))?)
    }

    pub fn rename(&self, me: i64, name: &str) -> Changed {
        if !valid_name(name) {
            return Err(No::BadName);
        }
        self.run(
            "UPDATE users SET name = ?, lower_name = ?, digits = ? WHERE id = ?",
            params![name, name.to_lowercase(), self.free_digits(name)?, me],
        )?;
        self.friends(me)
    }

    pub fn score(&self, me: i64, s: &Score) -> Changed {
        let look_ok = s.look.as_deref().is_none_or(valid_look);
        if !valid_date(&s.week) || !valid_date(&s.day) || !look_ok {
            return Err(No::BadRequest);
        }
        self.run(
            "UPDATE users SET streak = ?, points = ?, week = ?, day = ?, look = IFNULL(?, look) WHERE id = ?",
            params![s.streak.min(9_999), s.points.min(99_999), s.week, s.day, s.look, me],
        )?;
        self.friends(me)
    }

    pub fn set_phone(&self, me: i64, phone: &Phone) -> Answer<()> {
        let words = serde_json::to_string(&phone.words).map_err(|_| No::BadRequest)?;
        let of_expo = ["ExponentPushToken[", "ExpoPushToken["].iter().any(|s| phone.token.starts_with(s));
        let token_ok = phone.token.is_empty() || of_expo && phone.token.len() <= 100;
        if !token_ok || words.len() > 1000 {
            return Err(No::BadRequest);
        }
        // It may have had another profile before.
        self.forget_phone(&phone.token)?;
        self.run("UPDATE users SET phone = ?, words = ? WHERE id = ?", params![phone.token, words, me])?;
        Ok(())
    }

    pub fn forget_phone(&self, token: &str) -> Sql<usize> {
        self.run("UPDATE users SET phone = '' WHERE phone = ?", [token])
    }

    /// What to tell `to` about `from`, if there is a phone to tell.
    pub fn push(&self, from: i64, to: i64, kind: &str) -> Answer<Option<Push>> {
        let sql = "SELECT phone, words FROM users WHERE id = ? AND phone != ''";
        let Some((phone, words)) = self.all(sql, [to], |r| Ok((r.get(0)?, r.get::<_, String>(1)?)))?.pop() else {
            return Ok(None);
        };
        let myself = "SELECT id, name, digits FROM users WHERE id = ?";
        let from = self.all(myself, [from], person)?.pop().ok_or(No::Auth)?;
        // A stranger can only be told apart by the whole tag.
        let name = if kind == "asking" { &from.tag } else { &from.name };
        let words: Words = serde_json::from_str(&words).unwrap_or_default();
        Ok(words.get(kind).map(|(title, body)| Push {
            phone,
            title: title.replace("{0}", name),
            body: body.clone(),
        }))
    }

    fn link(&self, who: i64, whom: i64) -> Sql<Option<String>> {
        self.one("SELECT kind FROM links WHERE who = ? AND whom = ?", [who, whom])
    }

    fn set_link(&self, who: i64, whom: i64, kind: &str) -> Sql<usize> {
        self.run(
            "INSERT INTO links SELECT ?1, id, ?3, name, digits FROM users WHERE id = ?2
             ON CONFLICT DO UPDATE SET kind = excluded.kind",
            params![who, whom, kind],
        )
    }

    fn must_be_friends(&self, me: i64, other: i64) -> Answer<()> {
        match self.link(me, other)?.as_deref() {
            Some("friend") => Ok(()),
            _ => Err(No::BadRequest),
        }
    }

    /// Asks someone to be friends, or says yes if they asked first. Someone who
    /// has blocked me looks like someone who does not answer.
    pub fn befriend(&self, me: i64, tag: &str) -> Changed {
        let (name, digits) = read_tag(tag).ok_or(No::NoSuchTag)?;
        let sql = "SELECT id FROM users WHERE lower_name = ? AND digits = ?";
        let other = self.one(sql, params![name.to_lowercase(), digits])?.ok_or(No::NoSuchTag)?;
        if other == me {
            return Err(No::Yourself);
        }
        if matches!(self.link(me, other)?.as_deref(), Some("friend" | "asked")) {
            return Ok(vec![]);
        }
        let sql = "SELECT COUNT(*) FROM links WHERE who = ? AND kind != 'blocked'";
        if self.one::<i64>(sql, [me])?.unwrap_or(0) >= MOST_FRIENDS {
            return Err(No::TooMany);
        }
        if self.link(other, me)?.as_deref() == Some("asked") {
            self.set_link(other, me, "friend")?;
            self.set_link(me, other, "friend")?;
        } else {
            self.set_link(me, other, "asked")?;
        }
        Ok(vec![other])
    }

    /// Whether `other` sees that I asked.
    pub fn is_asking(&self, me: i64, other: i64) -> Sql<bool> {
        Ok(self.link(me, other)?.as_deref() == Some("asked") && self.link(other, me)?.is_none())
    }

    /// Ends whatever there is between the two, but not their block of me.
    pub fn part(&self, me: i64, other: i64) -> Changed {
        self.run("DELETE FROM links WHERE who = ? AND whom = ?", [me, other])?;
        self.forget(other, me)?;
        Ok(vec![other])
    }

    /// What `who` had with `whom`, but not a block.
    fn forget(&self, who: i64, whom: i64) -> Answer<()> {
        self.run("DELETE FROM links WHERE who = ? AND whom = ? AND kind != 'blocked'", [who, whom])?;
        for table in ["cheers", "challenges"] {
            let sql = format!("DELETE FROM {table} WHERE (who = ?1 AND whom = ?2) OR (who = ?2 AND whom = ?1)");
            self.run(&sql, [who, whom])?;
        }
        Ok(())
    }

    pub fn block(&self, me: i64, other: i64) -> Changed {
        // Only someone who has reached me, so that nobody can look for who exists.
        if self.link(me, other)?.is_none() && self.link(other, me)?.is_none() {
            return Err(No::BadRequest);
        }
        self.forget(other, me)?;
        self.set_link(me, other, "blocked")?;
        Ok(vec![other])
    }

    pub fn cheer(&self, me: i64, friend: i64, kind: &str) -> Changed {
        if !["streak", "practise", "great"].contains(&kind) {
            return Err(No::BadRequest);
        }
        self.must_be_friends(me, friend)?;
        let sql = "INSERT OR REPLACE INTO cheers (who, whom, kind, at) VALUES (?, ?, ?, ?)";
        self.run(sql, params![me, friend, kind, now()])?;
        Ok(vec![friend])
    }

    pub fn challenge(&self, me: i64, friend: i64, c: &NewChallenge) -> Changed {
        let cards_ok = (1..=400).contains(&c.cards.len())
            && c.cards.bytes().all(|b| b.is_ascii_alphanumeric() || b":,_".contains(&b));
        let total_ok = c.cards.split(',').count() == c.total as usize && c.total <= MOST_QUESTIONS;
        if !cards_ok || !total_ok || !valid_course(&c.course) {
            return Err(No::BadRequest);
        }
        self.must_be_friends(me, friend)?;
        // Both ask at the same time: one race for the two of them.
        let sql = "SELECT 1 FROM challenges WHERE who = ?2 AND whom = ?1 AND course = ?3 AND at > ?4 AND by_right = ?5
                   AND who_start + whom_start + who_done + whom_done = 0";
        if self.one::<i64>(sql, params![me, friend, c.course, now() - CHALLENGES_LAST, c.by_right])?.is_some() {
            return Ok(vec![]);
        }
        // Sent again because the first answer got lost.
        let sql = "SELECT 1 FROM challenges WHERE who = ? AND whom = ? AND cards = ? AND by_right = ? AND whom_done < total";
        if self.one::<i64>(sql, params![me, friend, c.cards, c.by_right])?.is_some() {
            return Ok(vec![]);
        }
        let sql = "SELECT COUNT(*) FROM challenges WHERE who = ? AND whom = ? AND whom_done < total";
        if self.one::<i64>(sql, [me, friend])?.unwrap_or(0) >= MOST_OPEN_CHALLENGES {
            return Err(No::TooMany);
        }
        self.run(
            "INSERT INTO challenges (who, whom, course, cards, total, by_right, who_right, whom_right, at)
             VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)",
            params![me, friend, c.course, c.cards, c.total, c.by_right, now()],
        )?;
        Ok(vec![friend])
    }

    /// The other one in a challenge of mine.
    pub fn rival(&self, me: i64, id: i64) -> Changed {
        let sql = "SELECT IIF(who = ?2, whom, who) FROM challenges WHERE id = ?1 AND ?2 IN (who, whom)";
        Ok(self.all(sql, [id, me], |r| r.get(0))?)
    }

    pub fn accept_challenge(&self, me: i64, id: i64) -> Changed {
        let sql = "UPDATE challenges SET accepted = 1 WHERE id = ? AND whom = ? AND accepted = 0";
        match self.run(sql, [id, me])? {
            0 => Ok(vec![]),
            _ => self.rival(me, id),
        }
    }

    /// These run off together, except who already did.
    pub fn start_race(&self, runners: &[i64], id: i64) -> Sql<()> {
        let start = now() + COUNTDOWN;
        for side in ["who", "whom"] {
            let sql = format!(
                "UPDATE challenges SET {side}_start = ?1, accepted = accepted OR whom = ?3
                 WHERE id = ?2 AND {side} = ?3 AND {side}_start = 0"
            );
            for me in runners {
                self.run(&sql, [start, id, *me])?;
            }
        }
        Ok(())
    }

    /// Whether the one I race against is already on the way, or was. Older apps
    /// only say what they answered.
    pub fn rival_has_started(&self, me: i64, id: i64) -> Sql<bool> {
        let sql = "SELECT IIF(who = ?2, whom_start + whom_done, who_start + who_done) FROM challenges WHERE id = ?1";
        Ok(self.one::<i64>(sql, [id, me])?.is_some_and(|start| start > 0))
    }

    /// Only ever goes forward: the first answer to a question counts.
    pub fn play_challenge(&self, me: i64, id: i64, p: &Progress) -> Changed {
        let run = p.run.as_deref().unwrap_or_default();
        let run_ok = run.len() <= 200 && run.bytes().all(|b| b.is_ascii_digit() || b == b',');
        if p.right > p.done || !run_ok {
            return Err(No::BadRequest);
        }
        for side in ["who", "whom"] {
            let sql = format!(
                "UPDATE challenges SET {side}_done = ?1, {side}_right = ?2, {side}_run = ?5,
                   accepted = accepted OR whom = ?4
                 WHERE id = ?3 AND {side} = ?4 AND {side}_done < ?1 AND ?1 <= total"
            );
            self.run(&sql, params![p.done, p.right, id, me, run])?;
        }
        self.rival(me, id)
    }

    pub fn drop_challenge(&self, me: i64, id: i64) -> Changed {
        let rival = self.rival(me, id)?;
        self.run("DELETE FROM challenges WHERE id = ?1 AND (who = ?2 OR whom = ?2)", [id, me])?;
        Ok(rival)
    }

    pub fn save_progress(&self, me: i64, course: &str, file: &[u8]) -> Answer<()> {
        let used = self.one("SELECT TOTAL(LENGTH(file)) FROM progress", [])?.unwrap_or(0.0);
        if !valid_course(course) || used as usize + file.len() > MOST_PROGRESS {
            return Err(No::BadRequest);
        }
        let sql = "SELECT COUNT(*) FROM progress WHERE user = ? AND course != ?";
        if self.one::<i64>(sql, params![me, course])?.unwrap_or(0) >= 10 {
            return Err(No::TooMany);
        }
        self.run("INSERT OR REPLACE INTO progress VALUES (?, ?, ?)", params![me, course, file])?;
        Ok(())
    }

    pub fn progress(&self, me: i64, course: &str) -> Answer<Vec<u8>> {
        let sql = "SELECT file FROM progress WHERE user = ? AND course = ?";
        self.one(sql, params![me, course])?.ok_or(No::BadRequest)
    }

    pub fn saved_courses(&self, me: i64) -> Answer<Vec<String>> {
        Ok(self.all("SELECT course FROM progress WHERE user = ?", [me], |r| r.get(0))?)
    }

    pub fn clean(&self) -> Answer<()> {
        self.run("DELETE FROM challenges WHERE at < ?", [now() - CHALLENGES_LAST])?;
        self.run("DELETE FROM cheers WHERE at < ?", [now() - CHEERS_LAST])?;
        self.run("DELETE FROM reports WHERE at < ?", [now() - REPORTS_LAST])?;
        Ok(())
    }

    pub fn view(&self, me: i64) -> Answer<View> {
        let mine = "SELECT whom, name, digits FROM links WHERE who = ? AND kind = ? ORDER BY name";
        let myself = "SELECT id, name, digits FROM users WHERE id = ?";
        self.version.set(self.version.get() + 1);
        Ok(View {
            version: self.version.get(),
            now: now(),
            me: self.all(myself, [me], person)?.pop().ok_or(No::Auth)?,
            friends: self.all(
                "SELECT u.id, u.name, u.digits, u.streak, u.points, u.week, u.day, u.look, c.kind
                 FROM links l JOIN users u ON u.id = l.whom
                 LEFT JOIN cheers c ON c.whom = l.who AND c.who = l.whom AND c.at > ?
                 WHERE l.who = ? AND l.kind = 'friend' ORDER BY u.lower_name",
                [now() - CHEERS_LAST, me],
                |r| {
                    Ok(Friend {
                        person: person(r)?,
                        streak: r.get(3)?,
                        points: r.get(4)?,
                        week: r.get(5)?,
                        day: r.get(6)?,
                        look: r.get(7)?,
                        cheer: r.get(8)?,
                        online: false,
                    })
                },
            )?,
            asking: self.all(
                "SELECT u.id, u.name, u.digits FROM links l JOIN users u ON u.id = l.who
                 WHERE l.whom = ?1 AND l.kind = 'asked' AND NOT EXISTS
                   (SELECT 1 FROM links WHERE who = ?1 AND whom = l.who AND kind = 'blocked')
                 ORDER BY u.lower_name LIMIT 50",
                [me],
                person,
            )?,
            asked: self.all(mine, params![me, "asked"], person)?,
            blocked: self.all(mine, params![me, "blocked"], person)?,
            challenges: self.all(
                "SELECT id, IIF(who = ?1, whom, who), who = ?1, course, cards, total, accepted,
                        IIF(who = ?1, who_done, whom_done), IIF(who = ?1, who_right, whom_right),
                        IIF(who = ?1, whom_done, who_done), IIF(who = ?1, whom_right, who_right),
                        IIF(who = ?1, who_start, whom_start), IIF(who = ?1, whom_start, who_start),
                        IIF(who = ?1, who_run, whom_run), IIF(who = ?1, whom_run, who_run), at, by_right
                 FROM challenges WHERE (who = ?1 OR whom = ?1) AND at > ?2
                 ORDER BY who_done = total AND whom_done = total, at DESC, id DESC LIMIT 100",
                [me, now() - CHALLENGES_LAST],
                |r| {
                    Ok(Challenge {
                        id: r.get(0)?,
                        friend: r.get(1)?,
                        mine: r.get(2)?,
                        course: r.get(3)?,
                        cards: r.get(4)?,
                        total: r.get(5)?,
                        accepted: r.get(6)?,
                        my_done: r.get(7)?,
                        my_right: r.get(8)?,
                        friend_done: r.get(9)?,
                        friend_right: r.get(10)?,
                        my_start: r.get(11)?,
                        friend_start: r.get(12)?,
                        my_run: r.get(13)?,
                        friend_run: r.get(14)?,
                        at: r.get(15)?,
                        by_right: r.get(16)?,
                    })
                },
            )?,
        })
    }
}

impl Store {
    pub fn request_language(&self, r: &LanguageRequest) -> Answer<()> {
        let [email, known, target] = [&r.email, &r.known, &r.target].map(|text| text.trim());
        if !valid_email(email) {
            return Err(No::BadEmail);
        }
        if !valid_language(known) || !valid_language(target) {
            return Err(No::BadRequest);
        }
        let at = now();
        self.db.execute(
            "INSERT INTO languages (email, known, target, news, token, at) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT DO UPDATE SET news = MAX(news, excluded.news)",
            params![email.to_lowercase(), known, target, if r.news { at } else { 0 }, new_token(), at],
        )?;
        Ok(())
    }

    pub fn report(&self, r: &Report) -> Answer<()> {
        if r.answer.is_empty() || r.answer.len() > MOST_REPORTED || r.model.len() > 200 {
            return Err(No::BadRequest);
        }
        self.run("INSERT INTO reports (answer, model, at) VALUES (?, ?, ?)", params![r.answer, r.model, now()])?;
        if let Some(id) = r.task {
            self.run("UPDATE tasks SET reports = reports + 1 WHERE id = ?", [id])?;
            let sql = "DELETE FROM tasks WHERE id = ? AND reports > 0 AND (taken < ? OR reports >= ?)";
            self.run(sql, [id, NEW_UNTIL_TAKEN, REPORTS_TO_REMOVE])?;
        }
        Ok(())
    }

    /// Its id, or of the one there already is like it. Nothing when there are enough.
    pub fn share(&self, new: &NewTask) -> Answer<Option<i64>> {
        let json = new.checked().ok_or(No::BadRequest)?;
        let slot = [&new.course, &new.level, &new.topic];
        let sql = "SELECT id, task FROM tasks WHERE course = ? AND level = ? AND topic = ?";
        let others: Vec<(i64, String)> = self.all(sql, slot, |r| Ok((r.get(0)?, r.get(1)?)))?;
        let is_like = |other: &str| serde_json::from_str::<Task>(other).is_ok_and(|t| t.is_like(&new.task));
        if let Some((id, _)) = others.iter().find(|(_, other)| is_like(other)) {
            return Ok(Some(*id));
        }
        let all = self.one::<i64>("SELECT COUNT(*) FROM tasks", [])?.unwrap_or(0);
        if others.len() >= MOST_TASKS || all >= MOST_TASKS_EVER {
            return Ok(None);
        }
        let sql = "INSERT INTO tasks (course, level, topic, task) VALUES (?, ?, ?, ?)";
        self.run(sql, params![new.course, new.level, new.topic, json])?;
        Ok(Some(self.db.last_insert_rowid()))
    }

    /// The app picks one its learner has not done: only the phone knows which.
    pub fn shared(&self, course: &str, level: &str, topic: &str) -> Answer<Vec<i64>> {
        let sql = "SELECT id FROM tasks WHERE course = ? AND level = ? AND topic = ?";
        Ok(self.all(sql, [course, level, topic], |r| r.get(0))?)
    }

    pub fn take(&self, id: i64) -> Answer<String> {
        self.one("UPDATE tasks SET taken = taken + 1 WHERE id = ? RETURNING task", [id])?.ok_or(No::BadRequest)
    }

    /// Forgets the address, with all it asked for.
    pub fn unsubscribe(&self, token: &str) -> Answer<()> {
        self.db.execute(
            "DELETE FROM languages WHERE email = (SELECT email FROM languages WHERE token = ?)",
            [token],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn store_of(names: [&str; 2]) -> (Store, i64, i64) {
        let store = Store::open(":memory:").unwrap();
        let [a, b] = [(names[0], "a"), (names[1], "b")]
            .map(|(name, code)| store.create(name, &code.repeat(64)).unwrap().0);
        (store, a, b)
    }

    fn tag(store: &Store, id: i64) -> String {
        store.view(id).unwrap().me.tag
    }

    fn befriend(store: &Store, a: i64, b: i64) {
        store.befriend(a, &tag(store, b)).unwrap();
        store.befriend(b, &tag(store, a).to_uppercase().replace('#', "-")).unwrap();
    }

    const ROUND: fn() -> NewChallenge = || NewChallenge {
        course: "english".into(),
        cards: ["7:en_hu"; 10].join(","),
        total: 10,
        by_right: false,
    };

    #[test]
    fn a_language_is_asked_for_with_an_email_until_unsubscribed() {
        let store = Store::open(":memory:").unwrap();
        let ask = |email: &str, target: &str, news| {
            let [email, known, target] = [email, "Polish", target].map(String::from);
            store.request_language(&LanguageRequest { email, known, target, news })
        };
        for email in ["", "anna", "anna@", "@b.eu", "anna@home", "a@b@c.eu", "an na@b.eu", "a@b.eu.", "a@b..eu", "a@b.eu,"] {
            assert_eq!(ask(email, "French", true), Err(No::BadEmail), "{email}");
        }
        assert_eq!(ask("anna@b.eu", " ", true), Err(No::BadRequest));
        ask("anna@b.eu", "French", true).unwrap();
        ask(" Anna@B.eu ", "French", false).unwrap(); // Asked again: still wants the news.
        ask("anna@b.eu", "Dutch", false).unwrap();
        ask("bo@b.eu", "French", false).unwrap();
        let count = |which: &str| -> i64 {
            store.db.query_row(&format!("SELECT COUNT(*) FROM languages {which}"), [], |r| r.get(0)).unwrap()
        };
        assert_eq!((count(""), count("WHERE news > 0")), (3, 1));
        let token: String = store
            .db
            .query_row("SELECT token FROM languages WHERE target = 'Dutch'", [], |r| r.get(0))
            .unwrap();
        store.unsubscribe("unknown").unwrap();
        store.unsubscribe(&token).unwrap();
        assert_eq!((count(""), count("WHERE email = 'bo@b.eu'")), (1, 1));
    }

    #[test]
    fn a_reported_answer_is_kept_for_a_while() {
        let store = Store::open(":memory:").unwrap();
        let report = |answer: &str| store.report(&Report { answer: answer.into(), model: "some/model".into(), task: None });
        assert_eq!(report(""), Err(No::BadRequest));
        assert_eq!(report(&"a".repeat(MOST_REPORTED + 1)), Err(No::BadRequest));
        report("old").unwrap();
        store.db.execute("UPDATE reports SET at = at - ?", [REPORTS_LAST + 1]).unwrap();
        report("new").unwrap();
        store.clean().unwrap();
        let left: String = store.db.query_row("SELECT answer FROM reports", [], |r| r.get(0)).unwrap();
        assert_eq!(left, "new");
    }

    fn text(topic: &str, text: &str) -> NewTask {
        let task = serde_json::json!({
            "course": "english", "level": "a2", "topic": topic,
            "task": {
                "title": "A day", "text": text, "glossary": [], "secret": "not kept",
                "questions": [{ "question": "Who?", "options": ["a", "b", "c", "d"], "correct_index": 1, "why": ["", "", "", ""] }],
            },
        });
        serde_json::from_value(task).unwrap()
    }

    const FOOD: &str = "Tom buys bread and cheese at the market every Saturday morning with his sister.";

    #[test]
    fn a_shared_task_is_kept_once() {
        let s = Store::open(":memory:").unwrap();
        let id = s.share(&text("Food", FOOD)).unwrap().unwrap();
        // The same with a few other words is not a new one.
        let like = FOOD.replace("Tom", "Anna").replace("sister", "mother").to_uppercase();
        assert_eq!(s.share(&text("Food", &like)), Ok(Some(id)));
        assert!(s.share(&text("Food", "We cook fish by the sea when the weather is warm and dry.")).unwrap().is_some());
        assert!(s.share(&text("Travel", FOOD)).unwrap().is_some());
        assert_eq!(s.shared("english", "a2", "Food").unwrap().len(), 2);
        assert!(s.shared("danish", "a2", "Food").unwrap().is_empty());
        assert!(s.take(id).unwrap().contains("bread") && !s.take(id).unwrap().contains("secret"));
    }

    #[test]
    fn only_whole_tasks_without_links_are_shared() {
        let s = Store::open(":memory:").unwrap();
        for bad in ["", "Too short.", &format!("{FOOD} www.example.com"), &format!("{FOOD} anna@example.com")] {
            assert_eq!(s.share(&text("Food", bad)), Err(No::BadRequest), "{bad}");
        }
        assert_eq!(s.share(&text("exam", FOOD)), Err(No::BadRequest));
        assert_eq!(s.share(&text("my own/topic", FOOD)), Err(No::BadRequest));
    }

    #[test]
    fn an_exam_is_shared_whole() {
        let s = Store::open(":memory:").unwrap();
        let part = |i: usize, section: &str| {
            let is_open = section == "writing" || section == "speaking";
            let has_text = section == "reading" || section == "listening";
            let options = if is_open { vec![] } else { vec!["a", "b", "c", "d"] };
            serde_json::json!({
                "section": section, "instructions": "Do it.", "passage_title": "",
                "passage": if has_text { FOOD } else { "" },
                "questions": [{ "id": i.to_string(), "prompt": "What?", "options": options, "correct_index": if is_open { -1 } else { 2 } }],
            })
        };
        let all = ["grammar", "vocabulary", "reading", "reading", "listening", "listening", "writing", "speaking"];
        let exam = |sections: &[&str], id: fn(usize) -> usize| -> NewTask {
            let parts: Vec<_> = sections.iter().enumerate().map(|(i, s)| part(id(i), s)).collect();
            let task = serde_json::json!({ "level": "a1", "parts": parts });
            let new = serde_json::json!({ "course": "danish", "level": "a1", "topic": "exam", "task": task });
            serde_json::from_value(new).unwrap()
        };
        let id = s.share(&exam(&all, |i| i)).unwrap().unwrap();
        assert_eq!(s.shared("danish", "a1", "exam").unwrap(), [id]);
        assert_eq!(s.share(&exam(&all[..7], |i| i)), Err(No::BadRequest));
        assert_eq!(s.share(&exam(&[&all[..3], &all[4..]].concat(), |i| i)), Err(No::BadRequest));
        assert_eq!(s.share(&exam(&all, |_| 1)), Err(No::BadRequest));

        let at_c1 = |mut new: NewTask| {
            new.level = "c1".into();
            if let Task::Exam { level, .. } = &mut new.task {
                *level = "c1".into();
            }
            new
        };
        assert!(s.share(&at_c1(exam(&all, |i| i))).unwrap().is_some());
        assert_eq!(s.share(&at_c1(text("Food", FOOD))), Err(No::BadRequest));
    }

    #[test]
    fn there_are_only_so_many_about_a_topic() {
        let s = Store::open(":memory:").unwrap();
        for i in 0..MOST_TASKS {
            let own: Vec<String> = (0..12).map(|w| format!("word{i}x{w}")).collect();
            assert!(s.share(&text("Food", &own.join(" "))).unwrap().is_some());
        }
        assert_eq!(s.share(&text("Food", FOOD)), Ok(None));
    }

    #[test]
    fn a_reported_task_goes() {
        let s = Store::open(":memory:").unwrap();
        let report = |id| s.report(&Report { answer: "bad".into(), model: "m".into(), task: Some(id) }).unwrap();
        let new = s.share(&text("Food", FOOD)).unwrap().unwrap();
        report(new);
        assert_eq!(s.take(new), Err(No::BadRequest));
        let known = s.share(&text("Food", FOOD)).unwrap().unwrap();
        for _ in 0..NEW_UNTIL_TAKEN {
            s.take(known).unwrap();
        }
        report(known);
        report(known);
        assert!(s.take(known).is_ok());
        report(known);
        assert!(s.take(known).is_err());
    }

    #[test]
    fn friends_only_after_both_said_yes() {
        let (s, anna, bo) = store_of(["Anna", "Bó2"]);
        s.befriend(anna, &tag(&s, bo)).unwrap();
        assert_eq!(s.view(anna).unwrap().asked.len(), 1);
        assert!(s.view(anna).unwrap().friends.is_empty());
        assert_eq!(s.cheer(anna, bo, "great"), Err(No::BadRequest));
        assert_eq!(s.view(bo).unwrap().asking[0].name, "Anna");
        s.befriend(bo, &tag(&s, anna)).unwrap();
        for id in [anna, bo] {
            let view = s.view(id).unwrap();
            assert_eq!((view.friends.len(), view.asking.len(), view.asked.len()), (1, 0, 0));
        }
        s.part(bo, anna).unwrap();
        assert!(s.view(anna).unwrap().friends.is_empty());
    }

    #[test]
    fn a_blocked_one_is_gone_and_cannot_tell() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        assert_eq!(s.block(anna, bo), Err(No::BadRequest));
        befriend(&s, anna, bo);
        s.challenge(bo, anna, &ROUND()).unwrap();
        s.block(anna, bo).unwrap();
        s.befriend(bo, &tag(&s, anna)).unwrap();
        assert_eq!(s.view(bo).unwrap().asked.len(), 1);
        let view = s.view(anna).unwrap();
        assert_eq!((view.asking.len(), view.blocked.len(), view.challenges.len()), (0, 1, 0));
        let known = tag(&s, anna);
        s.rename(anna, "Anne").unwrap();
        assert_eq!(s.view(bo).unwrap().asked[0].tag, known);
        s.block(bo, anna).unwrap();
        assert_eq!(s.view(bo).unwrap().blocked[0].tag, known);
        s.part(bo, anna).unwrap();
        assert_eq!(s.view(anna).unwrap().blocked.len(), 1);
    }

    #[test]
    fn both_see_how_far_the_other_is() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        assert_eq!(s.challenge(anna, bo, &ROUND()), Err(No::BadRequest));
        befriend(&s, anna, bo);
        assert_eq!(s.challenge(anna, bo, &ROUND()), Ok(vec![bo]));
        let id = s.view(bo).unwrap().challenges[0].id;
        s.challenge(anna, bo, &ROUND()).unwrap(); // The same one, sent twice.
        assert_eq!(s.view(bo).unwrap().challenges.len(), 1);
        s.accept_challenge(anna, id).unwrap(); // Not hers to accept.
        assert!(!s.view(anna).unwrap().challenges[0].accepted);
        assert_eq!(s.accept_challenge(bo, id), Ok(vec![anna]));
        assert_eq!(s.accept_challenge(bo, id), Ok(vec![])); // Said again every few seconds.
        for (who, done, right) in [(anna, 2, 1), (bo, 5, 4), (bo, 3, 3), (bo, 11, 9)] {
            s.play_challenge(who, id, &Progress { done, right, run: Some("900,1800".into()) }).unwrap();
        }
        assert_eq!(s.play_challenge(bo, id, &Progress { done: 6, right: 7, run: None }), Err(No::BadRequest));
        let c = &s.view(anna).unwrap().challenges[0];
        assert!(c.mine && c.accepted);
        assert_eq!((c.my_done, c.my_right, c.friend_done, c.friend_right), (2, 1, 5, 4));
        assert_eq!(c.friend_run, "900,1800");
        let bad = Progress { done: 7, right: 5, run: Some("<b>".into()) };
        assert_eq!(s.play_challenge(bo, id, &bad), Err(No::BadRequest));
        assert_eq!(s.drop_challenge(bo, id), Ok(vec![anna]));
        assert!(s.view(anna).unwrap().challenges.is_empty());
    }

    #[test]
    fn news_reaches_a_closed_app() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        let phone = |token: &str| Phone {
            token: format!("ExponentPushToken[{token}]"),
            words: HashMap::from([("challenge".into(), ("{0} te reta".into(), "Corre".into()))]),
        };
        assert_eq!(s.push(anna, bo, "challenge"), Ok(None));
        assert_eq!(s.set_phone(bo, &Phone { token: "x".into(), ..phone("") }), Err(No::BadRequest));
        s.set_phone(bo, &phone("b")).unwrap();
        let push = s.push(anna, bo, "challenge").unwrap().unwrap();
        assert_eq!((push.title.as_str(), push.phone.as_str()), ("Anna te reta", "ExponentPushToken[b]"));
        assert_eq!(s.push(anna, bo, "ready"), Ok(None));
        s.set_phone(anna, &phone("b")).unwrap(); // The same phone with another profile.
        assert_eq!(s.push(anna, bo, "challenge"), Ok(None));
        assert!(s.push(bo, anna, "challenge").unwrap().is_some());
        s.login(&"a".repeat(64)).unwrap(); // The profile moved away from it.
        assert_eq!(s.push(bo, anna, "challenge"), Ok(None));
    }

    #[test]
    fn asking_twice_is_no_news() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        assert_eq!(s.befriend(anna, &tag(&s, bo)), Ok(vec![bo]));
        assert_eq!(s.is_asking(anna, bo), Ok(true));
        assert_eq!(s.befriend(anna, &tag(&s, bo)), Ok(vec![]));
        s.block(bo, anna).unwrap();
        s.befriend(anna, &tag(&s, bo)).unwrap();
        assert_eq!(s.is_asking(anna, bo), Ok(false));
    }

    #[test]
    fn a_race_starts_once_for_each() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        befriend(&s, anna, bo);
        s.challenge(anna, bo, &ROUND()).unwrap();
        s.challenge(anna, bo, &NewChallenge { cards: ["8:en_hu"; 10].join(","), ..ROUND() }).unwrap();
        let ids: Vec<i64> = s.view(bo).unwrap().challenges.iter().map(|c| c.id).collect();
        let starts = |id: i64| {
            let all = s.view(anna).unwrap().challenges;
            let c = all.iter().find(|c| c.id == id).unwrap();
            (c.my_start, c.friend_start, c.accepted)
        };
        s.challenge(bo, anna, &ROUND()).unwrap(); // Asked at the same time.
        assert_eq!(s.view(bo).unwrap().challenges.len(), 2);
        s.start_race(&[anna, bo], ids[0]).unwrap();
        let (mine, theirs, accepted) = starts(ids[0]);
        assert!(mine > now() && mine == theirs && accepted);

        s.start_race(&[anna], ids[1]).unwrap(); // Alone.
        let (mine, theirs, accepted) = starts(ids[1]);
        assert!(mine > 0 && theirs == 0 && !accepted);
        assert!(s.rival_has_started(bo, ids[1]).unwrap() && !s.rival_has_started(anna, ids[1]).unwrap());
        s.start_race(&[anna, bo], ids[1]).unwrap();
        assert_eq!(starts(ids[1]).0, mine);
        assert!(starts(ids[1]).1 > 0);
    }

    #[test]
    fn a_challenge_by_right_answers_is_one_of_its_own() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        befriend(&s, anna, bo);
        s.challenge(anna, bo, &ROUND()).unwrap();
        s.challenge(bo, anna, &NewChallenge { by_right: true, ..ROUND() }).unwrap();
        s.challenge(anna, bo, &NewChallenge { by_right: true, ..ROUND() }).unwrap(); // Asked at the same time.
        let kinds: Vec<_> = s.view(anna).unwrap().challenges.iter().map(|c| (c.mine, c.by_right)).collect();
        assert_eq!(kinds, [(false, true), (true, false)]);
        let old: NewChallenge = serde_json::from_str(r#"{"course":"a","cards":"b","total":1}"#).unwrap();
        assert!(!old.by_right);
    }

    #[test]
    fn friends_see_how_the_panda_looks() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        befriend(&s, anna, bo);
        let score = |look: Option<&str>| {
            let day = "2026-12-21".to_string();
            s.score(anna, &Score { streak: 1, points: 1, week: day.clone(), day, look: look.map(Into::into) })
        };
        assert_eq!(score(Some("fur:red,hat:crown")), Ok(vec![bo]));
        score(None).unwrap();
        assert_eq!(s.view(bo).unwrap().friends[0].look, "fur:red,hat:crown");
        assert_eq!(score(Some("<b>")), Err(No::BadRequest));
        assert_eq!(score(Some(&"a".repeat(301))), Err(No::BadRequest));
        score(Some("")).unwrap();
        assert_eq!(s.view(bo).unwrap().friends[0].look, "");
    }

    #[test]
    fn challenges_from_before_live_ones_are_kept() {
        let path = std::env::temp_dir().join(format!("openpanda-{}.db", new_token()));
        let path = path.to_str().unwrap();
        let old = Connection::open(path).unwrap();
        old.execute_batch(TABLES).unwrap();
        old.execute_batch(
            "INSERT INTO users (id, name, digits, lower_name, recovery, token)
               VALUES (1, 'Anna', 1, 'anna', 'a', 'a'), (2, 'Bo', 2, 'bo', 'b', 'b');
             INSERT INTO challenges (who, whom, course, cards, total, who_right, whom_right, at)
               VALUES (1, 2, 'english', '1:en_hu', 10, 8, 9, 9e15), (1, 2, 'english', '2:en_hu', 10, 7, NULL, 9e15);",
        )
        .unwrap();
        drop(old);
        drop(Store::open(path).unwrap());
        let seen = Store::open(path).unwrap().view(2).unwrap().challenges;
        let of = |c: &Challenge| (c.accepted, c.my_done, c.my_right, c.friend_done, c.friend_right);
        assert_eq!(seen.iter().map(of).collect::<Vec<_>>(), [(false, 0, 0, 10, 7), (true, 10, 9, 10, 8)]);
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn a_profile_moves_to_the_phone_with_the_code() {
        let s = Store::open(":memory:").unwrap();
        let code = "c".repeat(64);
        let (id, old) = s.create("Anna", &code).unwrap();
        assert_eq!((s.reader(&code), s.user(&code), s.user(&old)), (Ok(id), Err(No::Auth), Ok(id)));
        let (same, new) = s.login(&code).unwrap();
        assert_eq!((same, s.user(&new)), (id, Ok(id)));
        assert_eq!(s.user(&old), Err(No::Auth));
        assert_eq!(s.login(&"d".repeat(64)), Err(No::Auth));
        s.save_progress(id, "danish", b"locked").unwrap();
        assert_eq!(s.progress(id, "danish"), Ok(b"locked".to_vec()));
        s.delete(id).unwrap();
        assert_eq!(s.progress(id, "danish"), Err(No::BadRequest));
        assert_eq!(s.user(&new), Err(No::Auth));
    }

    #[test]
    fn half_an_action_is_undone() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        befriend(&s, anna, bo);
        let failed = s.atomic(|s| s.part(anna, bo).and(Err::<(), _>(No::Broken)));
        assert_eq!((failed, s.view(anna).unwrap().friends.len()), (Err(No::Broken), 1));
    }

    #[test]
    fn names_and_tags() {
        for bad in ["A", "with space", "<b>", "seventeenlettersx", "a#1"] {
            assert!(!valid_name(bad), "{bad}");
        }
        assert_eq!(read_tag(" Årsæl#0042 "), Some(("Årsæl", 42)));
        for bad in ["Anna", "Anna#42", "Anna#00421", "#0042", "Anna#+042"] {
            assert_eq!(read_tag(bad), None, "{bad}");
        }
    }
}
