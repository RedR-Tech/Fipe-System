class FipeAPIError(Exception):
    """Erro controlado durante a comunicação com a API FIPE externa."""

    def __init__(self, code: str, message: str, status_code: int = 502):
        self.code = code
        self.message = message
        self.status_code = status_code
        super().__init__(message)
