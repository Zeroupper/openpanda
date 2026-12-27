//! Everything the server knows, in one SQLite file.

use rusqlite::{Connection, OptionalExtension, Result as Sql, Row, params};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::time::{SystemTime, UNIX_EPOCH};

const DAY: i64 = 24 * 60 * 60 * 1000;
const CHEERS_LAST: i64 = 3 * DAY;
const CHALLENGES_LAST: i64 = 14 * DAY;
const MOST_FRIENDS: i64 = 100;
const MOST_OPEN_CHALLENGES: i64 = 5;
const MOST_QUESTIONS: u32 = 20;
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

/// Why not. The app has the words for each.
#[derive(Debug, PartialEq)]
pub enum No {
    /// Not a profile, or one that has moved to another phone.
    Auth,
    BadName,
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
    /// The last one from them.
    cheer: Option<String>,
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
    my_right: Option<u32>,
    friend_right: Option<u32>,
    at: i64,
}

/// All the friends screen shows. The answer to every action.
#[derive(Serialize)]
pub struct View {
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
}

#[derive(Deserialize)]
pub struct NewChallenge {
    pub course: String,
    pub cards: String,
    pub total: u32,
    pub right: u32,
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
}

impl Store {
    pub fn open(path: &str) -> Sql<Self> {
        let db = Connection::open(path)?;
        db.set_prepared_statement_cache_capacity(64);
        db.execute_batch(TABLES)?;
        Ok(Self { db })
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
        let sql = "UPDATE users SET token = ? WHERE recovery = ? RETURNING id";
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

    pub fn delete(&self, me: i64) -> Answer<()> {
        self.run("DELETE FROM users WHERE id = ?", [me])?;
        Ok(())
    }

    pub fn rename(&self, me: i64, name: &str) -> Answer<()> {
        if !valid_name(name) {
            return Err(No::BadName);
        }
        self.run(
            "UPDATE users SET name = ?, lower_name = ?, digits = ? WHERE id = ?",
            params![name, name.to_lowercase(), self.free_digits(name)?, me],
        )?;
        Ok(())
    }

    pub fn score(&self, me: i64, s: &Score) -> Answer<()> {
        if !valid_date(&s.week) || !valid_date(&s.day) {
            return Err(No::BadRequest);
        }
        self.run(
            "UPDATE users SET streak = ?, points = ?, week = ?, day = ? WHERE id = ?",
            params![s.streak.min(9_999), s.points.min(99_999), s.week, s.day, me],
        )?;
        Ok(())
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
    pub fn befriend(&self, me: i64, tag: &str) -> Answer<()> {
        let (name, digits) = read_tag(tag).ok_or(No::NoSuchTag)?;
        let sql = "SELECT id FROM users WHERE lower_name = ? AND digits = ?";
        let other = self.one(sql, params![name.to_lowercase(), digits])?.ok_or(No::NoSuchTag)?;
        if other == me {
            return Err(No::Yourself);
        }
        if self.link(me, other)?.as_deref() == Some("friend") {
            return Ok(());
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
        Ok(())
    }

    /// Ends whatever there is between the two, but not their block of me.
    pub fn part(&self, me: i64, other: i64) -> Answer<()> {
        self.run("DELETE FROM links WHERE who = ? AND whom = ?", [me, other])?;
        self.forget(other, me)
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

    pub fn block(&self, me: i64, other: i64) -> Answer<()> {
        // Only someone who has reached me, so that nobody can look for who exists.
        if self.link(me, other)?.is_none() && self.link(other, me)?.is_none() {
            return Err(No::BadRequest);
        }
        self.forget(other, me)?;
        self.set_link(me, other, "blocked")?;
        Ok(())
    }

    pub fn cheer(&self, me: i64, friend: i64, kind: &str) -> Answer<()> {
        if !["streak", "practise", "great"].contains(&kind) {
            return Err(No::BadRequest);
        }
        self.must_be_friends(me, friend)?;
        let sql = "INSERT OR REPLACE INTO cheers (who, whom, kind, at) VALUES (?, ?, ?, ?)";
        self.run(sql, params![me, friend, kind, now()])?;
        Ok(())
    }

    pub fn challenge(&self, me: i64, friend: i64, c: &NewChallenge) -> Answer<()> {
        let cards_ok = (1..=400).contains(&c.cards.len())
            && c.cards.bytes().all(|b| b.is_ascii_alphanumeric() || b":,_".contains(&b));
        let score_ok = c.cards.split(',').count() == c.total as usize
            && c.total <= MOST_QUESTIONS
            && c.right <= c.total;
        if !cards_ok || !score_ok || !valid_course(&c.course) {
            return Err(No::BadRequest);
        }
        self.must_be_friends(me, friend)?;
        // Sent again because the first answer got lost.
        let sql = "SELECT 1 FROM challenges WHERE who = ? AND whom = ? AND cards = ? AND whom_right IS NULL";
        if self.one::<i64>(sql, params![me, friend, c.cards])?.is_some() {
            return Ok(());
        }
        let sql = "SELECT COUNT(*) FROM challenges WHERE who = ? AND whom = ? AND whom_right IS NULL";
        if self.one::<i64>(sql, [me, friend])?.unwrap_or(0) >= MOST_OPEN_CHALLENGES {
            return Err(No::TooMany);
        }
        self.run(
            "INSERT INTO challenges (who, whom, course, cards, total, who_right, at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            params![me, friend, c.course, c.cards, c.total, c.right, now()],
        )?;
        Ok(())
    }

    /// Only the first result counts.
    pub fn answer_challenge(&self, me: i64, id: i64, right: u32) -> Answer<()> {
        self.run(
            "UPDATE challenges SET whom_right = MIN(?, total) WHERE id = ? AND whom = ? AND whom_right IS NULL",
            params![right, id, me],
        )?;
        Ok(())
    }

    pub fn drop_challenge(&self, me: i64, id: i64) -> Answer<()> {
        self.run("DELETE FROM challenges WHERE id = ?1 AND (who = ?2 OR whom = ?2)", [id, me])?;
        Ok(())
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
        Ok(())
    }

    pub fn view(&self, me: i64) -> Answer<View> {
        let mine = "SELECT whom, name, digits FROM links WHERE who = ? AND kind = ? ORDER BY name";
        let myself = "SELECT id, name, digits FROM users WHERE id = ?";
        Ok(View {
            me: self.all(myself, [me], person)?.pop().ok_or(No::Auth)?,
            friends: self.all(
                "SELECT u.id, u.name, u.digits, u.streak, u.points, u.week, u.day, c.kind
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
                        cheer: r.get(7)?,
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
                "SELECT id, IIF(who = ?1, whom, who), who = ?1, course, cards, total,
                        IIF(who = ?1, who_right, whom_right), IIF(who = ?1, whom_right, who_right), at
                 FROM challenges WHERE (who = ?1 OR whom = ?1) AND at > ?2
                 ORDER BY whom_right IS NOT NULL, at DESC LIMIT 100",
                [me, now() - CHALLENGES_LAST],
                |r| {
                    Ok(Challenge {
                        id: r.get(0)?,
                        friend: r.get(1)?,
                        mine: r.get(2)?,
                        course: r.get(3)?,
                        cards: r.get(4)?,
                        total: r.get(5)?,
                        my_right: r.get(6)?,
                        friend_right: r.get(7)?,
                        at: r.get(8)?,
                    })
                },
            )?,
        })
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

    const ROUND: fn() -> NewChallenge =
        || NewChallenge { course: "english".into(), cards: ["7:en_hu"; 10].join(","), total: 10, right: 8 };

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
    fn a_challenge_is_answered_once_and_only_by_the_other() {
        let (s, anna, bo) = store_of(["Anna", "Bo"]);
        assert_eq!(s.challenge(anna, bo, &ROUND()), Err(No::BadRequest));
        befriend(&s, anna, bo);
        s.challenge(anna, bo, &ROUND()).unwrap();
        let id = s.view(bo).unwrap().challenges[0].id;
        s.challenge(anna, bo, &ROUND()).unwrap(); // The same one, sent twice.
        assert_eq!(s.view(bo).unwrap().challenges.len(), 1);
        s.answer_challenge(anna, id, 1).unwrap();
        s.answer_challenge(bo, id, 99).unwrap();
        s.answer_challenge(bo, id, 3).unwrap();
        let mine = &s.view(anna).unwrap().challenges[0];
        assert_eq!((mine.mine, mine.my_right, mine.friend_right), (true, Some(8), Some(10)));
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
