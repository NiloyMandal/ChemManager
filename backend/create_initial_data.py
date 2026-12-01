import os

from werkzeug.security import generate_password_hash
from app import create_app
from extensions import db
from models.user import User, Role
from models.model3d import Model3D
from models.experiment import Chemical, Reaction


def create_initial_data():
    app = create_app()
    with app.app_context():
        # Create tables if running outside migrations
        db.create_all()

        # Creating roles
        roles_to_create = [
            ("teacher", "Chemistry tutor / Owner"),
            ("student", "Student user"),
            ("parent", "Parent of student"),
        ]

        for role_name, desc in roles_to_create:
            if not Role.query.filter_by(name=role_name).first():
                db.session.add(Role(name=role_name, description=desc))

        db.session.commit()

        is_prod = bool(app.config.get("IS_PRODUCTION"))

        # Creating Admin / Teacher user
        teacher_role = Role.query.filter_by(name="teacher").first()
        admin_email = os.getenv("ADMIN_EMAIL", "").strip()
        admin_password = os.getenv("ADMIN_PASSWORD", "")
        admin_name = os.getenv("ADMIN_NAME", "Admin").strip() or "Admin"

        teacher_user = None
        if is_prod:
            if admin_email and admin_password:
                teacher_user = User.query.filter_by(email=admin_email).first()
                if not teacher_user and teacher_role:
                    teacher_user = User(
                        name=admin_name,
                        email=admin_email,
                        password_hash=generate_password_hash(admin_password),
                        role_id=teacher_role.id,
                    )
                    db.session.add(teacher_user)
                    db.session.commit()
            else:
                print(
                    "Skipping default teacher creation in production; "
                    "set ADMIN_EMAIL and ADMIN_PASSWORD to seed an admin account."
                )
        else:
            teacher_email = admin_email or "syphonop@gmail.com"
            teacher_password = admin_password or "TeacherPassword"
            teacher_name = admin_name if admin_email else "teacher"
            teacher_user = User.query.filter_by(email=teacher_email).first()
            if not teacher_user and teacher_role:
                teacher_user = User(
                    name=teacher_name,
                    email=teacher_email,
                    password_hash=generate_password_hash(teacher_password),
                    role_id=teacher_role.id,
                )
                db.session.add(teacher_user)
                db.session.commit()

        # Seed demo student and parent only in non-production (or when explicitly enabled)
        seed_demo_env = os.getenv("SEED_DEMO_USERS", "").strip().lower()
        seed_demo = seed_demo_env in ("1", "true", "yes") or (
            not is_prod and seed_demo_env != "false"
        )

        if seed_demo:
            student_role = Role.query.filter_by(name="student").first()
            old_student_email = "sonu@study.com"
            new_student_email = "niloymandal0@gmail.com"
            student_password = "11032003"
            student_user = User.query.filter_by(email=new_student_email).first()
            old_student_user = User.query.filter_by(email=old_student_email).first()
            if student_role:
                if student_user:
                    student_user.name = "Sonu"
                    student_user.role_id = student_role.id
                    student_user.password_hash = generate_password_hash(student_password)
                    db.session.commit()
                elif old_student_user:
                    old_student_user.email = new_student_email
                    old_student_user.name = "Sonu"
                    old_student_user.role_id = student_role.id
                    old_student_user.password_hash = generate_password_hash(student_password)
                    student_user = old_student_user
                    db.session.commit()
                else:
                    student_user = User(
                        name="Sonu",
                        email=new_student_email,
                        password_hash=generate_password_hash(student_password),
                        role_id=student_role.id,
                    )
                    db.session.add(student_user)
                    db.session.commit()

            parent_role = Role.query.filter_by(name="parent").first()
            parent_user = User.query.filter_by(email="parent@study.com").first()
            if parent_role and not parent_user:
                parent_user = User(
                    name="Parent",
                    email="parent@study.com",
                    password_hash=generate_password_hash("password"),
                    role_id=parent_role.id,
                )
                db.session.add(parent_user)
                db.session.commit()

            if student_user and parent_user and not student_user.parent_id:
                student_user.parent_id = parent_user.id
                db.session.commit()

        # Seed default 3D molecules
        _seed_default_molecules(teacher_user)

        # Seed chemicals and reactions for virtual lab
        _seed_chemicals()
        _seed_reactions()

        print("Initial data created successfully!")

def _seed_default_molecules(teacher_user):
    """Seed default molecule geometry data into Model3D table."""
    expected_count = 7
    if Model3D.query.count() >= expected_count:
        return  # Already seeded

    molecules = [
        {
            "name": "Methane",
            "molecule_name": "Methane",
            "formula": "CH₄",
            "model_type": "ball-stick",
            "atoms_data": [
                {"elem": "C", "pos": [0, 0, 0]},
                {"elem": "H", "pos": [0.63, 0.63, 0.63]},
                {"elem": "H", "pos": [0.63, -0.63, -0.63]},
                {"elem": "H", "pos": [-0.63, 0.63, -0.63]},
                {"elem": "H", "pos": [-0.63, -0.63, 0.63]},
            ],
            "bonds_data": [[0, 1], [0, 2], [0, 3], [0, 4]],
        },
        {
            "name": "Water",
            "molecule_name": "Water",
            "formula": "H₂O",
            "model_type": "ball-stick",
            "atoms_data": [
                {"elem": "O", "pos": [0, 0, 0]},
                {"elem": "H", "pos": [0.75, -0.47, 0]},
                {"elem": "H", "pos": [-0.75, -0.47, 0]},
            ],
            "bonds_data": [[0, 1], [0, 2]],
        },
        {
            "name": "Benzene",
            "molecule_name": "Benzene",
            "formula": "C₆H₆",
            "model_type": "ball-stick",
            "atoms_data": [
                {"elem": "C", "pos": [1.4, 0, 0]},
                {"elem": "C", "pos": [0.7, 1.21, 0]},
                {"elem": "C", "pos": [-0.7, 1.21, 0]},
                {"elem": "C", "pos": [-1.4, 0, 0]},
                {"elem": "C", "pos": [-0.7, -1.21, 0]},
                {"elem": "C", "pos": [0.7, -1.21, 0]},
                {"elem": "H", "pos": [2.4, 0, 0]},
                {"elem": "H", "pos": [1.2, 2.1, 0]},
                {"elem": "H", "pos": [-1.2, 2.1, 0]},
                {"elem": "H", "pos": [-2.4, 0, 0]},
                {"elem": "H", "pos": [-1.2, -2.1, 0]},
                {"elem": "H", "pos": [1.2, -2.1, 0]},
            ],
            "bonds_data": [
                [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
                [0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11],
            ],
        },
        {
            "name": "Ammonia",
            "molecule_name": "Ammonia",
            "formula": "NH₃",
            "model_type": "ball-stick",
            "atoms_data": [
                {"elem": "N", "pos": [0, 0.2, 0]},
                {"elem": "H", "pos": [0.94, -0.4, 0]},
                {"elem": "H", "pos": [-0.47, -0.4, 0.81]},
                {"elem": "H", "pos": [-0.47, -0.4, -0.81]},
            ],
            "bonds_data": [[0, 1], [0, 2], [0, 3]],
        },
        {
            "name": "Ethanol",
            "molecule_name": "Ethanol",
            "formula": "C₂H₅OH",
            "model_type": "ball-stick",
            "atoms_data": [
                {"elem": "C", "pos": [-1.2, 0, 0]},
                {"elem": "H", "pos": [-1.2, 0.9, 0]},
                {"elem": "H", "pos": [-1.7, -0.4, 0.8]},
                {"elem": "H", "pos": [-1.7, -0.4, -0.8]},
                {"elem": "C", "pos": [0.2, 0, 0]},
                {"elem": "H", "pos": [0.2, -0.9, 0]},
                {"elem": "H", "pos": [0.2, 0.5, 0.9]},
                {"elem": "O", "pos": [1.0, 0.5, -0.5]},
                {"elem": "H", "pos": [1.8, 0.2, -0.2]},
            ],
            "bonds_data": [[0, 4], [4, 7], [7, 8], [0, 1], [0, 2], [0, 3], [4, 5], [4, 6]],
        },
        {
            "name": "Carbon Dioxide",
            "molecule_name": "Carbon Dioxide",
            "formula": "CO₂",
            "model_type": "ball-stick",
            "atoms_data": [
                {"elem": "C", "pos": [0, 0, 0]},
                {"elem": "O", "pos": [-1.16, 0, 0]},
                {"elem": "O", "pos": [1.16, 0, 0]},
            ],
            "bonds_data": [[0, 1], [0, 2]],
        },
        {
            "name": "Hydrogen Peroxide",
            "molecule_name": "Hydrogen Peroxide",
            "formula": "H₂O₂",
            "model_type": "ball-stick",
            "atoms_data": [
                {"elem": "O", "pos": [-0.7, 0, 0]},
                {"elem": "O", "pos": [0.7, 0, 0]},
                {"elem": "H", "pos": [-1.1, 0.5, 0.5]},
                {"elem": "H", "pos": [1.1, -0.5, -0.5]},
            ],
            "bonds_data": [[0, 1], [0, 2], [1, 3]],
        },
    ]

    for mol in molecules:
        db.session.add(Model3D(**mol, uploaded_by=teacher_user.id if teacher_user else None))
    db.session.commit()


def _seed_chemicals():
    """Seed the 24 default chemicals for the virtual lab."""
    expected_count = 24
    if Chemical.query.count() >= expected_count:
        return  # Already seeded

    chemicals = [
        # Acids
        {"slug": "hcl", "name": "Hydrochloric Acid", "chemical_type": "acid", "color": "bg-red-500", "hex_color": "#ef4444", "formula": "HCl", "state": "liquid", "ph_value": 1},
        {"slug": "h2so4", "name": "Sulfuric Acid", "chemical_type": "acid", "color": "bg-orange-500", "hex_color": "#f97316", "formula": "H₂SO₄", "state": "liquid", "ph_value": 0.5},
        {"slug": "ch3cooh", "name": "Acetic Acid", "chemical_type": "acid", "color": "bg-yellow-400", "hex_color": "#facc15", "formula": "CH₃COOH", "state": "liquid", "ph_value": 4},
        {"slug": "hno3", "name": "Nitric Acid", "chemical_type": "acid", "color": "bg-amber-500", "hex_color": "#f59e0b", "formula": "HNO₃", "state": "liquid", "ph_value": 1},
        # Bases
        {"slug": "naoh", "name": "Sodium Hydroxide", "chemical_type": "base", "color": "bg-blue-600", "hex_color": "#2563eb", "formula": "NaOH", "state": "liquid", "ph_value": 14},
        {"slug": "koh", "name": "Potassium Hydroxide", "chemical_type": "base", "color": "bg-indigo-600", "hex_color": "#4f46e5", "formula": "KOH", "state": "liquid", "ph_value": 14},
        {"slug": "nh3", "name": "Ammonia", "chemical_type": "base", "color": "bg-blue-400", "hex_color": "#60a5fa", "formula": "NH₃", "state": "liquid", "ph_value": 11},
        {"slug": "caoh2", "name": "Calcium Hydroxide", "chemical_type": "base", "color": "bg-slate-300", "hex_color": "#cbd5e1", "formula": "Ca(OH)₂", "state": "liquid", "ph_value": 12},
        # Indicators
        {"slug": "phenolphthalein", "name": "Phenolphthalein", "chemical_type": "indicator", "color": "bg-pink-200", "hex_color": "#fbcfe8", "formula": "C₂₀H₁₄O₄", "state": "liquid", "ph_value": 7},
        {"slug": "universal", "name": "Universal Indicator", "chemical_type": "indicator", "color": "bg-green-500", "hex_color": "#22c55e", "formula": "Mix", "state": "liquid", "ph_value": 7},
        {"slug": "litmus", "name": "Litmus Solution", "chemical_type": "indicator", "color": "bg-purple-400", "hex_color": "#a855f7", "formula": "Litmus", "state": "liquid", "ph_value": 7},
        # Salts
        {"slug": "agno3", "name": "Silver Nitrate", "chemical_type": "salt", "color": "bg-slate-200", "hex_color": "#e2e8f0", "formula": "AgNO₃", "state": "liquid", "ph_value": 7},
        {"slug": "nacl", "name": "Sodium Chloride", "chemical_type": "salt", "color": "bg-white", "hex_color": "#ffffff", "formula": "NaCl", "state": "liquid", "ph_value": 7},
        {"slug": "cuso4", "name": "Copper Sulfate", "chemical_type": "salt", "color": "bg-blue-500", "hex_color": "#3b82f6", "formula": "CuSO₄", "state": "liquid", "ph_value": 4},
        # Neutrals
        {"slug": "water", "name": "Distilled Water", "chemical_type": "neutral", "color": "bg-blue-100", "hex_color": "#dbeafe", "formula": "H₂O", "state": "liquid", "ph_value": 7},
        # Metals
        {"slug": "zn", "name": "Zinc Granules", "chemical_type": "metal", "color": "bg-slate-400", "hex_color": "#94a3b8", "formula": "Zn", "state": "solid", "ph_value": 7},
        {"slug": "cu", "name": "Copper Turnings", "chemical_type": "metal", "color": "bg-orange-700", "hex_color": "#c2410c", "formula": "Cu", "state": "solid", "ph_value": 7},
        {"slug": "fe", "name": "Iron Filings", "chemical_type": "metal", "color": "bg-slate-600", "hex_color": "#475569", "formula": "Fe", "state": "solid", "ph_value": 7},
        {"slug": "mg", "name": "Magnesium Ribbon", "chemical_type": "metal", "color": "bg-slate-300", "hex_color": "#cbd5e1", "formula": "Mg", "state": "solid", "ph_value": 7},
        {"slug": "k", "name": "Potassium (Danger!)", "chemical_type": "metal", "color": "bg-violet-400", "hex_color": "#a78bfa", "formula": "K", "state": "solid", "ph_value": 7},
        {"slug": "al", "name": "Aluminum Foil", "chemical_type": "metal", "color": "bg-slate-300", "hex_color": "#cbd5e1", "formula": "Al", "state": "solid", "ph_value": 7},
        # More salts
        {"slug": "pbno32", "name": "Lead Nitrate", "chemical_type": "salt", "color": "bg-white", "hex_color": "#ffffff", "formula": "Pb(NO₃)₂", "state": "solid", "ph_value": 5},
        {"slug": "ki", "name": "Potassium Iodide", "chemical_type": "salt", "color": "bg-white", "hex_color": "#ffffff", "formula": "KI", "state": "solid", "ph_value": 7},
        {"slug": "nahco3", "name": "Baking Soda", "chemical_type": "base", "color": "bg-white", "hex_color": "#ffffff", "formula": "NaHCO₃", "state": "solid", "ph_value": 8.5},
    ]

    for chem in chemicals:
        db.session.add(Chemical(**chem))
    db.session.commit()


def _seed_reactions():
    """Seed the default reactions for the virtual lab."""
    expected_count = 30
    if Reaction.query.count() >= expected_count:
        return  # Already seeded

    reactions = [
        # Precipitation
        {"reactant_slugs": "agno3+nacl", "equation": "AgNO₃ + NaCl → AgCl↓ + NaNO₃", "description": "Precipitation Reaction: White precipitate of Silver Chloride forms instantly.", "result_color": "bg-white", "result_hex": "#ffffff", "precipitate": "white", "ph_change": 7},
        # Metal Displacement - Zinc
        {"reactant_slugs": "hcl+zn", "equation": "Zn + 2HCl → ZnCl₂ + H₂↑", "description": "Displacement Reaction: Zinc displaces Hydrogen. Vigorous bubbling as H₂ gas is released.", "result_color": "bg-slate-200", "result_hex": "#e2e8f0", "bubbles": True, "heat": 40, "consumes_solids": True, "ph_change": 5},
        {"reactant_slugs": "h2so4+zn", "equation": "Zn + H₂SO₄ → ZnSO₄ + H₂↑", "description": "Displacement Reaction: Zinc reacts with sulfuric acid. Hydrogen gas bubbles released.", "result_color": "bg-slate-200", "result_hex": "#e2e8f0", "bubbles": True, "heat": 45, "consumes_solids": True, "ph_change": 4},
        # Metal Displacement - Magnesium
        {"reactant_slugs": "hcl+mg", "equation": "Mg + 2HCl → MgCl₂ + H₂↑", "description": "Vigorous Reaction! Magnesium reacts rapidly with acid. Intense bubbling and heat.", "result_color": "bg-slate-100", "result_hex": "#f1f5f9", "bubbles": True, "heat": 60, "consumes_solids": True, "ph_change": 6},
        {"reactant_slugs": "h2so4+mg", "equation": "Mg + H₂SO₄ → MgSO₄ + H₂↑", "description": "Vigorous Reaction! Magnesium burns with sulfuric acid. Very hot!", "result_color": "bg-slate-100", "result_hex": "#f1f5f9", "bubbles": True, "heat": 65, "consumes_solids": True, "ph_change": 5},
        # Iron Reactions
        {"reactant_slugs": "cuso4+fe", "equation": "Fe + CuSO₄ → FeSO₄ + Cu↓", "description": "Single Displacement: Iron displaces Copper. Brown copper metal deposits on iron surface.", "result_color": "bg-green-200", "result_hex": "#bbf7d0", "precipitate": "brown", "ph_change": 4},
        # Copper - No reaction
        {"reactant_slugs": "cu+hcl", "equation": "Cu + HCl → No Reaction", "description": "No Reaction: Copper is below Hydrogen in the reactivity series.", "result_color": "bg-red-200", "result_hex": "#fecaca", "ph_change": 1},
        # Neutralization
        {"reactant_slugs": "hcl+naoh", "equation": "HCl + NaOH → NaCl + H₂O", "description": "Neutralization: Forming common salt (NaCl) and water. Heat is released.", "result_color": "bg-green-100", "result_hex": "#dcfce7", "heat": 25, "ph_change": 7},
        {"reactant_slugs": "h2so4+naoh", "equation": "H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O", "description": "Neutralization: Sodium sulfate and water formed. Exothermic reaction.", "result_color": "bg-green-100", "result_hex": "#dcfce7", "heat": 30, "ph_change": 7},
        {"reactant_slugs": "ch3cooh+naoh", "equation": "CH₃COOH + NaOH → CH₃COONa + H₂O", "description": "Neutralization: Forming sodium acetate (soap!) and water.", "result_color": "bg-lime-100", "result_hex": "#ecfccb", "heat": 15, "ph_change": 7},
        {"reactant_slugs": "hcl+koh", "equation": "HCl + KOH → KCl + H₂O", "description": "Neutralization: Forming potassium chloride and water.", "result_color": "bg-green-100", "result_hex": "#dcfce7", "heat": 20, "ph_change": 7},
        {"reactant_slugs": "hcl+nh3", "equation": "HCl + NH₃ → NH₄Cl", "description": "Salt Formation: White fumes of ammonium chloride formed!", "result_color": "bg-white", "result_hex": "#ffffff", "heat": 10, "ph_change": 5},
        # Dangerous - Potassium
        {"reactant_slugs": "k+water", "equation": "K + H₂O → KOH + H₂↑ + 💥", "description": "🔥 DANGER! Potassium reacts violently with water! Explosion and fire!", "result_color": "bg-red-500", "result_hex": "#ef4444", "bubbles": True, "heat": 90, "safety_warning": "EXPLOSION! Never add alkali metals directly to water!", "consumes_solids": True, "ph_change": 14},
        # CuSO4 + NaOH
        {"reactant_slugs": "cuso4+naoh", "equation": "CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄", "description": "Precipitation: Light blue gelatinous precipitate of Copper Hydroxide forms.", "result_color": "bg-cyan-300", "result_hex": "#67e8f9", "precipitate": "blue", "ph_change": 9},
        # Indicator + Acid/Base
        {"reactant_slugs": "hcl+universal", "equation": "pH Test", "description": "Universal Indicator turns RED in strong acid (pH ~1).", "result_color": "bg-red-600", "result_hex": "#dc2626", "ph_change": 1},
        {"reactant_slugs": "ch3cooh+universal", "equation": "pH Test", "description": "Universal Indicator turns ORANGE in weak acid (pH ~4).", "result_color": "bg-orange-500", "result_hex": "#f97316", "ph_change": 4},
        {"reactant_slugs": "naoh+universal", "equation": "pH Test", "description": "Universal Indicator turns PURPLE in strong base (pH ~14).", "result_color": "bg-purple-700", "result_hex": "#7c3aed", "ph_change": 14},
        {"reactant_slugs": "nh3+universal", "equation": "pH Test", "description": "Universal Indicator turns BLUE in weak base (pH ~11).", "result_color": "bg-blue-600", "result_hex": "#2563eb", "ph_change": 11},
        {"reactant_slugs": "naoh+phenolphthalein", "equation": "pH Indicator Test", "description": "Phenolphthalein turns PINK in basic solution!", "result_color": "bg-pink-500", "result_hex": "#ec4899", "ph_change": 14},
        {"reactant_slugs": "hcl+phenolphthalein", "equation": "pH Indicator Test", "description": "Phenolphthalein remains COLORLESS in acidic solution.", "result_color": "bg-white/50", "result_hex": "#f8fafc", "ph_change": 1},
        # Golden Rain
        {"reactant_slugs": "ki+pbno32", "equation": "Pb(NO₃)₂ + 2KI → PbI₂↓ + 2KNO₃", "description": "Golden Rain! Yellow precipitate of Lead Iodide forms.", "result_color": "bg-yellow-400", "result_hex": "#facc15", "precipitate": "yellow", "safety_warning": "Lead compounds are toxic! Wash hands."},
        # Baking Soda
        {"reactant_slugs": "ch3cooh+nahco3", "equation": "NaHCO₃ + CH₃COOH → CH₃COONa + H₂O + CO₂↑", "description": "Volcano Effect! Baking soda reacts with vinegar to release CO₂ gas.", "result_color": "bg-white", "result_hex": "#ffffff", "bubbles": True, "consumes_solids": True, "heat": 15, "ph_change": 7},
        {"reactant_slugs": "hcl+nahco3", "equation": "NaHCO₃ + HCl → NaCl + H₂O + CO₂↑", "description": "Fizz! Sodium bicarbonate reacts with acid.", "result_color": "bg-slate-50", "result_hex": "#f8fafc", "bubbles": True, "consumes_solids": True, "ph_change": 7},
        # Aluminum
        {"reactant_slugs": "al+hcl", "equation": "2Al + 6HCl → 2AlCl₃ + 3H₂↑", "description": "Aluminum dissolves in acid releasing Hydrogen gas. Exothermic!", "result_color": "bg-slate-200", "result_hex": "#e2e8f0", "bubbles": True, "heat": 50, "consumes_solids": True, "ph_change": 3},
        {"reactant_slugs": "al+naoh", "equation": "2Al + 2NaOH + 6H₂O → 2NaAl(OH)₄ + 3H₂↑", "description": "Aluminum reacts with strong base (Amphoteric nature)!", "result_color": "bg-slate-200", "result_hex": "#e2e8f0", "bubbles": True, "heat": 55, "consumes_solids": True, "ph_change": 12},
        {"reactant_slugs": "al+cu", "equation": "No Reaction (Solids)", "description": "Solids do not react without heat."},
        {"reactant_slugs": "al+cuso4", "equation": "2Al + 3CuSO₄ → Al₂(SO₄)₃ + 3Cu↓", "description": "Displacement: Aluminum displaces Copper from solution.", "result_color": "bg-blue-100", "result_hex": "#dbeafe", "precipitate": "brown", "consumes_solids": True, "heat": 40},
        # Nitric Acid
        {"reactant_slugs": "hno3+naoh", "equation": "HNO₃ + NaOH → NaNO₃ + H₂O", "description": "Neutralization: Forming sodium nitrate and water.", "result_color": "bg-green-100", "result_hex": "#dcfce7", "heat": 25, "ph_change": 7},
        {"reactant_slugs": "hno3+koh", "equation": "HNO₃ + KOH → KNO₃ + H₂O", "description": "Neutralization: Forming potassium nitrate and water.", "result_color": "bg-green-100", "result_hex": "#dcfce7", "heat": 20, "ph_change": 7},
        {"reactant_slugs": "hno3+zn", "equation": "Zn + 2HNO₃(dilute) → Zn(NO₃)₂ + H₂↑", "description": "Displacement: Zinc reacts with dilute nitric acid. Hydrogen gas released.", "result_color": "bg-slate-200", "result_hex": "#e2e8f0", "bubbles": True, "heat": 35, "consumes_solids": True, "ph_change": 5},
        # Calcium Hydroxide
        {"reactant_slugs": "caoh2+hcl", "equation": "Ca(OH)₂ + 2HCl → CaCl₂ + 2H₂O", "description": "Neutralization: Limewater reacts with hydrochloric acid.", "result_color": "bg-green-100", "result_hex": "#dcfce7", "heat": 20, "ph_change": 7},
        {"reactant_slugs": "caoh2+h2so4", "equation": "Ca(OH)₂ + H₂SO₄ → CaSO₄↓ + 2H₂O", "description": "Neutralization: Calcium sulfate (gypsum) precipitate forms.", "result_color": "bg-white", "result_hex": "#ffffff", "precipitate": "white", "heat": 20, "ph_change": 7},
    ]

    for rxn in reactions:
        # Normalize reactant_slugs by sorting parts (matches API create behavior)
        parts = rxn["reactant_slugs"].split("+")
        rxn["reactant_slugs"] = "+".join(sorted(parts))
        db.session.add(Reaction(**rxn))
    db.session.commit()


if __name__ == "__main__":
    create_initial_data()
