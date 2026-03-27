from extensions import db 
from datetime import datetime, timezone

# -------------------- 3D MODELS --------------------

class Model3D(db.Model):
    __tablename__ = "models3d"

    id = db.Column(db.Integer, primary_key=True)

    name = db.Column(db.String(120), nullable=False)
    molecule_name = db.Column(db.String(120))  
    model_type = db.Column(db.String(50))  # ball-stick, space-filling, etc.

    file_url = db.Column(db.String(255), nullable=True)
    description = db.Column(db.Text)

    # Molecular geometry data (JSON)
    formula = db.Column(db.String(120))
    atoms_data = db.Column(db.JSON)   # [{"elem": "C", "pos": [0, 0, 0]}, ...]
    bonds_data = db.Column(db.JSON)   # [[0, 1], [1, 2], ...]

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"))
    uploader = db.relationship("User", backref="models3d")