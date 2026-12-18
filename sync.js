/* GAZO GAMES — sincronização privada por conta */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const nativeSetItem = Storage.prototype.setItem;
  let applyingCloud = false;
  let saveTimer = null;
  let lastUserId = null;

  const readLocal = () => {
    try { return JSON.parse(localStorage.getItem(window.gazoStorageKey || 'gameRankingData') || '{}'); }
    catch { return {}; }
  };
  const writeLocal = value => {
    applyingCloud = true;
    try { nativeSetItem.call(localStorage, window.gazoStorageKey || 'gameRankingData', JSON.stringify(value)); }
    finally { applyingCloud = false; }
  };
  const toast = message => {
    const el = document.getElementById('toast');
    if (el) { el.textContent = message; el.classList.add('show'); }
  };

  async function pushCloud(userId) {
    if (!userId || applyingCloud || userId !== lastUserId) return;
    const local = readLocal();
    const { data: profile, error: profileError } = await client.from('profiles').select('share_content').eq('id', userId).maybeSingle();
    if (profileError || !profile) {
      console.error('GAZO profile sharing:', profileError);
      toast('Não foi possível verificar sua permissão de compartilhamento.');
      return;
    }
    const visibility = profile.share_content ? 'friends' : 'private';
    const rows = [
      { user_id: userId, content_type: 'ranking', payload: { title: local.title || 'Meu ranking de games', games: Array.isArray(local.games) ? local.games : [], theme: local.theme || localStorage.getItem(window.gazoThemeKey || 'gazoTheme') || '#e44747' }, visibility },
      { user_id: userId, content_type: 'lists', payload: { customLists: Array.isArray(local.customLists) ? local.customLists : [] }, visibility },
      { user_id: userId, content_type: 'about', payload: { aboutAnswers: local.aboutAnswers && typeof local.aboutAnswers === 'object' ? local.aboutAnswers : {} }, visibility }
    ];
    const serialized = JSON.stringify(rows);
    if (serialized.length > 1200000) {
      toast('Sincronização pausada: suas imagens deixam os dados grandes demais. Faça um backup e avise o suporte.');
      return;
    }
    const { error } = await client.from('user_content').upsert(rows, { onConflict: 'user_id,content_type' });
    if (error) {
      console.error('GAZO sync:', error);
      toast('Não foi possível sincronizar agora: ' + error.message);
    }
  }

  async function pullCloud(user) {
    const { data, error } = await client.from('user_content')
      .select('content_type,payload,visibility')
      .eq('user_id', user.id);
    if (error) throw error;
    const local = readLocal();
    if (!data || data.length === 0) {
      lastUserId = user.id;
      await pushCloud(user.id); // Migra os dados que já existirem neste navegador.
      return local;
    }
    const merged = { ...local };
    for (const row of data) {
      if (row.content_type === 'ranking') {
        if (typeof row.payload?.title === 'string') merged.title = row.payload.title;
        if (Array.isArray(row.payload?.games)) merged.games = row.payload.games;
      }
      if (row.content_type === 'lists' && Array.isArray(row.payload?.customLists)) merged.customLists = row.payload.customLists;
      if (row.content_type === 'about' && row.payload?.aboutAnswers && typeof row.payload.aboutAnswers === 'object') merged.aboutAnswers = row.payload.aboutAnswers;
    }
    writeLocal(merged);
    lastUserId = user.id;
    await pushCloud(user.id); // Reaplica a visibilidade correta e mantém o conteúdo atualizado.
    return merged;
  }

  const originalLoad = window.load;
  window.load = async function () {
    const { data: { user } } = await client.auth.getUser();
    if (!user) { lastUserId = null; return originalLoad(); }
    try {
      await pullCloud(user);
      originalLoad();
    } catch (error) {
      console.error('GAZO cloud load:', error);
      originalLoad();
      toast('Não foi possível carregar a nuvem. Seus dados locais foram mantidos.');
    }
  };

  Storage.prototype.setItem = function (key, value) {
    nativeSetItem.call(this, key, value);
    if (this !== localStorage || applyingCloud || !window.gazoStorageKey || key !== window.gazoStorageKey) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const { data: { user } } = await client.auth.getUser();
      if (user) { lastUserId = user.id; await pushCloud(user.id); }
    }, 900);
  };

  window.addEventListener('gazo:sharing-changed', async () => {
    const { data: { user } } = await client.auth.getUser();
    if (user) { lastUserId = user.id; await pushCloud(user.id); }
  });

  // Ao voltar para a aba, busca alterações feitas em outro dispositivo.
  window.addEventListener('focus', async () => {
    const { data: { user } } = await client.auth.getUser();
    if (!user || user.id !== lastUserId) return;
    try {
      await pullCloud(user);
      if (typeof window.render === 'function') window.render();
      if (typeof window.renderLists === 'function') window.renderLists();
      if (typeof window.renderAbout === 'function') window.renderAbout();
    } catch (error) { console.error('GAZO refresh:', error); }
  });
})();