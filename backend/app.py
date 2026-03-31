from flask import Flask, jsonify
from config import Config
from extensions import db, jwt, migrate
from flask_cors import CORS
from api import register_namespaces
import models
from dotenv import load_dotenv


def create_app(config_class=None):
    load_dotenv()
    app = Flask(__name__)
    app.config.from_object(config_class or Config)
    app.url_map.strict_slashes = False

    app.config["PROPAGATE_EXCEPTIONS"] = True

    db.init_app(app)
    jwt.init_app(app)
    migrate.init_app(app, db, render_as_batch=True)
    CORS(app, origins=app.config.get("CORS_ORIGINS", "http://localhost:3000").split(","), supports_credentials=True)
    
    from celery_app.celery_factory import celery_init_app
    celery_init_app(app)
    
    register_namespaces(app)

    from flask_jwt_extended.exceptions import (
        NoAuthorizationError,
        InvalidHeaderError,
        RevokedTokenError,
    )
    from jwt.exceptions import ExpiredSignatureError

    @app.errorhandler(NoAuthorizationError)
    def handle_no_auth(e):
        return jsonify({"message": "Authorization required"}), 401

    @app.errorhandler(InvalidHeaderError)
    def handle_invalid_header(e):
        return jsonify({"message": "Invalid authorization header"}), 422

    @app.errorhandler(ExpiredSignatureError)
    def handle_expired_token(e):
        return jsonify({"message": "Token has expired"}), 401

    @app.errorhandler(RevokedTokenError)
    def handle_revoked_token(e):
        return jsonify({"message": "Token has been revoked"}), 401

    return app



