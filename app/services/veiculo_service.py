from app.integrations.fipe_client import FipeClient


class VeiculoService:
    """Camada de serviço: coordena os casos de uso de consulta de veículos."""

    def __init__(self, fipe_client: FipeClient):
        self._fipe_client = fipe_client

    async def listar_marcas(self, tipo_veiculo: str):
        return await self._fipe_client.listar_marcas(tipo_veiculo)

    async def listar_modelos(self, tipo_veiculo: str, marca_id: str):
        return await self._fipe_client.listar_modelos(tipo_veiculo, marca_id)

    async def listar_anos(self, tipo_veiculo: str, marca_id: str, modelo_id: str):
        return await self._fipe_client.listar_anos(tipo_veiculo, marca_id, modelo_id)

    async def consultar_veiculo(
        self, tipo_veiculo: str, marca_id: str, modelo_id: str, ano_id: str
    ):
        return await self._fipe_client.consultar_veiculo(
            tipo_veiculo, marca_id, modelo_id, ano_id
        )
