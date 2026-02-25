from flask import Flask
from config import Config
from extensions import db, jwt
from api import register_namespaces
import models


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)
    jwt.init_app(app)

    register_namespaces(app)

    with app.app_context():
        db.create_all()  

    return app

