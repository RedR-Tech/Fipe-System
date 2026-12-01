/*
 * Testes unitários de assets/js/api.js — sem dependências (Node >= 18).
 * Execução, a partir da pasta frontend:
 * node --test assets/js/api.test.js
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CODIGO = fs.readFileSync(path.join(__dirname, 'api.js'), 'utf8');

/** Carrega api.js num contexto isolado, com document/location/fetch simulados. */

function carregar({ hostname = '127.0.0.1', meta = '', fetch, timeoutRapido = false } = {}) {
  const eventos = [];
  const ctx = {
    console: { warn() {}, log() {} },
    setTimeout: (fn, ms) => setTimeout(fn, timeoutRapido && ms >= 20000 ? 20 : ms),
    clearTimeout, AbortController,
    CustomEvent: class { constructor(tipo, o) { this.type = tipo; this.detail = o.detail; } },
    location: { hostname },
    document: {
      dispatchEvent: (e) => eventos.push(e.detail.online),
      querySelector: (seletor) => (seletor.includes('fipe-api-base-url') && meta ? { content: meta } : null),
    },
    fetch,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(CODIGO, ctx);
  return { api: ctx.FipeApi, eventos };
}
const resposta = (status, corpo, json = true) => ({
  ok: status >= 200 && status < 300, status,
  json: async () => { if (!json) throw new SyntaxError('JSON inválido'); return corpo; },
});
const falha = async (promessa) => { try { await promessa; } catch (e) { return e; } assert.fail('era esperado um erro'); };

test('URL base: host local usa o Back-End local', () => {
  for (const h of ['127.0.0.1', 'localhost', '[::1]', '']) {
    assert.equal(carregar({ hostname: h }).api.API_BASE_URL, 'http://127.0.0.1:8000/api/v1', h);
  }
});
test('URL base: host de produção usa a mesma origem (/api/v1)', () => {
  assert.equal(carregar({ hostname: 'fipe.exemplo.com.br' }).api.API_BASE_URL, '/api/v1');
});
test('URL base: host local ignora meta tag de produção', () => {
  const { api } = carregar({
    hostname: 'localhost',
    meta: 'https://api.exemplo.com/api/v1/'
  });

  assert.equal(api.API_BASE_URL, 'http://127.0.0.1:8000/api/v1');
});

test('URL base: meta tag tem prioridade em produção e a barra final é removida', () => {
  const { api } = carregar({
    hostname: 'fipe-system.onrender.com',
    meta: ' https://api.exemplo.com/api/v1/ '
  });

  assert.equal(api.API_BASE_URL, 'https://api.exemplo.com/api/v1');
});

test('marcas: lista direta, GET na URL correta', async () => {
  const urls = [];
  const { api } = carregar({ fetch: async (u, o) => { urls.push([u, o.method]); return resposta(200, [{ code: '59', name: 'VW' }]); } });
  assert.deepEqual(
  JSON.parse(JSON.stringify(await api.listarMarcas('cars'))),
    [{ code: '59', name: 'VW' }]
  );
  assert.deepEqual(urls[0], ['http://127.0.0.1:8000/api/v1/veiculos/cars/marcas', 'GET']);
});
test('modelos: aceita lista direta (Back-End atual) e {modelos:[...]} (contrato antigo); code vira string', async () => {
  const a = carregar({
    fetch: async () => resposta(200, [{ code: 5940, name: 'AMAROK' }])
  }).api;

  const b = carregar({
    fetch: async () => resposta(200, { modelos: [{ code: 5940, name: 'AMAROK' }] })
  }).api;

  assert.deepEqual(
    JSON.parse(JSON.stringify(await a.listarModelos('cars', '59'))),
    [{ code: '5940', name: 'AMAROK' }]
  );

  assert.deepEqual(
    JSON.parse(JSON.stringify(await b.listarModelos('cars', '59'))),
    [{ code: '5940', name: 'AMAROK' }]
  );
});
test('anos: identificador com hífen (2011-3) é preservado na lista e na URL da consulta', async () => {
  const urls = [];
  const { api } = carregar({ fetch: async (u) => { urls.push(u); return u.includes('/anos/') ? resposta(200, { price: 'R$ 1,00' }) : resposta(200, [{ code: '2011-3', name: '2011 Diesel' }]); } });
  assert.equal((await api.listarAnos('cars', '59', '5940'))[0].code, '2011-3');
  await api.consultarVeiculo('cars', '59', '5940', '2011-3');
  assert.ok(urls[1].endsWith('/marcas/59/modelos/5940/anos/2011-3'));
});
test('identificadores são codificados com encodeURIComponent', async () => {
  const urls = [];
  const { api } = carregar({ fetch: async (u) => { urls.push(u); return resposta(200, []); } });
  await api.listarModelos('cars', 'a/b c?x=1');
  assert.ok(urls[0].includes('/marcas/a%2Fb%20c%3Fx%3D1/modelos'));
});
test('tipo de veículo fora de cars/motorcycles/trucks é barrado antes de enviar', async () => {
  let chamou = false;
  const { api } = carregar({ fetch: async () => { chamou = true; return resposta(200, []); } });
  const e = await falha(api.listarMarcas('avioes'));
  assert.equal(e.kind, 'invalid-data'); assert.equal(chamou, false);
});
test('lista vazia retorna []', async () => {
  const { api } = carregar({ fetch: async () => resposta(200, []) });
  assert.deepEqual(await api.listarMarcas('cars'), []);
});

for (const [status, trecho] of [[404, 'Nenhum dado'], [422, 'inválida'], [502, 'respondeu com erro'], [503, 'indisponível'], [504, 'indisponível'], [500, 'servidor encontrou']]) {
  test(`HTTP ${status}: mensagem amigável, sem expor detalhes do servidor`, async () => {
    const { api } = carregar({ fetch: async () => resposta(status, { error: { code: 'x', message: 'DETALHE-INTERNO' } }) });
    const e = await falha(api.listarMarcas('cars'));
    assert.equal(e.kind, 'http'); assert.equal(e.status, status);
    assert.ok(e.message.includes(trecho)); assert.ok(!e.message.includes('DETALHE-INTERNO'));
  });
}
test('JSON inválido e formato inesperado', async () => {
  const a = carregar({ fetch: async () => resposta(200, null, false) }).api;
  assert.equal((await falha(a.listarMarcas('cars'))).kind, 'invalid-json');
  const b = carregar({ fetch: async () => resposta(200, { foo: 1 }) }).api;
  assert.equal((await falha(b.listarMarcas('cars'))).kind, 'invalid-data');
  const c = carregar({ fetch: async () => resposta(200, [{ code: '1' }]) }).api;   // sem name
  assert.equal((await falha(c.listarMarcas('cars'))).kind, 'invalid-data');
  const d = carregar({ fetch: async () => resposta(200, { price: 10 }) }).api;     // price não é string
  assert.equal((await falha(d.consultarVeiculo('cars', '1', '2', '3-1'))).kind, 'invalid-data');
});
test('Back-End desligado: erro de rede e indicador offline', async () => {
  const { api, eventos } = carregar({ fetch: async () => { throw new TypeError('Failed to fetch'); } });
  const e = await falha(api.listarMarcas('cars'));
  assert.equal(e.kind, 'network'); assert.deepEqual(eventos, [false]);
});
test('resposta HTTP (mesmo com erro) marca o servidor como online', async () => {
  const { api, eventos } = carregar({ fetch: async () => resposta(502, {}) });
  await falha(api.listarMarcas('cars')); assert.deepEqual(eventos, [true]);
});
test('timeout: aborta a requisição e informa o usuário', async () => {
  const fetchLento = (u, o) => new Promise((_, rejeitar) => o.signal.addEventListener('abort', () => { const e = new Error('abort'); e.name = 'AbortError'; rejeitar(e); }));
  const { api, eventos } = carregar({ fetch: fetchLento, timeoutRapido: true });
  const e = await falha(api.listarMarcas('cars'));
  assert.equal(e.kind, 'timeout'); assert.deepEqual(eventos, [false]);
});
test('cancelamento externo (AbortController) não é tratado como falha de conexão', async () => {
  const fetchLento = (u, o) => new Promise((_, rejeitar) => o.signal.addEventListener('abort', () => { const e = new Error('abort'); e.name = 'AbortError'; rejeitar(e); }));
  const { api, eventos } = carregar({ fetch: fetchLento });
  const ac = new AbortController();
  const pendente = falha(api.listarMarcas('cars', { signal: ac.signal }));
  ac.abort();
  assert.equal((await pendente).kind, 'aborted'); assert.deepEqual(eventos, []);
});
test('sinal já cancelado nem dispara a requisição', async () => {
  let chamou = false; const ac = new AbortController(); ac.abort();
  const { api } = carregar({ fetch: async () => { chamou = true; return resposta(200, []); } });
  assert.equal((await falha(api.listarMarcas('cars', { signal: ac.signal }))).kind, 'aborted'); assert.equal(chamou, false);
});
