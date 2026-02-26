import sqlite3
from werkzeug.security import generate_password_hash
from datetime import datetime, timezone

def patch():
    conn = sqlite3.connect('app.db')
    cursor = conn.cursor()

    # 1. Insert Roles
    roles = [
        ("teacher", "Chemistry tutor / Owner"),
        ("student", "Student user"),
        ("parent", "Parent of student")
    ]
    for r, d in roles:
        cursor.execute("SELECT id FROM roles WHERE name = ?", (r,))
        if not cursor.fetchone():
            cursor.execute("INSERT INTO roles (name, description) VALUES (?, ?)", (r, d))
    
    conn.commit()

    # 2. Insert Teacher user
    cursor.execute("SELECT id FROM users WHERE email = ?", ("teacher@study.com",))
    if not cursor.fetchone():
        cursor.execute("SELECT id FROM roles WHERE name = ?", ("teacher",))
        role_id = cursor.fetchone()[0]
        
        now = datetime.now(timezone.utc).isoformat()
        cursor.execute(
            "INSERT INTO users (name, email, password_hash, created_at, is_active, role_id) VALUES (?, ?, ?, ?, ?, ?)",
            ("teacher", "teacher@study.com", generate_password_hash("pass"), now, 1, role_id)
        )
    conn.commit()
    conn.close()
    print("Database patched successfully!")

if __name__ == "__main__":
    patch()
