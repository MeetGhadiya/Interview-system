from fastapi import APIRouter
from app.config import ROLES
from app.schemas import RoleOut

router = APIRouter(prefix="/api/roles", tags=["roles"])


@router.get("", response_model=list[RoleOut])
def list_roles():
    return [RoleOut(slug=slug, label=label) for slug, label in ROLES.items()]
