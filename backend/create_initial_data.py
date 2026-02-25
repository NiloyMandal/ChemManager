from flask import current_app as app
from werkzeug.security import generate_password_hash
from backend.models import db, User, Role, UserRoles

def create_initial_data():
    with app.app_context():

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
            teacher_user = User(
                name="teacher",
                email=teacher_email,
                password=generate_password_hash("pass"),
            )
            db.session.add(teacher_user)
            db.session.commit()

            teacher_role = Role.query.filter_by(name="teacher").first()
            db.session.add(UserRoles(user_id=teacher_user.id, role_id=teacher_role.id))


        db.session.commit()

        print("Initial data created successfully!")