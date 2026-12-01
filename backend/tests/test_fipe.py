from app.integrations.fipe_client import FipeClient
import asyncio

async def main(tipo_veiculo, marca_id, modelo_id):
    fipe_cliente = FipeClient()
    try:
        response = await fipe_cliente.listar_marcas(tipo_veiculo)
        response_models = await fipe_cliente.listar_modelos(tipo_veiculo, marca_id)
        response_years = await fipe_cliente.listar_anos(tipo_veiculo, marca_id, modelo_id)
        # total = len(response_models)
        
        # print(response_models)
        print(response_years)
        # print("Quantidade total: ", total)
        # print(response)
    except Exception as e:
        print(f"Erro! {e}")
    finally:
        await fipe_cliente.close()
        print("Cliente HTTP encerrado!")


asyncio.run(main("cars", 59, 5940))