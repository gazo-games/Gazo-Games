/* GAZO GAMES — sincronização privada por conta */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const nativeSetItem = Storage.prototype.setItem;
  let applyingCloud = false;
  let saveTimer = null;
  let lastUserId = null;
  const revisionKey = userId => `gazo-sync-revision-${userId}`;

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
    // Ao desligar o compartilhamento, torna privado tudo o que já está na nuvem,
    // inclusive as áreas que abaixo não forem reenviadas.
    if (visibility === 'private') {
      const { error: privacyError } = await client.from('user_content')
        .update({ visibility })
        .eq('user_id', userId)
        .neq('visibility', 'private');
      if (privacyError) {
        console.error('GAZO privacy:', privacyError);
        toast('Não foi possível tornar seu conteúdo privado. Tente salvar o perfil novamente.');
      }
    }
    const rows = [
      { user_id: userId, content_type: 'ranking', payload: { title: local.title || 'Meu ranking de games', games: Array.isArray(local.games) ? local.games : [], theme: local.theme || localStorage.getItem(window.gazoThemeKey || 'gazoTheme') || '#e44747' }, visibility },
      { user_id: userId, content_type: 'lists', payload: { customLists: Array.isArray(local.customLists) ? local.customLists : [] }, visibility },
      { user_id: userId, content_type: 'about', payload: { aboutAnswers: local.aboutAnswers && typeof local.aboutAnswers === 'object' ? local.aboutAnswers : {}, aboutQuestions: Array.isArray(local.aboutQuestions) ? local.aboutQuestions : [] }, visibility }
    ];
    // Salva cada área separadamente: uma imagem grande em "Sobre Você"
    // não pode impedir que Ranking e Listas sejam sincronizados.
    let newestServerRevision = 0;
    for (const row of rows) {
      const serialized = JSON.stringify(row);
      if (serialized.length > 8000000) {
        toast('A área ' + row.content_type + ' passou de 8 MB e não foi sincronizada. Reduza as imagens dessa área.');
        continue;
      }
      // Nunca permite que um navegador sem dados apague uma área já preenchida na nuvem.
      // Isso protege especialmente quando outro dispositivo ainda está carregando o armazenamento local.
      if (row.content_type === 'lists' || row.content_type === 'about') {
        const { data: current, error: readError } = await client.from('user_content')
          .select('payload')
          .eq('user_id', userId)
          .eq('content_type', row.content_type)
          .maybeSingle();
        if (readError) {
          console.error('GAZO sync preflight (' + row.content_type + '):', readError);
          toast('Não foi possível confirmar os dados de ' + row.content_type + '. Mantive a nuvem protegida.');
          continue;
        }
        const outgoingEmpty = row.content_type === 'lists'
          ? !row.payload.customLists.length
          : !Object.keys(row.payload.aboutAnswers).length;
        const cloudPayload = current?.payload || {};
        const cloudHasData = row.content_type === 'lists'
          ? Array.isArray(cloudPayload.customLists) && cloudPayload.customLists.length > 0
          : cloudPayload.aboutAnswers && Object.keys(cloudPayload.aboutAnswers).length > 0;
        if (outgoingEmpty && cloudHasData) {
          console.warn('GAZO sync: envio vazio bloqueado para ' + row.content_type);
          toast('Protegi seus dados de ' + row.content_type + ' que já estavam na nuvem.');
          continue;
        }
      }
      const { data, error } = await client.from('user_content')
        .upsert(row, { onConflict: 'user_id,content_type' })
        .select('content_type,updated_at')
        .single();
      if (error || !data) {
        console.error('GAZO sync (' + row.content_type + '):', error);
        toast('Falha ao salvar ' + row.content_type + ' na nuvem: ' + (error?.message || 'nenhuma linha foi confirmada.'));
      } else if (data.updated_at) {
        newestServerRevision = Math.max(newestServerRevision, Date.parse(data.updated_at) || 0);
      }
    }
    if (newestServerRevision) nativeSetItem.call(localStorage, revisionKey(userId), String(newestServerRevision));
  }

  async function pullCloud(user) {
    const { data, error } = await client.from('user_content')
      .select('content_type,payload,visibility,updated_at')
      .eq('user_id', user.id);
    if (error) throw error;
    const local = readLocal();
    if (!data || data.length === 0) {
      lastUserId = user.id;
      await pushCloud(user.id); // Migra os dados que já existirem neste navegador.
      return local;
    }
    const remoteRevision = Math.max(...data.map(row => Date.parse(row.updated_at || '') || 0));
    const localRevision = Number(localStorage.getItem(revisionKey(user.id)) || 0);
    const remoteLists = data.find(row => row.content_type === 'lists')?.payload?.customLists;
    const remoteAbout = data.find(row => row.content_type === 'about')?.payload?.aboutAnswers;
    const hasLocalListsMissingInCloud = Array.isArray(local.customLists) && local.customLists.length > 0 && (!Array.isArray(remoteLists) || remoteLists.length === 0);
    const hasLocalAboutMissingInCloud = local.aboutAnswers && Object.keys(local.aboutAnswers).length > 0 && (!remoteAbout || Object.keys(remoteAbout).length === 0);
    const hasLegacyLocalData = hasLocalListsMissingInCloud || hasLocalAboutMissingInCloud;
    // Preserva alterações locais ainda não sincronizadas, inclusive dados antigos
    // de aparelhos que ainda não tinham marcador de revisão.
    if ((localRevision > remoteRevision) || hasLegacyLocalData) {
      lastUserId = user.id;
      await pushCloud(user.id);
      return local;
    }
    const merged = { ...local };
    for (const row of data) {
      if (row.content_type === 'ranking') {
        if (typeof row.payload?.title === 'string') merged.title = row.payload.title;
        if (Array.isArray(row.payload?.games)) merged.games = row.payload.games;
      }
      if (row.content_type === 'lists' && Array.isArray(row.payload?.customLists)) merged.customLists = row.payload.customLists;
      if (row.content_type === 'about' && row.payload?.aboutAnswers && typeof row.payload.aboutAnswers === 'object') { merged.aboutAnswers = row.payload.aboutAnswers; if (Array.isArray(row.payload.aboutQuestions) && row.payload.aboutQuestions.length) merged.aboutQuestions = row.payload.aboutQuestions; }
    }
    writeLocal(merged);
    if (remoteRevision) nativeSetItem.call(localStorage, revisionKey(user.id), String(remoteRevision));
    lastUserId = user.id;
    // Não reenvia os três blocos à nuvem em toda abertura do site.
    // O envio continua ocorrendo quando há dados locais novos ou mudança de compartilhamento.
    return merged;
  }

  const originalLoad = window.load;
  window.load = async function () {
    // Mostra imediatamente o que já está salvo neste aparelho.
    // A consulta à nuvem acontece em segundo plano e atualiza a tela quando terminar.
    originalLoad();
    try {
      const { data: { user }, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!user) { lastUserId = null; return; }
      await pullCloud(user);
      originalLoad();
    } catch (error) {
      console.error('GAZO cloud load:', error);
      toast('Não foi possível atualizar a nuvem. Seus dados locais foram mantidos.');
    }
  };

  Storage.prototype.setItem = function (key, value) {
    nativeSetItem.call(this, key, value);
    if (this !== localStorage || applyingCloud || !window.gazoStorageKey || key !== window.gazoStorageKey) return;
    const currentUserId = lastUserId;
    if (currentUserId) nativeSetItem.call(localStorage, revisionKey(currentUserId), String(Date.now()));
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const { data: { user } } = await client.auth.getUser();
      if (user) { lastUserId = user.id; await pushCloud(user.id); }
    }, 900);
  };

  // O evento explícito garante o envio depois que o salvamento local termina.
  let explicitSaveTimer = null;
  window.addEventListener('gazo:local-save', () => {
    clearTimeout(explicitSaveTimer);
    explicitSaveTimer = setTimeout(async () => {
      const { data: { user } } = await client.auth.getUser();
      if (user) { lastUserId = user.id; await pushCloud(user.id); }
    }, 500);
  });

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