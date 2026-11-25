import httpx

from app.core.config import settings
from app.core.exceptions import FipeAPIError


class FipeClient:
    """Cliente HTTP responsável exclusivamente pela comunicação com a Parallelum."""

    def __init__(self):
        self._client = httpx.AsyncClient(
            base_url=settings.FIPE_API_URL.rstrip("/"),
            timeout=settings.FIPE_API_TIMEOUT,
            headers={"Accept": "application/json"},
        )

    async def close(self):
        await self._client.aclose()

    async def _get(self, endpoint: str):
        try:
            response = await self._client.get(endpoint)
            response.raise_for_status()
            return response.json()
        except httpx.TimeoutException as exc:
            raise FipeAPIError(
                code="fipe_timeout",
                message="A consulta à fonte FIPE excedeu o tempo limite.",
                status_code=504,
            ) from exc
        except httpx.HTTPStatusError as exc:
            upstream_status = exc.response.status_code
            if upstream_status == 404:
                raise FipeAPIError(
                    code="fipe_resource_not_found",
                    message="Os dados solicitados não foram encontrados na fonte FIPE.",
                    status_code=404,
                ) from exc
            raise FipeAPIError(
                code="fipe_upstream_error",
                message="A fonte FIPE retornou uma resposta de erro.",
                status_code=502,
            ) from exc
        except httpx.RequestError as exc:
            raise FipeAPIError(
                code="fipe_unavailable",
                message="Não foi possível comunicar com a fonte FIPE.",
                status_code=503,
            ) from exc
        except ValueError as exc:
            raise FipeAPIError(
                code="fipe_invalid_response",
                message="A fonte FIPE retornou uma resposta inválida.",
                status_code=502,
            ) from exc

    async def listar_marcas(self, tipo_veiculo: str):
        return await self._get(f"/{tipo_veiculo}/brands")

    async def listar_modelos(self, tipo_veiculo: str, marca_id: str):
        return await self._get(f"/{tipo_veiculo}/brands/{marca_id}/models")

    async def listar_anos(self, tipo_veiculo: str, marca_id: str, modelo_id: str):
        return await self._get(
            f"/{tipo_veiculo}/brands/{marca_id}/models/{modelo_id}/years"
        )

    async def consultar_veiculo(
        self, tipo_veiculo: str, marca_id: str, modelo_id: str, ano_id: str
    ):
        return await self._get(
            f"/{tipo_veiculo}/brands/{marca_id}/models/{modelo_id}/years/{ano_id}"
        )
