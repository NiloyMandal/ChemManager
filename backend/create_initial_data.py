from flask import current_app as app
from werkzeug.security import generate_password_hash
from backend.models import db, User, Role, UserRoles

def create_initial_data():
    with app.app_context():

        # Create tables
        db.create_all()

        # creating Roles 
        roles_to_create = [
            ("admin", "Administrator"),
            ("student", "Student user"),
            ("parent", "Parent of student")
        ]

        for role_name, desc in roles_to_create:
            if not Role.query.filter_by(name=role_name).first():
                db.session.add(Role(name=role_name, description=desc))

        db.session.commit()

        # creating Admin user 
        admin_email = "admin@study.com"
        admin_user = User.query.filter_by(email=admin_email).first()

        if not admin_user:
            admin_user = User(
                name="admin",
                email=admin_email,
                password=generate_password_hash("pass"),
            )
            db.session.add(admin_user)
            db.session.commit()

            # assigning admin role
            admin_role = Role.query.filter_by(name="admin").first()
            db.session.add(UserRoles(user_id=admin_user.id, role_id=admin_role.id))

        db.session.commit()

        print("Initial data created successfully!")