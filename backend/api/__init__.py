from flask_restx import Api

from .assignment import assignment_ns
from .attendance import attendance_ns
from .auth import auth_ns
from .coaching_class import coaching_ns
from .debug import debug_ns
from .doubt import doubt_ns
from .experiment import simulation_ns
from .fee import fees_ns
from .meeting import meeting_ns
from .model3d import model_ns
from .performance import performance_ns
from .profile import profile_ns
from .student_mgmt import student_mgmt_ns
from .announcement import announcement_ns
from .schedule import schedule_ns
from .task import task_ns
from .ai_assistant import ai_ns


def register_namespaces(app):

    authorizations = {
        "BearerAuth": {
            "type": "apiKey",
            "in": "header",
            "name": "Authorization",
            "description": "Enter: Bearer <your JWT token>"
        }
    }

    enable_docs = bool(
        app.config.get("ENABLE_SWAGGER_DOCS")
        or app.config.get("DEBUG")
        or app.config.get("TESTING")
    )
    enable_debug = bool(
        app.config.get("ENABLE_DEBUG_ENDPOINTS")
        or app.config.get("DEBUG")
        or app.config.get("TESTING")
    )

    api = Api(
        app,
        prefix="/api",
        doc="/api/docs" if enable_docs else False,
        title="ChemManager API",
        version="1.0",
        description="Backend APIs for SE Project",
        authorizations=authorizations,
        security="BearerAuth",
    )

    # Register all namespaces
    api.add_namespace(assignment_ns)
    api.add_namespace(attendance_ns)
    api.add_namespace(auth_ns)
    api.add_namespace(coaching_ns)
    if enable_debug:
        api.add_namespace(debug_ns)
    api.add_namespace(doubt_ns)
    api.add_namespace(simulation_ns)
    api.add_namespace(fees_ns)
    api.add_namespace(meeting_ns)
    api.add_namespace(model_ns)
    api.add_namespace(performance_ns)
    api.add_namespace(profile_ns)
    api.add_namespace(student_mgmt_ns)
    api.add_namespace(announcement_ns)
    api.add_namespace(schedule_ns)
    api.add_namespace(task_ns)
    api.add_namespace(ai_ns)
