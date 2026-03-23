from flask import Flask, jsonify
from config import Config
from extensions import db, jwt
from flask_migrate import Migrate
from api import register_namespaces
import models
from dotenv import load_dotenv

migrate = Migrate()


def create_app(config_class=None):
    load_dotenv()
    app = Flask(__name__)
    app.config.from_object(config_class or Config)

    if app.config.get("DEBUG") or app.config.get("TESTING"):
        app.config["PROPAGATE_EXCEPTIONS"] = True

    db.init_app(app)
    jwt.init_app(app)
    migrate.init_app(app, db)
    register_namespaces(app)

    from models.user import User, Role
    from flask_jwt_extended.exceptions import NoAuthorizationError, InvalidHeaderError

    @app.errorhandler(NoAuthorizationError)
    def handle_no_auth(e):
        return jsonify({"message": str(e)}), 401

    @app.errorhandler(InvalidHeaderError)
    def handle_invalid_header(e):
        return jsonify({"message": str(e)}), 422

    return app



