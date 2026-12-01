import math
from flask import request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required
from flask_restx import Namespace, Resource, fields

from api._ai_helpers import run_ai_with_abort
from services.genai_service import analyze_organic_structure, answer_syllabus_question
from services.guardrails import check_text_safety
from services.rag_service import retrieve_syllabus_context

ai_ns = Namespace("ai", description="AI Assistant APIs")

_SNAP_CLUSTER_DISTANCE = 15.0

analyze_structure_model = ai_ns.model(
    "AnalyzeStructureRequest",
    {
        "bonds": fields.List(fields.Raw, description="List of canvas bonds"),
        "atom_labels": fields.List(fields.Raw, description="List of atom labels"),
        "notes": fields.String(description="Optional student notes"),
    },
)


def _cluster_canvas_graph(
    raw_bonds: list, raw_labels: list
) -> dict:
    """Cluster snapped 2D canvas vertices within 15px into an indexed molecular graph."""
    atoms: list[dict] = []

    def _find_or_add_atom(x: float, y: float, elem: str = "C") -> int:
        for atom in atoms:
            if math.hypot(atom["x"] - x, atom["y"] - y) <= _SNAP_CLUSTER_DISTANCE:
                if elem != "C":
                    atom["elem"] = elem
                return atom["id"]
        idx = len(atoms)
        atoms.append({"id": idx, "elem": elem, "x": round(x, 1), "y": round(y, 1)})
        return idx

    bonds: list[dict] = []
    for bond in raw_bonds:
        if not isinstance(bond, dict):
            continue
        start = bond.get("start")
        end = bond.get("end")
        if not isinstance(start, dict) or not isinstance(end, dict):
            continue
        try:
            sx = float(start["x"])
            sy = float(start["y"])
            ex = float(end["x"])
            ey = float(end["y"])
        except (KeyError, TypeError, ValueError):
            continue
        if not (math.isfinite(sx) and math.isfinite(sy) and math.isfinite(ex) and math.isfinite(ey)):
            continue
        a_id = _find_or_add_atom(sx, sy)
        b_id = _find_or_add_atom(ex, ey)
        if a_id != b_id:
            bond_kind = str(bond.get("type") or "single").strip().lower()
            if bond_kind not in ("single", "double", "triple", "wedge", "dash"):
                bond_kind = "single"
            bonds.append({"from": a_id, "to": b_id, "type": bond_kind})

    for lbl in raw_labels:
        if not isinstance(lbl, dict):
            continue
        pos = lbl.get("position")
        label = str(lbl.get("label") or "").strip()
        if not isinstance(pos, dict) or not label:
            continue
        try:
            lx = float(pos["x"])
            ly = float(pos["y"])
        except (KeyError, TypeError, ValueError):
            continue
        if math.isfinite(lx) and math.isfinite(ly):
            _find_or_add_atom(lx, ly, elem=label[:4])

    return {"atoms": atoms, "bonds": bonds}


@ai_ns.route("/analyze-structure")
class AnalyzeOrganicStructureAPI(Resource):

    @ai_ns.doc(security="Bearer")
    @ai_ns.expect(analyze_structure_model)
    @ai_ns.response(400, "Invalid structure")
    @ai_ns.response(403, "Unauthorized")
    @jwt_required()
    def post(self):
        """Analyze a drawn 2D organic structure and predict IUPAC name & functional groups."""
        if get_jwt().get("role") not in ("student", "teacher"):
            ai_ns.abort(403, "Unauthorized")

        payload = request.get_json(silent=True) or {}
        raw_bonds = payload.get("bonds") or []
        raw_labels = payload.get("atom_labels") or []
        notes = str(payload.get("notes") or "").strip()

        if not isinstance(raw_bonds, list) or not isinstance(raw_labels, list):
            ai_ns.abort(400, "bonds and atom_labels must be lists")

        if len(raw_bonds) > 200:
            ai_ns.abort(400, "Structure exceeds maximum 200 bonds")

        if len(raw_bonds) == 0 and len(raw_labels) == 0:
            ai_ns.abort(400, "Draw at least one bond or atom label before analyzing")

        graph = _cluster_canvas_graph(raw_bonds, raw_labels)
        if not graph["atoms"]:
            ai_ns.abort(400, "Could not extract valid atoms from drawing")

        if notes:
            graph["notes"] = notes

        def _generate():
            if notes:
                check_text_safety(notes)
            return analyze_organic_structure(graph)

        return run_ai_with_abort(ai_ns, _generate), 200


syllabus_tutor_model = ai_ns.model(
    "SyllabusTutorRequest",
    {
        "question": fields.String(required=True, description="Chemistry or class question"),
        "history": fields.List(fields.Raw, description="Optional recent chat turns"),
    },
)


@ai_ns.route("/syllabus-tutor")
class AISyllabusTutorAPI(Resource):

    @ai_ns.doc(security="Bearer")
    @ai_ns.expect(syllabus_tutor_model)
    @ai_ns.response(400, "Invalid question")
    @ai_ns.response(403, "Unauthorized")
    @jwt_required()
    def post(self):
        """Answer chemistry questions grounded in visible class records and syllabus data."""
        role = get_jwt().get("role")
        if role not in ("student", "teacher", "parent"):
            ai_ns.abort(403, "Unauthorized")

        user_id = int(get_jwt_identity())
        payload = request.get_json(silent=True) or {}
        question = str(payload.get("question") or "").strip()
        if len(question) < 3 or len(question) > 1000:
            ai_ns.abort(400, "Question must be between 3 and 1000 characters")

        raw_history = payload.get("history") or []
        history: list[dict] = []
        if isinstance(raw_history, list):
            for turn in raw_history[-6:]:
                if isinstance(turn, dict):
                    t_role = str(turn.get("role") or "user").strip().lower()
                    if t_role not in ("user", "assistant"):
                        t_role = "user"
                    t_content = str(turn.get("content") or "").strip()[:500]
                    if t_content:
                        history.append({"role": t_role, "content": t_content})

        def _generate():
            check_text_safety(question)
            for turn in history:
                check_text_safety(turn["content"])
            sources = retrieve_syllabus_context(question, user_id=user_id, role=role, top_k=6)
            result = answer_syllabus_question(question, sources, history=history)
            return {
                "answer": result["answer"],
                "sources": [
                    {
                        "type": s["type"],
                        "id": s["id"],
                        "title": s["title"],
                        "snippet": s["snippet"],
                    }
                    for s in sources
                ],
                "follow_up_questions": result["follow_up_questions"],
            }

        return run_ai_with_abort(ai_ns, _generate), 200
