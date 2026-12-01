from contextlib import asynccontextmanager

from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api.routes.health import router as health_router
from app.api.routes.veiculos import router as vehicles_router
from app.core.config import settings
from app.core.exceptions import FipeAPIError
from app.integrations.fipe_client import FipeClient


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = FipeClient()
    app.state.fipe_client = client
    try:
        yield
    finally:
        await client.close()



def create_app() -> FastAPI:
    application = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description="API própria para consulta de dados FIPE via Parallelum.",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://127.0.0.1:5500",
            "http://localhost:5500",
            "http://192.168.1.7:5501",
            "https://fipe-system.onrender.com",
        ],
        allow_credentials=False,
        allow_methods=["GET"],
        allow_headers=["*"],
    )

    @application.exception_handler(FipeAPIError)
    async def fipe_api_error_handler(request: Request, exc: FipeAPIError):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                }
            },
        )

    @application.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "invalid_request",
                    "message": "Um ou mais parâmetros da requisição são inválidos.",
                    "details": [
                        {
                            "field": ".".join(str(part) for part in item["loc"]),
                            "message": item["msg"],
                        }
                        for item in exc.errors()
                    ],
                }
            },
        )

    application.include_router(
        health_router,
        prefix="/api/v1",
        tags=["Monitoramento"],
    )
    application.include_router(
        vehicles_router,
        prefix="/api/v1",
        tags=["Veículos"],
    )

    return application



app = create_app()
