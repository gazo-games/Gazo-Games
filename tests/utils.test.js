const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox } = require('./helpers/dom-stub');

function sandboxWithUtils() {
  return createSandbox(['js/utils.js']);
}

test('esc() neutraliza tags e atributos maliciosos', () => {
  const ctx = sandboxWithUtils();
  const malicious = '<img src=x onerror="roubarDados()">Jogo';
  const out = ctx.esc(malicious);
  assert.ok(!out.includes('<img'), 'não deve conter uma tag <img> de verdade');
  assert.ok(out.includes('&lt;img'), 'deve mostrar o "<" como texto escapado');
  assert.equal(ctx.esc(`"><script>1</script>`), '&quot;&gt;&lt;script&gt;1&lt;/script&gt;');
});

test('esc() lida bem com valores vazios/indefinidos', () => {
  const ctx = sandboxWithUtils();
  assert.equal(ctx.esc(), '');
  assert.equal(ctx.esc(123), '123');
});

test('tierBadge() escapa o valor da classificação', () => {
  const ctx = sandboxWithUtils();
  assert.equal(ctx.tierBadge(''), '');
  assert.equal(ctx.tierBadge('S+'), '<span class="tier-badge tier-Splus">S+</span>');
  assert.ok(ctx.tierBadge('<b>X</b>').includes('&lt;b&gt;'), 'um valor de tier forjado não deve virar HTML de verdade');
});

test('tierSelect() lista todas as classificações e marca a selecionada', () => {
  const ctx = sandboxWithUtils();
  const html = ctx.tierSelect('A');
  assert.ok(html.startsWith('<select '));
  assert.equal((html.match(/<option/g) || []).length, 13); // '' + 12 tiers
  assert.ok(html.includes('value="A" selected'));
  assert.ok(html.includes('value="N"'), 'a classificação N precisa estar na lista');
});

test('candidateAbbr() abrevia nomes longos e preserva números', () => {
  const ctx = sandboxWithUtils();
  assert.equal(ctx.candidateAbbr('Grand Theft Auto 5'), 'GTA5');
  assert.equal(ctx.candidateAbbr(''), '—');
  assert.equal(ctx.candidateAbbr('Doom'), 'DOOM');
});

test('uid() gera ids diferentes a cada chamada', () => {
  const ctx = sandboxWithUtils();
  const ids = new Set(Array.from({ length: 200 }, () => ctx.uid()));
  assert.equal(ids.size, 200, 'duzentos uid() não deveriam colidir');
  assert.match(ctx.uid(), /^g[a-z0-9]+$/);
});
