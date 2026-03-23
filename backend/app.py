from flask import Flask
from config import Config
from extensions import db, jwt
from api import register_namespaces
import models


def create_app(config_class=None):
    app = Flask(__name__)
    app.config.from_object(config_class or Config)

    db.init_app(app)
    jwt.init_app(app)
    register_namespaces(app)

    from models.user import User, Role

    return app


