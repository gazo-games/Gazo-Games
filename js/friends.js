/* GAZO GAMES — aba Amigos: busca de pessoas e pedidos de amizade. */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const $f = (id) => document.getElementById(id);
  const resultsEl = $f('friendSearchResults'), listEl = $f('friendsList'), statusEl = $f('friendSearchStatus');
  let searchTimer = null, currentUser = null;

  const avatar = (p) => p.avatar_url ? `<img class="friend-avatar" src="${esc(p.avatar_url)}" alt="">` : `<div class="friend-avatar friend-avatar-fallback">${esc((p.display_name || p.username || '?').slice(0, 1).toUpperCase())}</div>`;
  const personMeta = (p) => p.username ? `@${esc(p.username)}` : 'Usuário GAZO';

  async function loadFriendData() {
    const { data: { user } } = await client.auth.getUser();
    if (!user) return;
    currentUser = user;
    const { data, error } = await client.from('friendships').select('id, status, requester_id, addressee_id, requester:profiles!friendships_requester_id_fkey(id, username, display_name, avatar_url), addressee:profiles!friendships_addressee_id_fkey(id, username, display_name, avatar_url)').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
    if (error) { listEl.innerHTML = '<p class="friend-empty">Não foi possível carregar seus amigos.</p>'; return; }
    renderFriendsList(data || []);
  }

  function renderFriendsList(rows) {
    listEl.innerHTML = '';
    if (!rows.length) { listEl.innerHTML = '<p class="friend-empty">Você ainda não tem amigos ou pedidos. Use a busca acima para encontrar pessoas.</p>'; return; }
    const accepted = rows.filter(r => r.status === 'accepted');
    const incoming = rows.filter(r => r.status === 'pending' && r.addressee_id === currentUser.id);
    const outgoing = rows.filter(r => r.status === 'pending' && r.requester_id === currentUser.id);
    if (incoming.length) {
      const section = document.createElement('div'); section.className = 'friend-section';
      section.innerHTML = '<h3>Pedidos recebidos</h3>';
      incoming.forEach(r => {
        const p = r.requester;
        const row = document.createElement('div'); row.className = 'friend-row';
        row.innerHTML = `${avatar(p)}<div class="friend-info"><strong>${esc(p.display_name || p.username || 'Jogador')}</strong><small>${personMeta(p)}</small></div><div class="friend-actions"><button class="btn btn-ghost" data-accept="${esc(r.id)}">Aceitar</button><button class="btn btn-ghost" data-decline="${esc(r.id)}">Recusar</button></div>`;
        section.appendChild(row);
      });
      listEl.appendChild(section);
    }
    if (accepted.length) {
      const section = document.createElement('div'); section.className = 'friend-section';
      section.innerHTML = '<h3>Seus amigos</h3>';
      accepted.forEach(r => {
        const p = r.requester_id === currentUser.id ? r.addressee : r.requester;
        const row = document.createElement('div'); row.className = 'friend-row';
        row.innerHTML = `${avatar(p)}<div class="friend-info"><strong>${esc(p.display_name || p.username || 'Jogador')}</strong><small>${personMeta(p)}</small></div><div class="friend-actions">${p.username ? `<a class="btn btn-ghost" href="?perfil=${encodeURIComponent(p.username)}">Ver perfil</a>` : ''}<button class="btn btn-ghost" data-remove="${esc(r.id)}">Remover</button></div>`;
        section.appendChild(row);
      });
      listEl.appendChild(section);
    }
    if (outgoing.length) {
      const section = document.createElement('div'); section.className = 'friend-section';
      section.innerHTML = '<h3>Pedidos enviados</h3>';
      outgoing.forEach(r => {
        const p = r.addressee;
        const row = document.createElement('div'); row.className = 'friend-row';
        row.innerHTML = `${avatar(p)}<div class="friend-info"><strong>${esc(p.display_name || p.username || 'Jogador')}</strong><small>${personMeta(p)}</small></div><div class="friend-actions"><button class="btn btn-ghost" data-cancel="${esc(r.id)}">Cancelar</button></div>`;
        section.appendChild(row);
      });
      listEl.appendChild(section);
    }
  }

  async function searchPeople(query) {
    if (!query) { resultsEl.innerHTML = ''; statusEl.textContent = ''; return; }
    statusEl.textContent = 'Pesquisando...';
    const { data, error } = await client.from('profiles').select('id, username, display_name, avatar_url, bio').ilike('username', `%${query}%`).limit(10);
    if (error) { statusEl.textContent = 'Não foi possível pesquisar agora.'; return; }
    const people = (data || []).filter(p => p.id !== currentUser?.id);
    if (!people.length) { statusEl.textContent = 'Nenhum jogador encontrado com esse nome.'; resultsEl.innerHTML = ''; return; }
    statusEl.textContent = '';
    resultsEl.innerHTML = '';
    people.forEach(p => {
      const row = document.createElement('div'); row.className = 'friend-row';
      row.innerHTML = `${avatar(p)}<div class="friend-info"><strong>${esc(p.display_name || p.username || 'Jogador')}</strong><small>${personMeta(p)}</small>${p.bio ? `<small class="friend-bio">${esc(p.bio)}</small>` : ''}</div><div class="friend-actions"><button class="btn btn-ghost" data-friend-add="${esc(p.id)}">Adicionar</button></div>`;
      resultsEl.appendChild(row);
    });
  }

  $f('friendSearchInput')?.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    const value = e.target.value.trim();
    searchTimer = setTimeout(() => searchPeople(value), 350);
  });

  document.addEventListener('click', async (e) => {
    const add = e.target.closest('[data-friend-add]');
    const accept = e.target.closest('[data-accept]');
    const decline = e.target.closest('[data-decline]');
    const cancel = e.target.closest('[data-cancel]');
    const remove = e.target.closest('[data-remove]');
    if (add) {
      const { data: { user } } = await client.auth.getUser();
      if (!user) return;
      const target = add.dataset.friendAdd;
      try {
        if (target === user.id) throw new Error('Você não pode adicionar a si mesmo.');
        const { error } = await client.from('friendships').insert({ requester_id: user.id, addressee_id: target, status: 'pending' });
        if (error) throw error;
        showToast('Pedido de amizade enviado!');
        add.disabled = true; add.textContent = 'Enviado';
      } catch (err) { showToast(err.message?.includes('duplicate') ? 'Vocês já têm um pedido ou amizade.' : (err.message || 'Não foi possível enviar o pedido.')); }
      return;
    }
    if (accept) { await client.from('friendships').update({ status: 'accepted' }).eq('id', accept.dataset.accept); loadFriendData(); return; }
    if (decline) { await client.from('friendships').delete().eq('id', decline.dataset.decline); loadFriendData(); return; }
    if (cancel) { await client.from('friendships').delete().eq('id', cancel.dataset.cancel); loadFriendData(); return; }
    if (remove) { if (confirm('Remover este amigo?')) { await client.from('friendships').delete().eq('id', remove.dataset.remove); loadFriendData(); } return; }
  });

  document.querySelectorAll('[data-tab="friends"]').forEach(btn => btn.addEventListener('click', loadFriendData));
  client.auth.onAuthStateChange((event) => { if (event === 'SIGNED_IN') loadFriendData(); });
})();
