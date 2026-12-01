/* ==========================================================
   main.js — tema, ano do rodapé e indicador de conexão
   ========================================================== */
(function () {
  'use strict';

  const CHAVE_TEMA = 'fipe-tema';
  const raiz = document.documentElement;

  function lerTemaSalvo() {
    try {
      const salvo = localStorage.getItem(CHAVE_TEMA);
      if (salvo === 'light' || salvo === 'dark') return salvo;
    } catch (e) { /* localStorage indisponível */ }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function aplicarTema(tema) {
    raiz.setAttribute('data-tema', tema);
    const botao = document.getElementById('botao-tema');
    if (botao) {
      botao.setAttribute('aria-label', tema === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro');
      botao.setAttribute('aria-pressed', tema === 'dark' ? 'true' : 'false');
    }
  }

  function alternarTema() {
    const novo = raiz.getAttribute('data-tema') === 'dark' ? 'light' : 'dark';
    aplicarTema(novo);
    try { localStorage.setItem(CHAVE_TEMA, novo); } catch (e) { /* ignora */ }
  }

  function atualizarIndicador(online) {
    const indicador = document.getElementById('status-online');
    const textoEl = document.getElementById('status-online-texto');
    if (!indicador || !textoEl) return;
    indicador.setAttribute('data-estado', online ? 'online' : 'offline');
    textoEl.textContent = online ? 'Consulta online' : 'Servidor indisponível';
  }

  document.addEventListener('DOMContentLoaded', function () {
    aplicarTema(lerTemaSalvo());
    document.getElementById('botao-tema').addEventListener('click', alternarTema);
    document.getElementById('ano-atual').textContent = String(new Date().getFullYear());
    document.addEventListener('fipe:conexao', function (evento) { atualizarIndicador(!!evento.detail.online); });
  });
})();
