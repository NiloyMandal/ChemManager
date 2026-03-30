from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager, get_jwt_identity
from flask_migrate import Migrate
from sqlalchemy import MetaData

naming_convention = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

db = SQLAlchemy(metadata=MetaData(naming_convention=naming_convention))
jwt = JWTManager()
migrate = Migrate()


def get_user_id() -> int:
    """Return the current JWT identity as an integer.

    The JWT sub claim is stored as a string (required by PyJWT >= 2.8),
    so this helper converts it back to int for use as a DB foreign key.
    """
    return int(get_jwt_identity())
