/* GAZO GAMES — sincronização privada por conta */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const nativeSetItem = Storage.prototype.setItem;
  let applyingCloud = false;
  let saveTimer = null;
  let lastUserId = null;
  // Serializa envios para impedir que gravações concorrentes sobrescrevam uma versão mais nova do ranking.
  let pushQueue = Promise.resolve();
  const queuePushCloud = userId => {
    pushQueue = pushQueue.catch(() => {}).then(() => pushCloudNow(userId));
    return pushQueue;
  };
  // Imagens já enviadas nesta sessão: evita reenviar a mesma a cada salvamento.
  const uploads = new Map(), uploadedUrls = new Map();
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

  // Converte capas coladas/selecionadas como data URI em arquivos no Storage.
  // O banco recebe apenas URLs leves, nunca megabytes de base64 dentro do JSON.
  async function externalizeEmbeddedImages(value, userId) {
    if (typeof value === 'string' && /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(value)) {
      const key = userId + '|' + value;
      if (!uploads.has(key)) uploads.set(key, uploadImage(value, userId).then(
        url => { uploadedUrls.set(key, url); return url; },
        error => { uploads.delete(key); throw error; }
      ));
      return uploads.get(key);
    }
    if (Array.isArray(value)) return Promise.all(value.map(item => externalizeEmbeddedImages(item, userId)));
    if (value && typeof value === 'object') {
      const entries = await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await externalizeEmbeddedImages(item, userId)]));
      return Object.fromEntries(entries);
    }
    return value;
  }

  // Troca, de uma só vez, as imagens já enviadas pelos seus endereços.
  const applyUploaded = (value, userId) => {
    if (typeof value === 'string') return uploadedUrls.get(userId + '|' + value) || value;
    if (Array.isArray(value)) return value.map(item => applyUploaded(item, userId));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, applyUploaded(item, userId)]));
    return value;
  };

  async function uploadImage(value, userId) {
      const response = await fetch(value);
      const blob = await response.blob();
      const mime = blob.type || 'image/jpeg';
      const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : mime.includes('gif') ? 'gif' : 'jpg';
      const path = userId + '/synced-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9) + '.' + ext;
      const { data, error } = await client.storage.from('game-covers').upload(path, blob, { contentType: mime, cacheControl: '31536000', upsert: false });
      if (error || !data?.path) throw new Error('Não consegui guardar uma das imagens na nuvem: ' + (error?.message || 'falha no envio'));
      const { data: publicData } = client.storage.from('game-covers').getPublicUrl(data.path);
      if (!publicData?.publicUrl) throw new Error('A imagem foi enviada, mas não consegui gerar seu endereço.');
      return publicData.publicUrl;
  }

  async function pushCloudNow(userId) {
    if (!userId || applyingCloud || userId !== lastUserId) return;
    let local;
    try {
      await externalizeEmbeddedImages(readLocal(), userId);
      // Relê depois do envio, para não apagar o que mudou enquanto as imagens subiam.
      const latest = readLocal();
      local = applyUploaded(latest, userId);
      if (JSON.stringify(local) !== JSON.stringify(latest)) {
        writeLocal(local);
        toast('Capas otimizadas e guardadas na nuvem.');
      }
    } catch (imageError) {
      console.error('GAZO image sync:', imageError);
      toast(imageError.message || 'Não foi possível guardar as capas. Mantive os dados atuais.');
      return;
    }
    // Ranking, Listas e Sobre Você fazem parte da página pública do jogador.
    const visibilityFor = () => 'public';
    const rows = [
      { user_id: userId, content_type: 'ranking', payload: { title: local.title || 'Meu ranking de games', games: Array.isArray(local.games) ? local.games : [], theme: local.theme || localStorage.getItem(window.gazoThemeKey || 'gazoTheme') || '#e44747', rankingViewMode: local.rankingViewMode === 'compact' ? 'compact' : 'detailed', rankingColumns: [4,5,6,8,10].includes(Number(local.rankingColumns)) ? Number(local.rankingColumns) : 8 }, visibility: visibilityFor('ranking') },
      { user_id: userId, content_type: 'lists', payload: { customLists: Array.isArray(local.customLists) ? local.customLists : [] }, visibility: visibilityFor('lists') },
      { user_id: userId, content_type: 'about', payload: { aboutAnswers: local.aboutAnswers && typeof local.aboutAnswers === 'object' ? local.aboutAnswers : {}, aboutQuestions: Array.isArray(local.aboutQuestions) ? local.aboutQuestions : [] }, visibility: visibilityFor('about') }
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
      await queuePushCloud(user.id); // Migra os dados que já existirem neste navegador.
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
      await queuePushCloud(user.id);
      return local;
    }
    const merged = { ...local };
    for (const row of data) {
      if (row.content_type === 'ranking') {
        if (typeof row.payload?.title === 'string') merged.title = row.payload.title;
        if (Array.isArray(row.payload?.games)) merged.games = row.payload.games;
        if (row.payload?.rankingViewMode === 'compact' || row.payload?.rankingViewMode === 'detailed') merged.rankingViewMode = row.payload.rankingViewMode;
        if ([4,5,6,8,10].includes(Number(row.payload?.rankingColumns))) merged.rankingColumns = Number(row.payload.rankingColumns);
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
      if (user) { lastUserId = user.id; await queuePushCloud(user.id); }
    }, 900);
  };

  // O evento explícito garante o envio depois que o salvamento local termina.
  let explicitSaveTimer = null;
  window.addEventListener('gazo:local-save', () => {
    clearTimeout(explicitSaveTimer);
    explicitSaveTimer = setTimeout(async () => {
      const { data: { user } } = await client.auth.getUser();
      if (user) { lastUserId = user.id; await queuePushCloud(user.id); }
    }, 500);
  });

  window.addEventListener('gazo:sharing-changed', async () => {
    const { data: { user } } = await client.auth.getUser();
    if (user) { lastUserId = user.id; await queuePushCloud(user.id); }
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