from flask import Blueprint, request, jsonify
from flasgger.utils import swag_from
from models import db, User
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime

profile_bp = Blueprint("profile", __name__)

# ------------------ Get Profile ------------------
@profile_bp.route("/<int:user_id>", methods=["GET"])
@jwt_required()
@swag_from({
    "tags": ["Profile"],
    "description": "Fetch a user's profile by ID (requires auth)",
    "parameters": [
        {"name": "user_id", "in": "path", "type": "integer", "required": True, "description": "User ID"}
    ],
    "responses": {
        200: {"description": "User profile retrieved successfully"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "User not found"}
    }
})
def get_profile(user_id):
    # Ensure the requester owns this profile
    current_user = get_jwt_identity()
    if current_user != user_id:
        return jsonify({"error": "Forbidden: cannot view other user's profile"}), 403

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    return jsonify({
        "UserID": user.UserID,
        "MobileNumber": user.MobileNumber,
        "Email": user.Email,
        "IsVerified": user.IsVerified,
        "CreatedAt": user.CreatedAt.isoformat() if user.CreatedAt else None
    }), 200


# ------------------ Update Profile ------------------
@profile_bp.route("/<int:user_id>", methods=["PUT"])
@jwt_required()
@swag_from({
    "tags": ["Profile"],
    "description": "Update a user's profile information (requires auth)",
    "parameters": [
        {"name": "user_id", "in": "path", "type": "integer", "required": True, "description": "User ID"},
        {
            "name": "body",
            "in": "body",
            "required": True,
            "schema": {
                "type": "object",
                "properties": {
                    "MobileNumber": {"type": "string", "example": "7729931224"},
                    "Email": {"type": "string", "example": "newmail@example.com"}
                }
            }
        }
    ],
    "responses": {
        200: {"description": "Profile updated successfully"},
        400: {"description": "Bad request"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "User not found"}
    }
})
def update_profile(user_id):
    # Check identity
    current_user = get_jwt_identity()
    if current_user != user_id:
        return jsonify({"error": "Forbidden: cannot update other user's profile"}), 403

    # Validate JSON
    if not request.is_json:
        return jsonify({"error": "Request must be JSON"}), 400

    data = request.get_json()
    if data is None:
        return jsonify({"error": "Invalid JSON body"}), 400

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    # Mobile number update: ensure uniqueness
    new_mobile = data.get("MobileNumber")
    if new_mobile:
        existing = User.query.filter(User.MobileNumber == new_mobile).first()
        if existing and existing.UserID != user_id:
            return jsonify({"error": "Mobile number already in use"}), 400

    # Apply updates
    changed = False
    if "MobileNumber" in data and data["MobileNumber"] is not None:
        if data["MobileNumber"] != user.MobileNumber:
            user.MobileNumber = data["MobileNumber"]
            # mark unverified on mobile change — frontend should re-run OTP verify
            user.IsVerified = False
            changed = True

    if "Email" in data:
        # Accept empty string to clear email or a new value
        user.Email = data["Email"]
        changed = True

    if changed:
        user.UpdatedAt = datetime.utcnow() if hasattr(user, "UpdatedAt") else user.CreatedAt
        db.session.commit()
        return jsonify({
            "message": "Profile updated successfully",
            "UserID": user.UserID,
            "MobileNumber": user.MobileNumber,
            "Email": user.Email,
            "IsVerified": user.IsVerified
        }), 200

    return jsonify({"message": "No changes applied"}), 200


# ------------------ Delete Profile (Optional) ------------------
@profile_bp.route("/<int:user_id>", methods=["DELETE"])
@jwt_required()
@swag_from({
    "tags": ["Profile"],
    "description": "Delete a user profile by ID (requires auth)",
    "parameters": [
        {"name": "user_id", "in": "path", "type": "integer", "required": True, "description": "User ID"}
    ],
    "responses": {
        200: {"description": "Profile deleted successfully"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "User not found"}
    }
})
def delete_profile(user_id):
    current_user = get_jwt_identity()
    if current_user != user_id:
        return jsonify({"error": "Forbidden: cannot delete other user's profile"}), 403

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    db.session.delete(user)
    db.session.commit()
    return jsonify({"message": "Profile deleted successfully"}), 200
