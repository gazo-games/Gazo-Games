const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./helpers/dom-stub');

function sandboxWithRanking() {
  return createSandbox(['js/utils.js', 'js/storage.js', 'js/ranking.js']);
}

test('render() nunca deixa um onerror/onclick malicioso virar HTML de verdade', () => {
  const ctx = sandboxWithRanking();
  const originalCreateElement = ctx.document.createElement;
  const articles = [];
  ctx.document.createElement = (tag) => {
    const el = originalCreateElement(tag);
    if (tag === 'article') articles.push(el);
    return el;
  };

  ctx.games.push({
    id: 'x" onerror="window.pwned=1',
    name: '<img src=x onerror="window.pwned=1">Jogo malicioso',
    cover: 'x" onerror="window.pwned=1',
    rank: 'S',
    subsLabel: 'Candidatos',
    subs: [{ name: '<b>Sub malicioso</b>', cover: null, rank: 'A' }],
  });
  ctx.render();

  assert.equal(articles.length, 1);
  const html = articles[0].innerHTML;
  assert.ok(!/onerror="window\.pwned/.test(html), 'não pode sobrar um onerror de verdade no HTML gerado');
  assert.ok(html.includes('&lt;img'), 'o nome do jogo precisa aparecer escapado, não como tag');
  assert.ok(html.includes('&lt;b&gt;Sub malicioso'), 'o nome do candidato também precisa vir escapado');
});

test('o ranking não passa de 100 jogos ao usar o formulário', async () => {
  const ctx = sandboxWithRanking();
  for (let i = 0; i < 100; i++) {
    ctx.games.push({ id: 'g' + i, name: 'Jogo ' + i, cover: null, rank: '', subsLabel: 'Candidatos', subs: [] });
  }
  ctx.document.querySelector('#gameName').value = 'Jogo 101';
  let toastMessage = '';
  ctx.showToast = (msg) => { toastMessage = msg; };

  await ctx.document.querySelector('#gameForm').onsubmit({ preventDefault() {} });

  assert.equal(ctx.games.length, 100, 'não deveria ter adicionado o jogo 101');
  assert.match(toastMessage, /limite/i);
});

test('o formulário recusa salvar um jogo sem nome', async () => {
  const ctx = sandboxWithRanking();
  ctx.document.querySelector('#gameName').value = '   ';
  let toastMessage = '';
  ctx.showToast = (msg) => { toastMessage = msg; };

  await ctx.document.querySelector('#gameForm').onsubmit({ preventDefault() {} });

  assert.equal(ctx.games.length, 0);
  assert.match(toastMessage, /nome do jogo/i);
});
