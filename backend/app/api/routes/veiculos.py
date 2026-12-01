from enum import Enum

from fastapi import APIRouter, Request

from app.services.veiculo_service import VeiculoService

router = APIRouter()


class TipoVeiculo(str, Enum):
    cars = "cars"
    motorcycles = "motorcycles"
    trucks = "trucks"


def get_service(request: Request) -> VeiculoService:
    return VeiculoService(request.app.state.fipe_client)


@router.get("/veiculos/{tipo_veiculo}/marcas", summary="Listar marcas")
async def consultar_marcas(tipo_veiculo: TipoVeiculo, request: Request):
    service = get_service(request)
    return await service.listar_marcas(tipo_veiculo.value)


@router.get(
    "/veiculos/{tipo_veiculo}/marcas/{marca_id}/modelos",
    summary="Listar modelos de uma marca",
)
async def consultar_modelos(
    tipo_veiculo: TipoVeiculo,
    marca_id: str,
    request: Request,
):
    service = get_service(request)
    return await service.listar_modelos(tipo_veiculo.value, marca_id)


@router.get(
    "/veiculos/{tipo_veiculo}/marcas/{marca_id}/modelos/{modelo_id}/anos",
    summary="Listar anos de um modelo",
)
async def consultar_anos(
    tipo_veiculo: TipoVeiculo,
    marca_id: str,
    modelo_id: str,
    request: Request,
):
    service = get_service(request)
    return await service.listar_anos(tipo_veiculo.value, marca_id, modelo_id)


@router.get(
    "/veiculos/{tipo_veiculo}/marcas/{marca_id}/modelos/{modelo_id}/anos/{ano_id}",
    summary="Consultar dados e preço FIPE de um veículo",
)
async def consultar_veiculo(
    tipo_veiculo: TipoVeiculo,
    marca_id: str,
    modelo_id: str,
    ano_id: str,
    request: Request,
):
    service = get_service(request)
    return await service.consultar_veiculo(
        tipo_veiculo.value, marca_id, modelo_id, ano_id
    )
