const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./helpers/dom-stub');

// render()/renderLists()/renderAbout() são chamadas de dentro de load();
// aqui só queremos testar o salvar/carregar, então entram como vazias.
function sandboxWithStorage() {
  return createSandbox(['js/utils.js', 'js/storage.js'], {
    render() {}, renderLists() {}, renderAbout() {},
  });
}

test('save() e load() não perdem dados do ranking entre sessões', () => {
  const ctx = sandboxWithStorage();
  ctx.games.push({ id: 'g1', name: 'The Witcher 3', cover: null, rank: 'S+', subsLabel: 'Candidatos', subs: [] });
  ctx.customLists.push({ id: 'l1', title: 'Favoritos', sections: [] });
  ctx.save();

  // simula reabrir o site: zera as variáveis em memória e recarrega do localStorage
  ctx.games.length = 0;
  ctx.customLists.length = 0;
  ctx.load();

  assert.equal(ctx.games.length, 1);
  assert.equal(ctx.games[0].name, 'The Witcher 3');
  assert.equal(ctx.customLists.length, 1);
  assert.equal(ctx.customLists[0].title, 'Favoritos');
});

test('save() grava um backup com o formato que o importador reconhece', () => {
  const ctx = sandboxWithStorage();
  ctx.save();
  const raw = ctx.localStorage.getItem(ctx.window.gazoStorageKey || 'gameRankingData');
  const saved = JSON.parse(raw);
  assert.equal(saved.format, 'gazo-games-backup');
  assert.equal(saved.version, 2);
});

test('load() não derruba o site se o localStorage tiver lixo', () => {
  const ctx = sandboxWithStorage();
  ctx.localStorage.setItem(ctx.window.gazoStorageKey || 'gameRankingData', '{não é json válido');
  assert.doesNotThrow(() => ctx.load());
  assert.equal(ctx.games.length, 0);
});

test('applyTheme() recusa uma cor que não seja um hexadecimal válido', () => {
  const ctx = sandboxWithStorage();
  ctx.applyTheme('javascript:alert(1)');
  assert.equal(ctx.document.documentElement.style.getPropertyValue('--red'), '#e44747');

  ctx.applyTheme('#123abc');
  assert.equal(ctx.document.documentElement.style.getPropertyValue('--red'), '#123abc');
});
