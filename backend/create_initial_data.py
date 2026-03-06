from werkzeug.security import generate_password_hash
from app import create_app
from extensions import db
from models.user import User, Role

def create_initial_data():
    app = create_app()
    with app.test_request_context():
        # Create tables
        db.create_all()

        # creating Roles 
        roles_to_create = [
            ("teacher", "Chemistry tutor / Owner"),
            ("student", "Student user"),
            ("parent", "Parent of student")
        ]

        for role_name, desc in roles_to_create:
            if not Role.query.filter_by(name=role_name).first():
                db.session.add(Role(name=role_name, description=desc))

        db.session.commit()

        # creating Admin user 
        teacher_email = "teacher@study.com"
        teacher_user = User.query.filter_by(email=teacher_email).first()

        if not teacher_user:
            teacher_role = Role.query.filter_by(name="teacher").first()
            teacher_user = User(
                name="teacher",
                email=teacher_email,
                password_hash=generate_password_hash("TeacherPassword"),
                role_id=teacher_role.id
            )
            db.session.add(teacher_user)
            db.session.commit()

        db.session.commit()

        print("Initial data created successfully!")

if __name__ == "__main__":
    create_initial_data()