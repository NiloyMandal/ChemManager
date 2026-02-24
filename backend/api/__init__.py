from flask_restx import Api

from .auth import auth_ns

def register_namespaces(app):
    api = Api(app, prefix="/api")

    api.add_namespace(auth_ns)
