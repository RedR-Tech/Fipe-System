/* ==========================================================
   api.js — única camada que fala com o Back-End do FIPE System.
   O navegador NUNCA chama a Parallelum diretamente.
   ========================================================== */
(function (global) {
  'use strict';

  // ---- Configuração de ambiente: ÚNICO lugar com URLs do Back-End ----
  const AMBIENTES = {
    local: 'http://127.0.0.1:8000/api/v1' ,
    // Produção: por padrão, a mesma origem do site (proxy reverso em /api/v1).
    // Se a API ficar em outro domínio, use a meta tag "fipe-api-base-url" (veja o README).
    producao: '/api/v1',
  };
  const HOSTS_LOCAIS = ['localhost', '127.0.0.1', '[::1]', ''];

  /** Ordem: 1) <meta name="fipe-api-base-url"> 2) host local → AMBIENTES.local 3) AMBIENTES.producao */
  function resolverBaseUrl() {
    const hostname = location.hostname;

    if (HOSTS_LOCAIS.indexOf(hostname) !== -1) {
        return AMBIENTES.local;
    }

    const meta = document.querySelector('meta[name="fipe-api-base-url"]');
    const configurada = meta && meta.content ? meta.content.trim() : '';

    if (configurada) {
        return configurada.replace(/\/+$/, '');
    }

    return AMBIENTES.producao;
}

  const API_BASE_URL = resolverBaseUrl();
  const TIMEOUT_MS = 20000;
  const TIPOS_VALIDOS = ['cars', 'motorcycles', 'trucks'];
  const MSG_RESPOSTA_INVALIDA = 'O servidor devolveu uma resposta inesperada. Tente novamente em instantes.';

  /** Erro com mensagem já adequada para exibir ao usuário. */
  class ApiError extends Error {
    constructor(mensagem, tipo, status) {
      super(mensagem);
      this.name = 'ApiError';
      this.kind = tipo;            // network | timeout | http | invalid-json | invalid-data | aborted
      this.status = status || null;
    }
  }

  function mensagemPorStatus(status) {
    if (status === 404) return 'Nenhum dado foi encontrado para essa seleção. Escolha outra opção.';
    if (status === 422) return 'A seleção enviada é inválida. Revise os campos e tente novamente.';
    if (status === 502) return 'A fonte de dados FIPE respondeu com erro. Tente novamente em instantes.';
    if (status === 503 || status === 504) return 'A fonte de dados FIPE está indisponível ou demorou a responder. Tente novamente em instantes.';
    if (status >= 500) return 'O servidor encontrou um problema. Tente novamente em instantes.';
    return 'Não foi possível concluir a consulta (código ' + status + ').';
  }

  function emitirConexao(online) {
    document.dispatchEvent(new CustomEvent('fipe:conexao', { detail: { online: online } }));
  }

  /** GET reutilizável: timeout, cancelamento, erros HTTP e JSON inválido. */
  async function get(caminho, opcoes) {
    const externo = opcoes && opcoes.signal;
    if (externo && externo.aborted) throw new ApiError('Requisição cancelada.', 'aborted');

    const controlador = new AbortController();
    let expirou = false;
    if (externo) externo.addEventListener('abort', function () { controlador.abort(); }, { once: true });
    const temporizador = setTimeout(function () { expirou = true; controlador.abort(); }, TIMEOUT_MS);

    try {
      let resposta;
      try {
        resposta = await fetch(API_BASE_URL + caminho, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controlador.signal,
        });
      } catch (erro) {
        if (expirou) {
          emitirConexao(false);
          throw new ApiError('A consulta demorou mais que o esperado. Tente novamente.', 'timeout');
        }
        if (erro && erro.name === 'AbortError') throw new ApiError('Requisição cancelada.', 'aborted');
        emitirConexao(false);
        console.warn('[FIPE System] Falha de conexão com ' + API_BASE_URL + '. Verifique se o Back-End está ligado e se o CORS libera esta origem (veja o README).');
        throw new ApiError('Não foi possível conectar ao servidor do FIPE System. Verifique se o Back-End está em execução e tente novamente.', 'network');
      }

      emitirConexao(true); // o servidor respondeu, mesmo que com erro HTTP
      if (!resposta.ok) throw new ApiError(mensagemPorStatus(resposta.status), 'http', resposta.status);

      try {
        return await resposta.json();
      } catch (erro) {
        if (expirou) throw new ApiError('A consulta demorou mais que o esperado. Tente novamente.', 'timeout');
        if (erro && erro.name === 'AbortError') throw new ApiError('Requisição cancelada.', 'aborted');
        throw new ApiError(MSG_RESPOSTA_INVALIDA, 'invalid-json');
      }
    } finally {
      clearTimeout(temporizador);
    }
  }

  /**
   * Aceita lista direta [{code,name}] (formato do Back-End atual, que repassa a
   * Parallelum v2) ou objeto {modelos:[...]} (formato descrito no contrato).
   * O código é sempre preservado como string, exatamente como recebido.
   */
  function extrairLista(dados) {
    let lista = null;
    if (Array.isArray(dados)) lista = dados;
    else if (dados && Array.isArray(dados.modelos)) lista = dados.modelos;
    if (!lista) throw new ApiError(MSG_RESPOSTA_INVALIDA, 'invalid-data');
    return lista.map(function (item) {
      if (!item || item.code === undefined || item.code === null || typeof item.name !== 'string') {
        throw new ApiError(MSG_RESPOSTA_INVALIDA, 'invalid-data');
      }
      return { code: String(item.code), name: item.name };
    });
  }

  function seg(valor) { return encodeURIComponent(String(valor)); }

  function caminhoTipo(tipo) {
    if (TIPOS_VALIDOS.indexOf(tipo) === -1) throw new ApiError('Tipo de veículo inválido.', 'invalid-data');
    return '/veiculos/' + seg(tipo);
  }

  async function listarMarcas(tipo, opcoes) {
    return extrairLista(await get(caminhoTipo(tipo) + '/marcas', opcoes));
  }
  async function listarModelos(tipo, marcaId, opcoes) {
    return extrairLista(await get(caminhoTipo(tipo) + '/marcas/' + seg(marcaId) + '/modelos', opcoes));
  }
  async function listarAnos(tipo, marcaId, modeloId, opcoes) {
    return extrairLista(await get(caminhoTipo(tipo) + '/marcas/' + seg(marcaId) + '/modelos/' + seg(modeloId) + '/anos', opcoes));
  }
  async function consultarVeiculo(tipo, marcaId, modeloId, anoId, opcoes) {
    const dados = await get(
      caminhoTipo(tipo) + '/marcas/' + seg(marcaId) + '/modelos/' + seg(modeloId) + '/anos/' + seg(anoId),
      opcoes
    );
    if (!dados || typeof dados !== 'object' || Array.isArray(dados) || typeof dados.price !== 'string') {
      throw new ApiError(MSG_RESPOSTA_INVALIDA, 'invalid-data');
    }
    return dados;
  }

  global.FipeApi = {
    API_BASE_URL: API_BASE_URL,
    ApiError: ApiError,
    listarMarcas: listarMarcas,
    listarModelos: listarModelos,
    listarAnos: listarAnos,
    consultarVeiculo: consultarVeiculo,
  };
})(window);
