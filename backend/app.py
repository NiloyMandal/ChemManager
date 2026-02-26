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

    @app.before_request
    def initialize_database():
        app.before_request_funcs[None].remove(initialize_database)
        db.create_all()  

        # Seed initial data for localized dev sqlite run
        from models.user import Role, User
        from werkzeug.security import generate_password_hash
        
        roles_to_create = [
            ("teacher", "Chemistry tutor / Owner"),
            ("student", "Student user"),
            ("parent", "Parent of student")
        ]
        for r, d in roles_to_create:
            if not Role.query.filter_by(name=r).first():
                db.session.add(Role(name=r, description=d))
        db.session.commit()

        if not User.query.filter_by(email="teacher@study.com").first():
            db.session.add(User(
                name="teacher",
                email="teacher@study.com",
                password_hash=generate_password_hash("pass"),
                role_id=Role.query.filter_by(name="teacher").first().id
            ))
            db.session.commit()

    return app

