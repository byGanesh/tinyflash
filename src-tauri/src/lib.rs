use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Card {
    pub id: u64,
    pub front: String,
    pub back: String,
    pub interval: u32,
    pub ease_factor: f64,
    pub due_date: DateTime<Utc>,
}

impl Card {
    pub fn new(id: u64, front: String, back: String) -> Self {
        Self {
            id,
            front,
            back,
            interval: 0,
            ease_factor: 2.5,
            due_date: Utc::now(),
        }
    }

    pub fn is_due(&self) -> bool {
        self.due_date <= Utc::now()
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Rating {
    Again = 1,
    Hard = 2,
    Good = 3,
    Easy = 4,
}

fn schedule_card(card: &mut Card, rating: Rating) {
    let days = match rating {
        Rating::Again => {
            card.ease_factor = (card.ease_factor - 0.2).max(1.3);
            1
        }
        Rating::Hard => {
            card.ease_factor = (card.ease_factor - 0.15).max(1.3);
            ((card.interval as f64) * 1.2) as u32
        }
        Rating::Good => {
            if card.interval == 0 {
                1
            } else {
                ((card.interval as f64) * card.ease_factor) as u32
            }
        }
        Rating::Easy => {
            card.ease_factor += 0.15;
            if card.interval == 0 {
                4
            } else {
                ((card.interval as f64) * card.ease_factor * 1.3) as u32
            }
        }
    };

    card.interval = days.max(1);
    card.due_date = Utc::now() + Duration::days(card.interval as i64);
}

fn get_db_path() -> PathBuf {
    let app_data = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    let app_dir = app_data.join("tinyflash-app");
    std::fs::create_dir_all(&app_dir).ok();
    app_dir.join("cards.db")
}

fn get_json_path() -> PathBuf {
    let app_data = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    let app_dir = app_data.join("tinyflash-app");
    app_dir.join("cards.json")
}

fn init_db() -> Result<rusqlite::Connection, String> {
    let conn = rusqlite::Connection::open(&get_db_path()).map_err(|e| e.to_string())?;
    conn.execute(
        "CREATE TABLE IF NOT EXISTS cards (
            id INTEGER PRIMARY KEY,
            front TEXT NOT NULL,
            back TEXT NOT NULL,
            interval INTEGER NOT NULL,
            ease_factor REAL NOT NULL,
            due_date TEXT NOT NULL
        )",
        [],
    )
    .map_err(|e| e.to_string())?;
    Ok(conn)
}

fn migrate_from_json() -> Result<(), String> {
    let json_path = get_json_path();
    if !json_path.exists() {
        return Ok(());
    }
    let content = std::fs::read_to_string(&json_path).map_err(|e| e.to_string())?;
    let cards: Vec<Card> = serde_json::from_str(&content).map_err(|e| e.to_string())?;
    let conn = init_db()?;
    for card in cards {
        conn.execute(
            "INSERT INTO cards (id, front, back, interval, ease_factor, due_date) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            rusqlite::params![card.id, card.front, card.back, card.interval, card.ease_factor, card.due_date.to_rfc3339()],
        ).map_err(|e| e.to_string())?;
    }
    std::fs::remove_file(json_path).ok();
    Ok(())
}

fn load_cards() -> Result<Vec<Card>, String> {
    let conn = init_db()?;
    let mut stmt = conn
        .prepare("SELECT id, front, back, interval, ease_factor, due_date FROM cards")
        .map_err(|e| e.to_string())?;
    let cards = stmt
        .query_map([], |row| {
            let due_str: String = row.get(5)?;
            let due_date = DateTime::parse_from_rfc3339(&due_str)
                .map(|dt| dt.with_timezone(&Utc))
                .unwrap_or_else(|_| Utc::now());
            Ok(Card {
                id: row.get(0)?,
                front: row.get(1)?,
                back: row.get(2)?,
                interval: row.get(3)?,
                ease_factor: row.get(4)?,
                due_date,
            })
        })
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    Ok(cards)
}

fn save_cards(cards: &[Card]) -> Result<(), String> {
    let conn = init_db()?;
    conn.execute("DELETE FROM cards", []).map_err(|e| e.to_string())?;
    for card in cards {
        conn.execute(
            "INSERT INTO cards (id, front, back, interval, ease_factor, due_date) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            rusqlite::params![card.id, card.front, card.back, card.interval, card.ease_factor, card.due_date.to_rfc3339()],
        ).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn get_cards() -> Vec<Card> {
    load_cards().unwrap_or_default()
}

#[tauri::command]
fn add_card(front: String, back: String) -> Result<Card, String> {
    let mut cards = load_cards()?;
    let id = cards.iter().map(|c| c.id).max().unwrap_or(0) + 1;
    let card = Card::new(id, front, back);
    cards.push(card.clone());
    save_cards(&cards)?;
    Ok(card)
}

#[tauri::command]
fn delete_card(id: u64) -> Result<(), String> {
    let mut cards = load_cards()?;
    cards.retain(|c| c.id != id);
    save_cards(&cards)
}

#[tauri::command]
fn rate_card(id: u64, rating: u8) -> Result<Card, String> {
    let mut cards = load_cards()?;
    let card = cards
        .iter_mut()
        .find(|c| c.id == id)
        .ok_or("Card not found")?;

    let rating = match rating {
        1 => Rating::Again,
        2 => Rating::Hard,
        3 => Rating::Good,
        4 => Rating::Easy,
        _ => return Err("Invalid rating".to_string()),
    };

    schedule_card(card, rating);
    let updated = card.clone();
    save_cards(&cards)?;
    Ok(updated)
}

#[tauri::command]
fn import_csv(path: String) -> Result<Vec<Card>, String> {
    let mut cards = load_cards()?;
    let mut reader = csv::ReaderBuilder::new()
        .has_headers(false)
        .from_path(&path)
        .map_err(|e| e.to_string())?;

    let mut new_id = cards.iter().map(|c| c.id).max().unwrap_or(0);

    for result in reader.records() {
        let record = result.map_err(|e| e.to_string())?;
        if let (Some(front), Some(back)) = (record.get(0), record.get(1)) {
            if !front.is_empty() && !back.is_empty() {
                new_id += 1;
                cards.push(Card::new(new_id, front.to_string(), back.to_string()));
            }
        }
    }

    save_cards(&cards)?;
    Ok(cards)
}

#[tauri::command]
fn get_due_cards() -> Vec<Card> {
    load_cards()
        .unwrap_or_default()
        .into_iter()
        .filter(|c| c.is_due())
        .collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    migrate_from_json().ok();
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            get_cards,
            add_card,
            delete_card,
            rate_card,
            import_csv,
            get_due_cards
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}