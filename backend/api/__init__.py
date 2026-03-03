from flask_restx import Api

from .auth import auth_ns
from .attendance import attendance_ns
from .fee import fees_ns
from .experiment import simulation_ns
from .meeting import meeting_ns
from .model3d import model_ns
from .assignment import assignment_ns
from .coaching_class import coaching_ns
from .doubt import doubt_ns
from .performance import performance_ns
from .profile import profile_ns


def register_namespaces(app):
    api = Api(app, prefix="/api")

    api.add_namespace(auth_ns)
    api.add_namespace(attendance_ns)
    api.add_namespace(fees_ns)
    api.add_namespace(simulation_ns)
    api.add_namespace(meeting_ns)
    api.add_namespace(model_ns)
    api.add_namespace(assignment_ns)
    api.add_namespace(coaching_ns)
    api.add_namespace(doubt_ns)
    api.add_namespace(performance_ns)
    api.add_namespace(profile_ns)
