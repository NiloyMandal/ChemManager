from flask import request, jsonify, current_app as app
from werkzeug.security import generate_password_hash, check_password_hash
from backend.models import db, User, Role, UserRoles
from flask_jwt_extended import create_access_token
from datetime import datetime, timedelta, timezone


IST = timezone(timedelta(hours=5, minutes=30))


@app.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({"message": "Invalid inputs"}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"message": "User not found"}), 404

    if not check_password_hash(user.password, password):
        return jsonify({"message": "Wrong password"}), 400

    # Update login timestamp
    user.logged_at = datetime.utcnow()
    db.session.commit()

    # Get user roles
    roles = [role.name for role in user.roles]

    # Generate JWT
    token = create_access_token(
        identity=user.id,
        additional_claims={"roles": roles}
    )

    return jsonify({
        "token": token,
        "email": user.email,
        "roles": roles,
        "id": user.id,
        "name": user.name
    }), 200


@app.route('/register', methods=['POST'])
def register():
    data = request.get_json()

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    role_name = data.get("role")   # student/teacher/parent

    if not email or not password or not role_name:
        return jsonify({"message": "Invalid inputs"}), 400

    # Prevent someone from registering as admin
    if role_name.lower() == "admin":
        return jsonify({"message": "You cannot register as Admin"}), 403

    if User.query.filter_by(email=email).first():
        return jsonify({"message": "User already exists"}), 409

    # Create user
    new_user = User(
        name=name,
        email=email,
        password=generate_password_hash(password)
    )
    db.session.add(new_user)
    db.session.commit()

    # Assign role
    role = Role.query.filter_by(name=role_name.lower()).first()
    if not role:
        return jsonify({"message": "Invalid role"}), 400

    db.session.add(UserRoles(user_id=new_user.id, role_id=role.id))
    db.session.commit()

    return jsonify({"message": "Registered Successfully"}), 201