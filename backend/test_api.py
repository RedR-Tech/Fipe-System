
import asyncio
from app.integrations.fipe_client import FipeClient


async def main():
    cliente = FipeClient()

    tipos = ["cars", "motorcycles", "trucks"]

    try:
        for tipo in tipos:
            print(f"\n--- {tipo.upper()} ---")

            marcas = await cliente.listar_marcas(tipo)

            print(f"Total de marcas: {len(marcas)}")

            for marca in marcas[:3]:
                print(marca)

    except Exception as erro:
        print(f"Erro: {erro}")

    finally:
        await cliente.close()
        print("\nCliente HTTP encerrado!")


asyncio.run(main())
