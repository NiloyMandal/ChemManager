from flask_restx import Api

from .auth import auth_ns
from .attendance import attendance_ns
from .fee import fees_ns
from .experiment import simulation_ns



def register_namespaces(app):
    api = Api(app, prefix="/api")

    api.add_namespace(auth_ns)
    api.add_namespace(attendance_ns)
    api.add_namespace(fees_ns)
    api.add_namespace(simulation_ns)

