from app.core.config import settings

def imprimir(nome, ambiente, appDebug, url, timeout):
    print("Aplicação: ",nome)
    print("Ambiente: ",ambiente)
    print("Debug: ",appDebug)
    print("Tipo Debug: ",type(appDebug))
    print("API: ",url)
    print("Timeout: ",timeout)
    print("Tipo Timeout: ", type(timeout))

imprimir(settings.APP_NAME, settings.APP_ENV, settings.APP_DEBUG, settings.FIPE_API_URL, settings.FIPE_API_TIMEOUT)