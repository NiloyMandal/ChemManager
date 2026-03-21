from flask import Flask
from config import Config
from extensions import db, jwt
from api import register_namespaces
import models
from dotenv import load_dotenv



def create_app():
    load_dotenv()
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)
    jwt.init_app(app)
    register_namespaces(app)

    from models.user import User, Role

    return app


