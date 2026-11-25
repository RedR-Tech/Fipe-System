import pytest
from httpx import ASGITransport, AsyncClient

from app.main import create_app


class FakeFipeClient:
    async def listar_marcas(self, tipo_veiculo):
        return [{"code": "59", "name": "VW - VolksWagen"}]

    async def listar_modelos(self, tipo_veiculo, marca_id):
        return [{"code": "5940", "name": "AMAROK"}]

    async def listar_anos(self, tipo_veiculo, marca_id, modelo_id):
        return [{"code": "2011-3", "name": "2011 Diesel"}]

    async def consultar_veiculo(self, tipo_veiculo, marca_id, modelo_id, ano_id):
        return {
            "price": "R$ 71.229,00",
            "brand": "VW - VolksWagen",
            "model": "AMAROK",
            "modelYear": 2011,
            "fuel": "Diesel",
            "codeFipe": "005340-6",
        }


@pytest.fixture
def application():
    app = create_app()
    app.state.fipe_client = FakeFipeClient()
    return app


@pytest.mark.asyncio
async def test_health(application):
    async with AsyncClient(
        transport=ASGITransport(app=application), base_url="http://test"
    ) as client:
        response = await client.get("/api/v1/saude")
    assert response.status_code == 200
    assert response.json()["status"] == "online"


@pytest.mark.asyncio
async def test_listar_marcas(application):
    async with AsyncClient(
        transport=ASGITransport(app=application), base_url="http://test"
    ) as client:
        response = await client.get("/api/v1/veiculos/cars/marcas")
    assert response.status_code == 200
    assert response.json()[0]["code"] == "59"


@pytest.mark.asyncio
async def test_tipo_veiculo_invalido(application):
    async with AsyncClient(
        transport=ASGITransport(app=application), base_url="http://test"
    ) as client:
        response = await client.get("/api/v1/veiculos/avioes/marcas")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


@pytest.mark.asyncio
async def test_consultar_preco(application):
    async with AsyncClient(
        transport=ASGITransport(app=application), base_url="http://test"
    ) as client:
        response = await client.get(
            "/api/v1/veiculos/cars/marcas/59/modelos/5940/anos/2011-3"
        )
    assert response.status_code == 200
    assert response.json()["codeFipe"] == "005340-6"
