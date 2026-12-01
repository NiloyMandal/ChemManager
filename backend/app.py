import logging
import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from marshmallow import ValidationError
from sqlalchemy import text
from werkzeug.middleware.proxy_fix import ProxyFix

load_dotenv()

from api import register_namespaces
from config import Config
from extensions import db, jwt, migrate
import models  # noqa: F401
from utils.datetime_utils import IST, classify_timezone_warnings


def create_app(config_class=None):
    load_dotenv()
    app = Flask(__name__)
    app.config.from_object(config_class or Config)
    app.url_map.strict_slashes = False
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

    app.config["PROPAGATE_EXCEPTIONS"] = True

    logger = logging.getLogger(__name__)

    if not app.config.get("TESTING") and not app.config.get("DEBUG"):
        secret_key = app.config.get("SECRET_KEY") or ""
        jwt_secret = app.config.get("JWT_SECRET_KEY") or ""
        weak_secret = secret_key in ("", "dev-secret-key") or len(secret_key) < 32
        weak_jwt = jwt_secret in ("", "jwt-dev-secret") or len(jwt_secret) < 32
        if weak_secret or weak_jwt:
            if app.config.get("IS_PRODUCTION"):
                raise RuntimeError(
                    "Production deployment requires strong SECRET_KEY and JWT_SECRET_KEY "
                    "(>= 32 chars, non-default)."
                )
            logger.warning(
                "Weak or default SECRET_KEY/JWT_SECRET_KEY detected; configure >= 32-char secrets before production."
            )

    db.init_app(app)
    jwt.init_app(app)
    migrate.init_app(app, db, render_as_batch=True)

    raw_origins = app.config.get("CORS_ORIGINS", "http://localhost:3000")
    cors_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    CORS(app, origins=cors_origins, supports_credentials=True)

    from celery_app import init_celery
    init_celery(app)

    register_namespaces(app)

    from flask_jwt_extended.exceptions import (
        InvalidHeaderError,
        NoAuthorizationError,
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

    if not app.config.get("TESTING"):
        @app.errorhandler(ValidationError)
        def handle_validation_error(e):
            return jsonify({"message": "Validation error", "errors": e.messages}), 400

    @app.route("/health")
    def health_check():
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"status": "ok"}), 200
        except Exception as exc:
            logger.error("Health check failed: %s", exc)
            return jsonify({"status": "unhealthy"}), 503

    # =====================================================
    # Startup: Log timezone configuration
    # =====================================================
    with app.app_context():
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
