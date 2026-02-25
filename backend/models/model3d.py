from backend.extensions import db 
from datetime import datetime, timezone

# -------------------- 3D MODELS --------------------

class Model3D(db.Model):
    __tablename__ = "models"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120))
    type = db.Column(db.String(50))
    file_url = db.Column(db.String(255))
    description = db.Column(db.Text)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    uploader = db.relationship("User", backref="models")