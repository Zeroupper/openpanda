//! Exercises the AI wrote for one learner, for others to do too. Nothing in here
//! says who that was.

use serde::{Deserialize, Serialize};
use std::collections::HashSet;

/// Longer than any exam.
const MOST_BYTES: usize = 64 * 1024;
/// Three in a row, of a text worth reading. Less looks like everything.
const FEWEST_PHRASES: usize = 10;
const SECTIONS: [&str; 6] = ["grammar", "vocabulary", "reading", "listening", "writing", "speaking"];
/// The topic of a whole exam.
const EXAM: &str = "exam";

#[derive(Deserialize)]
pub struct NewTask {
    /// Also with the language it is explained in: "danish" or "danish-pl-pl".
    pub course: String,
    pub level: String,
    pub topic: String,
    pub task: Task,
}

/// Only what is named here is kept of what the app sends.
#[derive(Clone, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Task {
    Text { title: String, text: String, questions: Vec<Question>, glossary: Vec<Word> },
    Exam { level: String, parts: Vec<Part> },
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Question {
    question: String,
    options: Vec<String>,
    correct_index: usize,
    why: Vec<String>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Word {
    target: String,
    known: String,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Part {
    section: String,
    instructions: String,
    passage_title: String,
    passage: String,
    questions: Vec<ExamQuestion>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct ExamQuestion {
    id: String,
    prompt: String,
    options: Vec<String>,
    correct_index: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    min_words: Option<u32>,
}

fn is_choice(options: &[String], correct: usize) -> bool {
    options.len() == 4 && correct < 4 && options.iter().collect::<HashSet<_>>().len() == 4
}

/// Answers and marks are kept by them.
fn has_own_ids(parts: &[Part]) -> bool {
    let mut ids = HashSet::new();
    parts.iter().flat_map(|p| &p.questions).all(|q| ids.insert(&q.id))
}

impl NewTask {
    /// As it is kept, or nothing when it is not a whole exercise. Links and
    /// addresses have no place in one, and could lead people somewhere.
    pub fn checked(&self) -> Option<String> {
        let is_whole = match &self.task {
            Task::Text { title, text, questions, .. } => {
                self.topic != EXAM
                    && !title.is_empty()
                    && !text.is_empty()
                    && (1..=5).contains(&questions.len())
                    && questions.iter().all(|q| is_choice(&q.options, q.correct_index) && q.why.len() == 4)
            }
            Task::Exam { level, parts } => {
                self.topic == EXAM
                    && *level == self.level
                    && SECTIONS.iter().all(|s| {
                        let has_text = *s == "reading" || *s == "listening";
                        let found = parts.iter().filter(|p| p.section == *s && (!has_text || !p.passage.is_empty()));
                        found.count() >= if has_text { 2 } else { 1 }
                    })
                    && has_own_ids(parts)
                    && parts.iter().all(|p| {
                        let is_open = p.section == "writing" || p.section == "speaking";
                        SECTIONS.contains(&p.section.as_str())
                            && !p.questions.is_empty()
                            && p.questions.iter().all(|q| match is_open {
                                true => q.options.is_empty(),
                                false => is_choice(&q.options, q.correct_index as usize),
                            })
                    })
            }
        };
        let is_slot = (2..=30).contains(&self.course.len())
            && self.course.bytes().all(|b| b.is_ascii_lowercase() || b == b'-')
            && (["a1", "a2", "b1"].contains(&self.level.as_str())
                || self.topic == EXAM && ["b2", "c1"].contains(&self.level.as_str()))
            && (1..=20).contains(&self.topic.len())
            && self.topic.bytes().all(|b| b.is_ascii_alphabetic());
        let json = serde_json::to_string(&self.task).ok()?;
        let has_link = ["://", "www.", "@"].iter().any(|link| json.contains(link));
        let is_long = self.task.phrases().len() >= FEWEST_PHRASES;
        (is_whole && is_long && is_slot && !has_link && json.len() <= MOST_BYTES).then_some(json)
    }
}

impl Task {
    /// Every three words in a row.
    fn phrases(&self) -> HashSet<String> {
        let texts: Vec<&str> = match self {
            Task::Text { text, .. } => vec![text],
            Task::Exam { parts, .. } => parts
                .iter()
                .flat_map(|p| p.questions.iter().map(|q| q.prompt.as_str()).chain([p.passage.as_str()]))
                .collect(),
        };
        let all = texts.join(" ").to_lowercase();
        let words: Vec<&str> = all.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).collect();
        words.windows(3).map(|w| w.join(" ")).collect()
    }

    /// Whether half of the shorter one is also in the other.
    pub fn is_like(&self, other: &Task) -> bool {
        let (a, b) = (self.phrases(), other.phrases());
        a.intersection(&b).count() * 2 >= a.len().min(b.len())
    }
}
