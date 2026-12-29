/* GAZO GAMES — sistema de amizades: pesquisa de jogadores, pedidos
   pendentes e lista de amigos. */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const $f = id => document.getElementById(id);
  const state = { user: null, busy: false };
  const avatar = (profile) => profile.avatar_url ? `<img class="friend-avatar" src="${esc(profile.avatar_url)}" alt="">` : `<span class="friend-avatar friend-avatar-fallback">${esc((profile.display_name||profile.username||'?').slice(0,1).toUpperCase())}</span>`;
  const personName = p => esc(p.display_name || p.username || 'Jogador');
  const personMeta = p => p.username ? `@${esc(p.username)}` : 'Usuário GAZO';
  const setStatus = (message, error=false) => { const el=$f('friendSearchStatus'); if(el){el.textContent=message;el.classList.toggle('is-error',error);} };
  const empty = msg => `<p class="friend-empty">${msg}</p>`;

  async function loadFriendData() {
    const {data:{user}} = await client.auth.getUser();
    if (!user) return;
    state.user=user;
    const {data: rows, error} = await client.from('friendships').select('id,requester_id,addressee_id,status,created_at').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`).order('created_at',{ascending:false});
    if(error) throw error;
    const records=rows||[];
    const ids=[...new Set(records.flatMap(r=>[r.requester_id,r.addressee_id]).filter(id=>id!==user.id))];
    let people=[];
    if(ids.length){const result=await client.from('profiles').select('id,username,display_name,avatar_url,bio').in('id',ids);if(result.error)throw result.error;people=result.data||[];}
    const byId=new Map(people.map(p=>[p.id,p]));
    const incoming=records.filter(r=>r.status==='pending'&&r.addressee_id===user.id);
    const outgoing=records.filter(r=>r.status==='pending'&&r.requester_id===user.id);
    const friends=records.filter(r=>r.status==='accepted');
    $f('incomingCount').textContent=incoming.length;$f('outgoingCount').textContent=outgoing.length;$f('friendsCount').textContent=friends.length;
    $f('incomingRequests').innerHTML=incoming.length?incoming.map(r=>{const p=byId.get(r.requester_id)||{};return `<article class="friend-row">${avatar(p)}<div class="friend-person"><strong>${personName(p)}</strong><small>${personMeta(p)}</small></div><div class="friend-actions"><button class="btn btn-primary btn-small" data-friend-action="accept" data-id="${r.id}">Aceitar</button><button class="btn btn-ghost btn-small" data-friend-action="decline" data-id="${r.id}">Recusar</button></div></article>`}).join(''):empty('Nenhuma solicitação recebida.');
    $f('outgoingRequests').innerHTML=outgoing.length?outgoing.map(r=>{const p=byId.get(r.addressee_id)||{};return `<article class="friend-row">${avatar(p)}<div class="friend-person"><strong>${personName(p)}</strong><small>${personMeta(p)}</small></div><span class="friend-pending">Pendente</span></article>`}).join(''):empty('Nenhuma solicitação enviada.');
    $f('friendsList').innerHTML=friends.length?friends.map(r=>{const id=r.requester_id===user.id?r.addressee_id:r.requester_id,p=byId.get(id)||{};return `<article class="friend-row">${avatar(p)}<div class="friend-person"><strong>${personName(p)}</strong><small>${personMeta(p)}</small></div><div class="friend-actions"><button class="btn btn-ghost btn-small" data-view-profile="${id}">Ver perfil</button><button class="btn btn-ghost btn-small" data-friend-action="remove" data-id="${r.id}">Remover</button></div></article>`}).join(''):empty('Você ainda não adicionou amigos.');
  }

  async function searchPeople() {
    const q=$f('friendSearchInput').value.trim().replace(/^@/,'');
    $f('friendSearchResults').innerHTML='';
    if(q.length<2){setStatus('Digite pelo menos 2 caracteres para pesquisar.',true);return;}
    const button=$f('friendSearchBtn');button.disabled=true;setStatus('Procurando jogadores...');
    try {
      const {data:{user}}=await client.auth.getUser();if(!user)throw new Error('Entre na sua conta para procurar amigos.');
      const [byUsername,byDisplay]=await Promise.all([
        client.from('profiles').select('id,username,display_name,avatar_url,bio').ilike('username',`%${q}%`).neq('id',user.id).limit(15),
        client.from('profiles').select('id,username,display_name,avatar_url,bio').ilike('display_name',`%${q}%`).neq('id',user.id).limit(15)
      ]);
      if(byUsername.error)throw byUsername.error;if(byDisplay.error)throw byDisplay.error;
      const people=[...new Map([...(byUsername.data||[]),...(byDisplay.data||[])].map(p=>[p.id,p])).values()].slice(0,15);
      if(!people.length){setStatus('Nenhum jogador encontrado. Confira a escrita do nome.');return;}
      const {data:rels,error:relError}=await client.from('friendships').select('requester_id,addressee_id,status').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
      if(relError)throw relError;
      const relByOther=new Map((rels||[]).map(r=>[r.requester_id===user.id?r.addressee_id:r.requester_id,r]));
      $f('friendSearchResults').innerHTML=people.map(p=>{const rel=relByOther.get(p.id);let action='';
        if(rel?.status==='accepted') action='<span class="friend-state">Amigos</span>';
        else if(rel?.status==='pending'&&rel.requester_id===user.id) action='<span class="friend-state">Solicitação enviada</span>';
        else if(rel?.status==='pending') action='<span class="friend-state">Enviou uma solicitação</span>';
        else action=`<button class="btn btn-primary btn-small" data-friend-add="${p.id}">＋ Adicionar amigo</button>`;
        return `<article class="friend-row search-person">${avatar(p)}<div class="friend-person"><strong>${personName(p)}</strong><small>${personMeta(p)}</small>${p.bio?`<small class="friend-bio">${esc(p.bio)}</small>`:''}</div><div class="friend-actions"><button class="btn btn-ghost btn-small" data-view-profile="${p.id}">Ver perfil</button>${action}</div></article>`;
      }).join('');
      setStatus(`${people.length} jogador(es) encontrado(s).`);
    } catch(error){setStatus(error.message||'Não foi possível pesquisar.',true);}
    finally{button.disabled=false;}
  }

  $f('friendSearchBtn').addEventListener('click',searchPeople);
  $f('friendSearchInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchPeople();}});
  $f('friendSearchResults').addEventListener('click',async e=>{
    const btn=e.target.closest('[data-friend-add]');if(!btn)return;
    btn.disabled=true;
    try{
      const {data:{user}}=await client.auth.getUser();if(!user)throw new Error('Sua sessão expirou. Entre novamente.');
      const target=btn.dataset.friendAdd;
      if(target===user.id)throw new Error('Você não pode adicionar a si mesmo.');
      const {data:existing,error:checkError}=await client.from('friendships').select('id,status').or(`and(requester_id.eq.${user.id},addressee_id.eq.${target}),and(requester_id.eq.${target},addressee_id.eq.${user.id})`).limit(1);
      if(checkError)throw checkError;
      if(existing?.[0]?.status==='accepted')throw new Error('Vocês já são amigos.');
      if(existing?.[0]?.status==='pending')throw new Error('Já existe uma solicitação entre vocês.');
      if(existing?.[0]?.status==='declined'){const {error}=await client.from('friendships').delete().eq('id',existing[0].id);if(error)throw error;}
      const {error}=await client.from('friendships').insert({requester_id:user.id,addressee_id:target,status:'pending'});if(error)throw error;
      btn.replaceWith(Object.assign(document.createElement('span'),{className:'friend-state',textContent:'Solicitação enviada'}));
      setStatus('Solicitação de amizade enviada!');await loadFriendData();
    }catch(error){setStatus(error.message||'Não foi possível enviar a solicitação.',true);btn.disabled=false;}
  });
  document.querySelectorAll('#incomingRequests,#friendsList').forEach(host=>host.addEventListener('click',async e=>{
    const btn=e.target.closest('[data-friend-action]');if(!btn)return;
    const action=btn.dataset.friendAction;btn.disabled=true;
    try{
      let result;
      if(action==='accept'||action==='decline') result=await client.from('friendships').update({status:action==='accept'?'accepted':'declined',updated_at:new Date().toISOString()}).eq('id',btn.dataset.id).eq('status','pending');
      else if(action==='remove') {if(!confirm('Remover esta amizade?')){btn.disabled=false;return;}result=await client.from('friendships').delete().eq('id',btn.dataset.id);}
      if(result?.error)throw result.error;
      await loadFriendData();
    }catch(error){showToast(error.message||'Não foi possível atualizar a amizade.');btn.disabled=false;}
  }));
  document.querySelector('[data-tab="friends"]')?.addEventListener('click',()=>loadFriendData().catch(e=>setStatus(e.message,true)));
  client.auth.onAuthStateChange((event,session)=>{if(session?.user)loadFriendData().catch(()=>{});});
})();
