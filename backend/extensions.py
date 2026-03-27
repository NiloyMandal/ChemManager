from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager, get_jwt_identity
from flask_migrate import Migrate

db = SQLAlchemy()
jwt = JWTManager()
migrate = Migrate()


def get_user_id() -> int:
    """Return the current JWT identity as an integer.

    The JWT sub claim is stored as a string (required by PyJWT >= 2.8),
    so this helper converts it back to int for use as a DB foreign key.
    """
    return int(get_jwt_identity())
