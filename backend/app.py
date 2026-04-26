from flask import Flask, jsonify
from config import Config
from extensions import db, jwt, migrate
from flask_cors import CORS
from api import register_namespaces
import models
from dotenv import load_dotenv
from utils.datetime_utils import IST, classify_timezone_warnings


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
    
    from celery_app import init_celery
    init_celery(app)
    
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

    # =====================================================
    # Startup: Log timezone configuration
    # =====================================================
    with app.app_context():
        import os
        import logging
        from datetime import datetime, timezone
        
        logger = logging.getLogger(__name__)
        
        system_tz = os.environ.get("TZ", "Not set")
        app_tz = app.config.get("TIMEZONE", "Not configured")
        
        # Log timezone info
        utc_now = datetime.now(timezone.utc)
        ist_now = utc_now.astimezone(IST)
        warnings = classify_timezone_warnings(system_tz=system_tz, app_tz=app_tz)
        
        logger.info("=" * 70)
        logger.info("TIMEZONE CONFIGURATION AT STARTUP")
        logger.info("=" * 70)
        logger.info(f"System TZ: {system_tz}")
        logger.info(f"App TIMEZONE config: {app_tz}")
        logger.info(f"Current UTC time: {utc_now.strftime('%Y-%m-%d %H:%M:%S UTC')}")
        logger.info(f"Current IST time: {ist_now.strftime('%Y-%m-%d %H:%M:%S IST')}")
        
        for warning in warnings:
            logger.warning(warning)
        
        logger.info("=" * 70)

    return app



