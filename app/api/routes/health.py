from fastapi import APIRouter

router = APIRouter()


@router.get("/saude", summary="Verificar a saúde da API")
async def health_check():
    return {
        "status": "online",
        "application": "FIPE System API",
    }
