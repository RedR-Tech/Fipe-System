/* ==========================================================
   veiculos.js — fluxo de consulta: tipo → marca → modelo → ano → resultado
   Usa apenas textContent para exibir dados vindos da API.
   ========================================================== */
(function () {
  'use strict';

  const TIPO_POR_CODIGO = { 1: 'Carro', 2: 'Moto', 3: 'Caminhão' };
  const ROTULO_ABA = { cars: 'Carro', motorcycles: 'Moto', trucks: 'Caminhão' };
  const NIVEIS = ['marcas', 'modelos', 'anos', 'consulta'];

  const $ = function (id) { return document.getElementById(id); };
  let campos, botaoConsultar, statusEl, erroEl, erroMsgEl, abas, secaoResultado;

  const estado = { tipo: null, consultando: false, repetir: null };
  const pedidos = { marcas: 0, modelos: 0, anos: 0, consulta: 0 };
  const controladores = {};

  /* ---------- Controle de requisições (evita condições de corrida) ---------- */
  function iniciar(nivel) {
    if (controladores[nivel]) controladores[nivel].abort();
    const controlador = new AbortController();
    controladores[nivel] = controlador;
    const id = ++pedidos[nivel];
    return { signal: controlador.signal, valido: function () { return id === pedidos[nivel]; } };
  }
  function invalidar(niveis) {
  niveis.forEach(function (nivel) {
    if (controladores[nivel]) {
      controladores[nivel].abort();
    }

    pedidos[nivel]++;

    // Se a consulta foi cancelada, libera imediatamente o botão.
    if (nivel === 'consulta') {
      estado.consultando = false;

      if (botaoConsultar) {
        botaoConsultar.textContent = 'Consultar preço';
        atualizarBotao();
      }
    }
  });
}

  /* ---------- Mensagens ---------- */
  function definirStatus(texto) { statusEl.textContent = texto || ''; }
  function mostrarErro(mensagem, repetir) {
    erroMsgEl.textContent = mensagem;
    estado.repetir = repetir || null;
    $('botao-tentar-novamente').hidden = !repetir;
    erroEl.hidden = false;
  }
  function limparErro() { erroEl.hidden = true; erroMsgEl.textContent = ''; estado.repetir = null; }

  /* ---------- Campos ---------- */
  function criarOpcao(valor, texto) {
    const opcao = document.createElement('option');
    opcao.value = valor;
    opcao.textContent = texto;
    return opcao;
  }
  function reiniciarCampo(nivel, texto) {
    const campo = campos[nivel];
    campo.replaceChildren(criarOpcao('', texto));
    campo.disabled = true;
    campo.setAttribute('aria-busy', 'false');
    atualizarBotao();
  }
  function atualizarBotao() {
    const pronto = !!(campos.marcas.value && campos.modelos.value && campos.anos.value);
    botaoConsultar.disabled = !pronto || estado.consultando;
  }
  function formatarAno(nome) {
  // A FIPE usa 32000 para veículos zero km.
  // O código original permanece preservado no value da opção.
    return nome.replace(/^32000\b/, 'Zero km');
}

  /** Carrega uma lista dependente dentro de um <select>. */
  async function carregarLista(nivel, buscar, textos) {
    const requisicao = iniciar(nivel);
    limparErro();
    reiniciarCampo(nivel, 'Carregando…');
    campos[nivel].setAttribute('aria-busy', 'true');
    definirStatus(textos.carregando);
    try {
      const itens = await buscar(requisicao.signal);
      if (!requisicao.valido()) return;
      if (itens.length === 0) {
        reiniciarCampo(nivel, textos.vazio);
        definirStatus(textos.vazio);
        return;
      }
      const campo = campos[nivel];
      const fragmento = document.createDocumentFragment();
      fragmento.appendChild(criarOpcao('', textos.escolha));
      itens.forEach(function (item) {
        fragmento.appendChild(criarOpcao(item.code, nivel === 'anos' ? formatarAno(item.name) : item.name));
      });
      campo.replaceChildren(fragmento);
      campo.disabled = false;
      campo.setAttribute('aria-busy', 'false');
      definirStatus('');
    } catch (erro) {
      if (!requisicao.valido() || erro.kind === 'aborted') return;
      reiniciarCampo(nivel, 'Não foi possível carregar');
      definirStatus('');
      mostrarErro(erro.message || 'Ocorreu um erro inesperado.', function () { carregarLista(nivel, buscar, textos); });
    }
  }

  function carregarMarcas() {
    const tipo = estado.tipo;
    return carregarLista('marcas', function (signal) { return FipeApi.listarMarcas(tipo, { signal: signal }); }, {
      carregando: 'Carregando marcas…', escolha: 'Selecione a marca', vazio: 'Nenhuma marca encontrada para este tipo de veículo.',
    });
  }
  function carregarModelos() {
    const tipo = estado.tipo, marca = campos.marcas.value;
    return carregarLista('modelos', function (signal) { return FipeApi.listarModelos(tipo, marca, { signal: signal }); }, {
      carregando: 'Carregando modelos…', escolha: 'Selecione o modelo', vazio: 'Nenhum modelo encontrado para esta marca.',
    });
  }
  function carregarAnos() {
    const tipo = estado.tipo, marca = campos.marcas.value, modelo = campos.modelos.value;
    return carregarLista('anos', function (signal) { return FipeApi.listarAnos(tipo, marca, modelo, { signal: signal }); }, {
      carregando: 'Carregando anos…', escolha: 'Selecione o ano e o combustível', vazio: 'Nenhum ano disponível para este modelo.',
    });
  }

  /* ---------- Eventos de seleção ---------- */
  function selecionarTipo(tipo) {
    if (!ROTULO_ABA[tipo]) return;
    estado.tipo = tipo;
    abas.forEach(function (aba) {
      const ativa = aba.dataset.tipo === tipo;
      aba.setAttribute('aria-selected', ativa ? 'true' : 'false');
      aba.tabIndex = ativa ? 0 : -1;
      if (ativa) $('form-consulta').setAttribute('aria-labelledby', aba.id);
    });
    invalidar(NIVEIS);
    esconderResultado();
    reiniciarCampo('modelos', 'Escolha uma marca');
    reiniciarCampo('anos', 'Escolha um modelo');
    carregarMarcas();
  }

  function aoMudarMarca() {
    invalidar(['modelos', 'anos', 'consulta']);
    limparErro(); definirStatus(''); esconderResultado();
    reiniciarCampo('anos', 'Escolha um modelo');
    if (!campos.marcas.value) return reiniciarCampo('modelos', 'Escolha uma marca');
    carregarModelos();
  }
  function aoMudarModelo() {
    invalidar(['anos', 'consulta']);
    limparErro(); definirStatus(''); esconderResultado();
    if (!campos.modelos.value) return reiniciarCampo('anos', 'Escolha um modelo');
    carregarAnos();
  }
  function aoMudarAno() {
    invalidar(['consulta']);
    limparErro(); esconderResultado(); atualizarBotao();
  }

  function aoTeclarNasAbas(evento) {
    const lista = Array.prototype.slice.call(abas);
    const atual = lista.indexOf(document.activeElement);
    if (atual === -1) return;
    let destino = null;
    if (evento.key === 'ArrowRight') destino = (atual + 1) % lista.length;
    else if (evento.key === 'ArrowLeft') destino = (atual - 1 + lista.length) % lista.length;
    else if (evento.key === 'Home') destino = 0;
    else if (evento.key === 'End') destino = lista.length - 1;
    if (destino === null) return;
    evento.preventDefault();
    lista[destino].focus();
    selecionarTipo(lista[destino].dataset.tipo);
  }

  /* ---------- Consulta e resultado ---------- */
  function texto(valor) { return valor === undefined || valor === null || valor === '' ? '—' : String(valor); }

  function renderizarResultado(d) {
    $('res-preco').textContent = texto(d.price);
    $('res-marca').textContent = texto(d.brand);
    $('res-modelo').textContent = texto(d.model);
    $('res-ano').textContent = Number(d.modelYear) === 32000 ? 'Zero km' : texto(d.modelYear);
    $('res-combustivel').textContent = texto(d.fuel);
    $('res-codigo').textContent = texto(d.codeFipe);
    $('res-tipo').textContent = TIPO_POR_CODIGO[d.vehicleType] || ROTULO_ABA[estado.tipo] || '—';
    $('res-mes').textContent = texto(d.referenceMonth);
    secaoResultado.hidden = false;
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    secaoResultado.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
    $('titulo-resultado').focus({ preventScroll: true });
  }
  function esconderResultado() { secaoResultado.hidden = true; }

  async function executarConsulta() {
    if (estado.consultando) return; // impede envio duplicado
    const marca = campos.marcas.value, modelo = campos.modelos.value, ano = campos.anos.value;
    if (!estado.tipo || !marca || !modelo || !ano) {
      mostrarErro('Selecione marca, modelo e ano antes de consultar.', null);
      return;
    }
    limparErro();
    esconderResultado();
    estado.consultando = true;
    botaoConsultar.textContent = 'Consultando…';
    botaoConsultar.disabled = true;
    definirStatus('Consultando o preço FIPE…');
    const requisicao = iniciar('consulta');
    try {
      const dados = await FipeApi.consultarVeiculo(estado.tipo, marca, modelo, ano, { signal: requisicao.signal });
      if (!requisicao.valido()) return;
      definirStatus('');
      renderizarResultado(dados);
    } catch (erro) {
      if (!requisicao.valido() || erro.kind === 'aborted') return;
      definirStatus('');
      mostrarErro(erro.message || 'Ocorreu um erro inesperado.', executarConsulta);
    } finally {
      // Só a requisição ainda válida pode alterar o estado da consulta.
      if (requisicao.valido()) {
        estado.consultando = false;
        botaoConsultar.textContent = 'Consultar preço';
        atualizarBotao();
      }
    }
  }

  function novaConsulta() {
    invalidar(['consulta']);
    esconderResultado(); limparErro(); definirStatus('');
    campos.marcas.value = '';
    reiniciarCampo('modelos', 'Escolha uma marca');
    reiniciarCampo('anos', 'Escolha um modelo');
    $('consulta').scrollIntoView({ block: 'start' });
    campos.marcas.focus({ preventScroll: true });
  }

  /* ---------- Inicialização ---------- */
  function iniciarVeiculos() {
    campos = { marcas: $('campo-marca'), modelos: $('campo-modelo'), anos: $('campo-ano') };
    botaoConsultar = $('botao-consultar');
    statusEl = $('consulta-status');
    erroEl = $('consulta-erro');
    erroMsgEl = $('consulta-erro-msg');
    secaoResultado = $('resultado');
    abas = document.querySelectorAll('.aba');

    abas.forEach(function (aba) {
      aba.addEventListener('click', function () { selecionarTipo(aba.dataset.tipo); });
      aba.addEventListener('keydown', aoTeclarNasAbas);
    });
    campos.marcas.addEventListener('change', aoMudarMarca);
    campos.modelos.addEventListener('change', aoMudarModelo);
    campos.anos.addEventListener('change', aoMudarAno);
    $('form-consulta').addEventListener('submit', function (evento) { evento.preventDefault(); executarConsulta(); });
    $('botao-tentar-novamente').addEventListener('click', function () { if (estado.repetir) estado.repetir(); });
    $('botao-nova-consulta').addEventListener('click', novaConsulta);

    selecionarTipo('cars'); // aba inicial: carrega as marcas de carros
  }

  document.addEventListener('DOMContentLoaded', iniciarVeiculos);
})();
