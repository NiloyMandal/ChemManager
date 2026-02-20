from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    logged_at = db.Column(db.DateTime)
    is_active = db.Column(db.Boolean, default=True)

    # ONE-TO-ONE role assignment (each user has ONE role)
    role_id = db.Column(db.Integer, db.ForeignKey("roles.id"), nullable=False, unique=False)
    role = db.relationship("Role", backref="users")  # many users can use the same role

    def has_role(self, role_name):
        return self.role and self.role.name == role_name


class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(64), unique=True, nullable=False)
    description = db.Column(db.String(255))