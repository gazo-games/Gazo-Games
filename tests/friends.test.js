const test = require('node:test');
const assert = require('node:assert/strict');
const { createSandbox, createElement } = require('./helpers/dom-stub');

function sandboxWithFriends(client) {
  return createSandbox(['js/utils.js', 'js/friends.js'], { window: { gazoAuth: client } });
}

test('não deixa pedir amizade para si mesmo', async () => {
  const myId = 'me-123';
  const calls = { insert: 0 };
  const client = {
    auth: {
      getUser: async () => ({ data: { user: { id: myId } } }),
      onAuthStateChange() {},
    },
    from() {
      calls.insert++;
      return { select() { return this; }, or() { return this; }, limit() { return Promise.resolve({ data: [], error: null }); }, insert() { return Promise.resolve({ error: null }); } };
    },
  };
  const ctx = sandboxWithFriends(client);

  const button = createElement('button');
  button.dataset.friendAdd = myId;

  let message = '';
  const statusEl = ctx.document.getElementById('friendSearchStatus');
  Object.defineProperty(statusEl, 'textContent', { get() { return message; }, set(v) { message = v; } });

  ctx.document.getElementById('friendSearchResults').dispatchEvent({ type: 'click', target: button });
  await new Promise((resolve) => setTimeout(resolve, 20));

  assert.match(message, /não pode adicionar a si mesmo/i);
  assert.equal(calls.insert, 0, 'não deveria nem chegar a consultar/gravar no banco');
  assert.equal(button.disabled, false, 'o botão deve voltar a ficar clicável depois do aviso');
});

test('pedido de amizade para outra pessoa segue em frente normalmente', async () => {
  const myId = 'me-123', otherId = 'outra-pessoa-456';
  let inserted = null;
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: myId } } }), onAuthStateChange() {} },
    from(table) {
      if (table === 'friendships') {
        return {
          select() { return this; }, or() { return this; },
          limit() { return Promise.resolve({ data: [], error: null }); },
          insert(row) { inserted = row; return Promise.resolve({ error: null }); },
        };
      }
      return { select() { return this; } };
    },
  };
  const ctx = sandboxWithFriends(client);

  const button = createElement('button');
  button.dataset.friendAdd = otherId;

  ctx.document.getElementById('friendSearchResults').dispatchEvent({ type: 'click', target: button });
  await new Promise((resolve) => setTimeout(resolve, 20));

  assert.ok(inserted, 'deveria ter inserido um pedido de amizade');
  assert.equal(inserted.requester_id, myId);
  assert.equal(inserted.addressee_id, otherId);
  assert.equal(inserted.status, 'pending');
});
