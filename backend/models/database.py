import sqlite3
import json
from config import DB_PATH

def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_conn()
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS announcements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        source_lang TEXT NOT NULL,
        targets TEXT NOT NULL,
        status TEXT DEFAULT 'completed',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        message TEXT NOT NULL,
        meta TEXT,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL,
        full_name TEXT,
        email TEXT,
        phone TEXT,
        language TEXT DEFAULT 'en',
        tracked_trains TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS notices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        text TEXT NOT NULL,
        type TEXT DEFAULT 'notice',
        active INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    c.execute('''CREATE TABLE IF NOT EXISTS sos_alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        user_name TEXT,
        user_email TEXT,
        user_phone TEXT,
        type TEXT NOT NULL,
        train_no TEXT,
        location TEXT,
        message TEXT,
        status TEXT DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    if c.execute("SELECT COUNT(*) FROM users WHERE username='admin'").fetchone()[0] == 0:
        c.execute("INSERT INTO users (username, password, role) VALUES ('admin', '123', 'admin')")
    conn.commit()
    conn.close()

def log_event(event_type, message, meta=None):
    conn = get_conn()
    conn.execute('INSERT INTO logs (type, message, meta) VALUES (?, ?, ?)',
                 (event_type, message, json.dumps(meta) if meta else None))
    conn.commit()
    conn.close()

def save_announcement(text, source_lang, targets):
    conn = get_conn()
    c = conn.cursor()
    c.execute('INSERT INTO announcements (text, source_lang, targets) VALUES (?, ?, ?)',
              (text, source_lang, json.dumps(targets)))
    aid = c.lastrowid
    conn.commit()
    conn.close()
    return aid

def get_recent_announcements(limit=20):
    conn = get_conn()
    c = conn.cursor()
    c.execute('SELECT * FROM announcements ORDER BY created_at DESC LIMIT ?', (limit,))
    results = [dict(row) for row in c.fetchall()]
    conn.close()
    return results

def get_stats():
    conn = get_conn()
    c = conn.cursor()
    count = c.execute('SELECT COUNT(*) as count FROM announcements').fetchone()['count']
    conn.close()
    return {'total_announcements': count}

def create_user(username, password, role, full_name=None, email=None, phone=None, language='en'):
    try:
        conn = get_conn()
        conn.execute('INSERT INTO users (username, password, role, full_name, email, phone, language) VALUES (?, ?, ?, ?, ?, ?, ?)',
                     (username, password, role, full_name, email, phone, language))
        conn.commit()
        conn.close()
        return True
    except:
        return False

def save_user(username, role, full_name=None, email=None, phone=None, language='en'):
    try:
        conn = get_conn()
        conn.execute('UPDATE users SET full_name=?, email=?, phone=?, language=? WHERE username=?',
                     (full_name, email, phone, language, username))
        conn.commit()
        conn.close()
        return True
    except:
        return False

def get_user(username):
    conn = get_conn()
    c = conn.cursor()
    c.execute('SELECT * FROM users WHERE username = ?', (username,))
    result = c.fetchone()
    conn.close()
    return dict(result) if result else None

def save_tracked_trains(username, trains):
    conn = get_conn()
    conn.execute('UPDATE users SET tracked_trains = ? WHERE username = ?', (json.dumps(trains), username))
    conn.commit()
    conn.close()

def get_all_users():
    conn = get_conn()
    c = conn.cursor()
    c.execute('SELECT id, username, role, full_name, email, phone, language, created_at FROM users ORDER BY created_at DESC')
    results = [dict(row) for row in c.fetchall()]
    conn.close()
    return results

def verify_user_credentials(username, password):
    conn = get_conn()
    c = conn.cursor()
    c.execute('SELECT * FROM users WHERE username = ? AND password = ?', (username, password))
    result = c.fetchone()
    conn.close()
    return dict(result) if result else None

def add_notice(text, notice_type='notice'):
    conn = get_conn()
    c = conn.cursor()
    c.execute('INSERT INTO notices (text, type) VALUES (?, ?)', (text, notice_type))
    nid = c.lastrowid
    conn.commit()
    conn.close()
    return nid

def get_active_notices():
    conn = get_conn()
    c = conn.cursor()
    c.execute('SELECT * FROM notices WHERE active = 1 ORDER BY created_at DESC')
    results = [dict(row) for row in c.fetchall()]
    conn.close()
    return results

def delete_notice(notice_id):
    conn = get_conn()
    conn.execute('DELETE FROM notices WHERE id = ?', (notice_id,))
    conn.commit()
    conn.close()
    return True

init_db()
