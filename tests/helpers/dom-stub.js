/* Um "navegador" falso e mínimo, só o suficiente para os arquivos de
   js/*.js rodarem fora do navegador de verdade, sem precisar de
   dependências externas (jsdom, etc.) nem de build. Serve só para os
   testes automatizados em tests/*.test.js. */
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function createClassList(el) {
  const set = new Set();
  return {
    toggle(cls, force) {
      const has = set.has(cls);
      const shouldHave = force === undefined ? !has : !!force;
      if (shouldHave) set.add(cls); else set.delete(cls);
      return shouldHave;
    },
    add(cls) { set.add(cls); },
    remove(cls) { set.delete(cls); },
    contains(cls) { return set.has(cls); },
  };
}

// Entende só seletores de atributo simples, tipo [data-friend-add] ou
// [data-id="5"] — o bastante para os closest('[data-...]') do site.
function elementMatches(el, selector) {
  const m = String(selector).match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
  if (!m) return false;
  const [, attr, expected] = m;
  const camel = attr.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  const has = attr.startsWith('data-')
    ? Object.prototype.hasOwnProperty.call(el.dataset, camel)
    : Object.prototype.hasOwnProperty.call(el.attributes, attr);
  if (!has) return false;
  if (expected === undefined) return true;
  const value = attr.startsWith('data-') ? el.dataset[camel] : el.attributes[attr];
  return value === expected;
}

function createElement(tag) {
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    _innerHTML: '',
    children: [],
    _parent: null,
    attributes: {},
    dataset: {},
    style: { _props: {}, setProperty(k, v) { this._props[k] = v; }, getPropertyValue(k) { return this._props[k] || ''; } },
    value: '',
    textContent: '',
    hidden: false,
    disabled: false,
    files: [],
    required: false,
    onclick: null, onchange: null, oninput: null, onkeydown: null, onblur: null,
    ondragover: null, ondragleave: null, ondrop: null, onsubmit: null,
    _listeners: {},
    addEventListener(type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn); },
    removeEventListener() {},
    dispatchEvent(ev) { (this._listeners[ev.type] || []).forEach(fn => fn(ev)); return true; },
    appendChild(child) { this.children.push(child); child._parent = this; return child; },
    removeChild(child) { this.children = this.children.filter(c => c !== child); return child; },
    remove() {},
    replaceWith(other) { Object.assign(this, other); },
    querySelector() { return createElement('div'); },
    querySelectorAll() { return []; },
    closest(selector) {
      let node = this;
      while (node) {
        if (elementMatches(node, selector)) return node;
        node = node._parent || null;
      }
      return null;
    },
    setAttribute(k, v) { this.attributes[k] = v; },
    getAttribute(k) { return this.attributes[k] ?? null; },
    focus() {}, select() {}, showModal() {}, close() {}, click() { if (this.onclick) this.onclick({ preventDefault() {}, target: this }); },
  };
  el.classList = createClassList(el);
  Object.defineProperty(el, 'innerHTML', {
    get() { return this._innerHTML; },
    set(v) { this._innerHTML = v; this.children = []; },
  });
  return el;
}

function createDocument() {
  const cache = new Map();
  const get = (key) => {
    if (!cache.has(key)) cache.set(key, createElement('div'));
    return cache.get(key);
  };
  const doc = {
    documentElement: createElement('html'),
    body: createElement('body'),
    createElement,
    querySelector(sel) { return get(sel); },
    querySelectorAll() { return []; },
    getElementById(id) { return get('#' + id); },
    _listeners: {},
    addEventListener(type, fn) { (doc._listeners[type] = doc._listeners[type] || []).push(fn); },
    dispatchEvent(ev) { (doc._listeners[ev.type] || []).forEach(fn => fn(ev)); return true; },
  };
  return doc;
}

function createLocalStorage() {
  const store = new Map();
  return {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); },
    clear() { store.clear(); },
  };
}

// Cria um contexto novo (como se fosse uma aba em branco) e carrega, em
// ordem, os arquivos de js/ passados em `files` — igual às tags <script>
// do index.html, compartilhando o mesmo escopo global entre eles.
function createSandbox(files = [], extraGlobals = {}) {
  const document = createDocument();
  const localStorage = createLocalStorage();
  class CustomEvent { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } }
  class EventClass { constructor(type) { this.type = type; } }
  const window = {
    document, localStorage,
    dispatchEvent() { return true; },
    addEventListener() {},
    location: { search: '', origin: 'http://localhost', pathname: '/', href: 'http://localhost/' },
    gazoStorageKey: undefined,
    gazoThemeKey: undefined,
    gazoAuth: undefined,
    ...extraGlobals.window,
  };
  const { window: _ignoredWindowProps, ...restExtraGlobals } = extraGlobals;
  const sandbox = {
    window, document, localStorage,
    CustomEvent, Event: EventClass,
    URLSearchParams,
    console,
    setTimeout, clearTimeout,
    confirm: () => true,
    ...restExtraGlobals,
  };
  const context = vm.createContext(sandbox);
  const root = path.join(__dirname, '..', '..');
  for (const file of files) {
    const code = fs.readFileSync(path.join(root, file), 'utf8');
    vm.runInContext(code, context, { filename: file });
  }
  // As variáveis dos arquivos são declaradas com let/const, então (como no
  // navegador de verdade) elas não viram propriedades de `window` sozinhas.
  // Esta "ponte" deixa os testes lerem e alterarem essas variáveis a partir
  // de fora, só isso — nada disso existe no site publicado.
  vm.runInContext(BRIDGE_NAMES.map((n) =>
    `if (typeof ${n} !== 'undefined') Object.defineProperty(globalThis, '${n}', { configurable: true, get: () => ${n}, set: (v) => { ${n} = v; } });`
  ).join('\n'), context, { filename: '(bridge)' });
  return context;
}

// Nomes conhecidos de variáveis de nível superior (let/const) dos arquivos
// de js/, para a ponte acima. Só é usada pelos testes.
const BRIDGE_NAMES = [
  'games', 'customLists', 'aboutAnswers', 'aboutQuestions',
  'rankingViewMode', 'rankingColumns', 'editMode', 'listViewMode',
  'editingId', 'draftSubs', 'mainImageData', 'mainImageFallback',
  'editingListId',
];

module.exports = { createSandbox, createElement };
