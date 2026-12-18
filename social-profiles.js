/* GAZO GAMES — perfil completo de amigos em modo somente leitura */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const $ = id => document.getElementById(id);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const dialog = $('friendProfileDialog');
  const questions = ['Paixão recente','Franquia favorita','Melhor trilha sonora','Protagonista favorito','Coadjuvante favorito','Antagonista favorito','Melhor história','Melhor gameplay','Não jogou, mas gostaria','Você ama, todos odeiam','Você odeia, todos amam','Melhor arte/visual','Maior surpresa','Maior decepção','Jogo da infância','Jogo relaxante','Jogo estressante','Sempre joga de novo'];
  const empty = message => '<div class="empty-state show"><h2>'+safe(message)+'</h2></div>';
  const tier = value => value ? '<span class="tier-badge">'+safe(value)+'</span>' : '';
  const image = (src, fallback, cls, alt) => src
    ? '<img class="'+cls+'" src="'+safe(src)+'" data-fallback="'+safe(fallback||'')+'" alt="'+safe(alt||'')+'">'
    : '<div class="cover-placeholder">CAPA NÃO<br>ADICIONADA</div>';
  function bindImageFallbacks(host) {
    host.querySelectorAll('img[data-fallback]').forEach(img => img.addEventListener('error', () => {
      const fallback=img.dataset.fallback;
      if(fallback && img.src!==fallback) img.src=fallback;
      else if(img.classList.contains('main-cover')) { const ph=document.createElement('div'); ph.className='cover-placeholder'; ph.innerHTML='CAPA NÃO<br>ADICIONADA'; img.replaceWith(ph); }
      else if(img.classList.contains('sub-thumb')) { const ph=document.createElement('div'); ph.className='sub-no-cover'; ph.textContent='JOGO'; img.replaceWith(ph); }
      else img.remove();
    }));
  }
  function renderRanking(payload) {
    const games=Array.isArray(payload?.games)?payload.games:[];
    const cards=games.map((g,i)=>{
      const subs=(g.subs||[]).filter(s=>s.name||s.cover);
      const subVisuals=subs.slice(0,4).map(s=>s.cover
        ? image(s.cover,s.coverFallback,'sub-thumb','Capa de '+(s.name||'Candidato'))
        : '<div class="sub-no-cover">'+safe((s.name||'Candidato').slice(0,2).toUpperCase())+'</div>').join('');
      const candidateNames=subs.map(s=>'<span class="candidate-name">'+safe(s.name||'Jogo sem nome')+tier(s.rank||'')+'</span>').join('');
      return '<article class="game-card"><div class="game-layout"><div class="rank"><span>TOP</span>'+String(i+1).padStart(2,'0')+'</div><div class="cover-wrap">'+image(g.cover,g.coverFallback,'main-cover','Capa de '+(g.name||'Jogo'))+'</div>'+(subs.length?'<aside class="sub-stack"><span class="sub-side-label">CANDIDATOS</span>'+subVisuals+(subs.length>4?'<span class="sub-count">+'+(subs.length-4)+'</span>':'')+'</aside>':'<aside class="sub-stack sub-stack-empty"></aside>')+'</div><div class="game-title">'+safe(g.name||'Jogo sem nome')+'</div>'+tier(g.rank||'')+(subs.length?'<div class="sub-label">CANDIDATOS</div><div class="sub-names">'+candidateNames+'</div>':'')+'</article>';
    }).join('');
    return '<section class="friend-view-page active" data-friend-page="ranking"><section class="intro"><div><p class="eyebrow">SUA COLEÇÃO • SUAS REGRAS</p><h1>'+safe(payload?.title||'Meu ranking de games')+'</h1><p class="subtitle">Ranking de jogos</p></div></section><section class="toolbar"><span>'+games.length+' '+(games.length===1?'jogo':'jogos')+' no ranking</span><span class="hint">Visualização somente leitura</span></section>'+(cards?'<section class="games-grid">'+cards+'</section>':empty('Este ranking ainda está vazio.'))+'</section>';
  }
  function renderLists(payload) {
    const lists=Array.isArray(payload?.customLists)?payload.customLists:[];
    const cards=lists.map(list=>'<article class="custom-list-card"><div class="custom-list-head"><h2>'+safe(list.title||'Lista sem nome')+'</h2></div>'+(list.sections||[]).map(sec=>'<section class="list-section"><h3>'+safe(sec.title||'Itens')+'</h3><div class="list-items">'+(sec.items||[]).map(item=>'<div class="list-item">'+(item.cover?image(item.cover,item.coverFallback,'','Imagem de '+(item.name||'item')):'<div class="list-item-placeholder">＋</div>')+'<strong>'+safe(item.name||'Item')+'</strong>'+tier(item.rank||'')+(item.tag?'<span class="custom-tag">'+safe(item.tag)+'</span>':'')+'</div>').join('')+'</div></section>').join('')+'</article>').join('');
    return '<section class="friend-view-page" data-friend-page="lists"><div class="page-heading"><p class="eyebrow">SUA CRIATIVIDADE • SUAS REGRAS</p><h1>SUAS LISTAS</h1><p>Listas criadas por este jogador.</p></div><div class="custom-lists">'+(cards||empty('Este jogador ainda não criou listas.'))+'</div></section>';
  }
  function renderAbout(payload) {
    const answers=payload?.aboutAnswers||{};
    const cards=questions.map((q,i)=>{const v=answers[i]||{};return '<article class="about-card"><h3>'+safe(q)+'</h3><p class="friend-about-answer">'+safe(v.answer||'Não respondido')+'</p>'+(v.image?'<img class="about-image" src="'+safe(v.image)+'" alt="Imagem de '+safe(q)+'">':'')+'</article>';}).join('');
    return '<section class="friend-view-page" data-friend-page="about"><div class="about-hero"><p class="eyebrow">SEU PERFIL GAMER</p><h1>SOBRE VOCÊ</h1><p>Respostas deste jogador.</p></div><div class="about-grid">'+cards+'</div></section>';
  }
  function setTab(tab, host) {
    host.querySelectorAll('[data-friend-tab]').forEach(b=>b.classList.toggle('active',b.dataset.friendTab===tab));
    host.querySelectorAll('[data-friend-page]').forEach(p=>p.classList.toggle('active',p.dataset.friendPage===tab));
  }
  async function openProfile(id) {
    $('friendProfileName').textContent='Carregando perfil...';
    $('friendProfileUsername').textContent=''; $('friendProfileBio').textContent='';
    $('friendProfileContent').innerHTML='<p>Carregando conteúdo...</p>';
    $('friendProfileBannerImage').hidden=true;
    $('friendProfileAvatar').outerHTML='<div id="friendProfileAvatar" class="friend-profile-avatar">…</div>';
    dialog.showModal();
    try {
      const {data:{user}}=await client.auth.getUser();
      if(!user) throw new Error('Entre novamente para ver perfis.');
      const {data:profile,error:profileError}=await client.from('profiles').select('id,username,display_name,avatar_url,banner_url,bio').eq('id',id).single();
      if(profileError) throw profileError;
      $('friendProfileName').textContent=profile.display_name||profile.username||'Jogador';
      $('friendProfileUsername').textContent=profile.username?'@'+profile.username:'';
      $('friendProfileBio').textContent=profile.bio||'';
      const avatar=$('friendProfileAvatar');
      if(profile.avatar_url) avatar.outerHTML='<img id="friendProfileAvatar" class="friend-profile-avatar" src="'+safe(profile.avatar_url)+'" alt="">';
      else avatar.outerHTML='<div id="friendProfileAvatar" class="friend-profile-avatar">'+safe((profile.display_name||profile.username||'?').slice(0,1).toUpperCase())+'</div>';
      if(profile.banner_url){$('friendProfileBannerImage').src=profile.banner_url;$('friendProfileBannerImage').hidden=false;}
      const {data:rows,error}=await client.from('user_content').select('content_type,payload,visibility').eq('user_id',id);
      if(error) throw error;
      const content=Object.fromEntries((rows||[]).map(r=>[r.content_type,r.payload||{}]));
      if(!rows?.length){
        $('friendProfileContent').innerHTML=empty('Este jogador ainda não compartilhou o conteúdo com amigos.');
        return;
      }
      const host=$('friendProfileContent');
      host.innerHTML='<nav class="friend-profile-tabs" aria-label="Seções do perfil"><button type="button" class="tab-btn active" data-friend-tab="ranking">Ranking de Jogos</button><button type="button" class="tab-btn" data-friend-tab="lists">Listas</button><button type="button" class="tab-btn" data-friend-tab="about">Sobre Você</button></nav><div class="friend-profile-pages">'+renderRanking(content.ranking)+renderLists(content.lists)+renderAbout(content.about)+'</div>';
      host.querySelectorAll('[data-friend-tab]').forEach(btn=>btn.addEventListener('click',()=>setTab(btn.dataset.friendTab,host)));
      bindImageFallbacks(host);
      setTab('ranking',host);
      dialog.style.setProperty('--red', content.ranking?.theme || '#e44747');
    } catch(error) {
      $('friendProfileContent').innerHTML=empty(error.message||'Não foi possível carregar este perfil.');
    }
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-view-profile]');
    if(btn){e.preventDefault();openProfile(btn.dataset.viewProfile);}
  });
  $('closeFriendProfile').addEventListener('click',()=>dialog.close());
})();
