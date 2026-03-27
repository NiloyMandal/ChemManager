from extensions import db
from datetime import datetime, timezone

# -------------------- ROLE --------------------

class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(64), unique=True, nullable=False)
    description = db.Column(db.String(255))


# -------------------- USER --------------------

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    logged_at = db.Column(db.DateTime)
    is_active = db.Column(db.Boolean, default=True)
    bio = db.Column(db.Text)
    profile_picture_url = db.Column(db.Text)
    phone = db.Column(db.String(20))
    roll_number = db.Column(db.String(50))

    role_id = db.Column(db.Integer, db.ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False)
    role = db.relationship("Role", backref="users")

    # Parent → Student
    parent_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), index=True)
    parent = db.relationship("User", remote_side=[id], backref="children")

    # Student belongs to ONE class (simplified structure)
    class_id = db.Column(db.Integer, db.ForeignKey("coaching_classes.id", ondelete="SET NULL"), index=True)
    coaching_class = db.relationship("CoachingClass", back_populates="students")

    def has_role(self, role_name):
        return self.role and self.role.name == role_name

    @property
    def class_name(self):
        return self.coaching_class.class_name if self.coaching_class else None
