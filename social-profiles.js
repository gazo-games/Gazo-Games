/* GAZO GAMES — página completa de perfil de amigos, inspirada em plataformas de tracking gamer */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const $ = id => document.getElementById(id);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const dialog = $('friendProfileDialog');
  const questions = ['Paixão recente','Franquia favorita','Melhor trilha sonora','Protagonista favorito','Coadjuvante favorito','Antagonista favorito','Melhor história','Melhor gameplay','Não jogou, mas gostaria','Você ama, todos odeiam','Você odeia, todos amam','Melhor arte/visual','Maior surpresa','Maior decepção','Jogo da infância','Jogo relaxante','Jogo estressante','Sempre joga de novo'];
  const empty = message => '<div class="friend-empty-state"><span>✦</span><h3>'+safe(message)+'</h3></div>';
  const tier = value => value ? '<span class="tier-badge">'+safe(value)+'</span>' : '';
  const cover = (src, fallback, cls, alt) => src
    ? '<img class="'+cls+'" src="'+safe(src)+'" data-fallback="'+safe(fallback||'')+'" alt="'+safe(alt||'')+'">'
    : '<div class="cover-placeholder">CAPA NÃO<br>ADICIONADA</div>';
  const getGames = payload => Array.isArray(payload?.games) ? payload.games : [];
  const getLists = payload => Array.isArray(payload?.customLists) ? payload.customLists : [];
  const getAnswers = payload => payload?.aboutAnswers && typeof payload.aboutAnswers === 'object' ? payload.aboutAnswers : {};
  const allCandidates = games => games.flatMap(g => Array.isArray(g.subs) ? g.subs.filter(s => s.name || s.cover) : []);
  const stat = (number,label) => '<div class="profile-stat"><strong>'+number+'</strong><span>'+label+'</span></div>';
  function bindImageFallbacks(host) {
    host.querySelectorAll('img[data-fallback]').forEach(img => img.addEventListener('error', () => {
      const fallback=img.dataset.fallback;
      if(fallback && img.src!==fallback) img.src=fallback;
      else if(img.classList.contains('main-cover') || img.classList.contains('profile-feature-cover')) { const ph=document.createElement('div'); ph.className='cover-placeholder'; ph.innerHTML='CAPA NÃO<br>ADICIONADA'; img.replaceWith(ph); }
      else img.remove();
    }));
  }
  function gameCard(g,i) {
    const subs=(g.subs||[]).filter(s=>s.name||s.cover);
    const thumbs=subs.slice(0,5).map(s=>s.cover ? cover(s.cover,s.coverFallback,'sub-thumb','Capa de '+(s.name||'candidato')) : '<span class="sub-no-cover">'+safe((s.name||'J').slice(0,1).toUpperCase())+'</span>').join('');
    return '<article class="game-card friend-game-card"><div class="game-layout"><div class="rank"><span>TOP</span>'+String(i+1).padStart(2,'0')+'</div><div class="cover-wrap">'+cover(g.cover,g.coverFallback,'main-cover','Capa de '+(g.name||'jogo'))+'</div><aside class="sub-stack">'+(subs.length?'<span class="sub-side-label">CANDIDATOS</span>'+thumbs+(subs.length>5?'<span class="sub-count">+'+(subs.length-5)+'</span>':''):'<span class="sub-side-label">GAZO</span>')+'</aside></div><div class="game-title">'+safe(g.name||'Jogo sem nome')+'</div>'+tier(g.rank)+(subs.length?'<div class="sub-label">CANDIDATOS</div><div class="sub-names">'+subs.map(s=>'<span class="candidate-name">'+safe(s.name||'Jogo sem nome')+tier(s.rank)+'</span>').join('')+'</div>':'')+'</article>';
  }
  function renderOverview(ranking,lists,about) {
    const games=getGames(ranking), candidates=allCandidates(games), answers=getAnswers(about);
    const answered=questions.filter((q,i)=>String(answers[i]?.answer||'').trim()).length;
    const featured=games.slice(0,3).map((g,i)=>'<article class="profile-feature">'+cover(g.cover,g.coverFallback,'profile-feature-cover','Capa de '+(g.name||'jogo'))+'<div><small>TOP '+(i+1)+'</small><strong>'+safe(g.name||'Jogo sem nome')+'</strong>'+tier(g.rank)+'</div></article>').join('');
    const tiers=['S+','S','A+','A','B+','B','C+','C','D','E','F'].map(t=>({name:t,count:games.filter(g=>g.rank===t).length})).filter(x=>x.count);
    return '<section class="friend-view-page active" data-friend-page="overview"><div class="profile-overview-grid"><section class="profile-overview-main"><p class="eyebrow">CARTÃO DE JOGADOR</p><h2>Em destaque</h2>'+(featured||empty('Este jogador ainda não adicionou jogos ao ranking.'))+'</section><aside class="profile-overview-side"><p class="eyebrow">ESTATÍSTICAS</p><div class="profile-stats">'+stat(games.length,'jogos no ranking')+stat(candidates.length,'candidatos')+stat(lists.length,'listas')+stat(answered,'respostas no perfil')+'</div><div class="profile-tier-summary"><h3>Notas do ranking</h3>'+(tiers.length?tiers.map(t=>'<div class="tier-stat"><span>'+safe(t.name)+'</span><div><i style="width:'+Math.round(t.count/Math.max(games.length,1)*100)+'%"></i></div><b>'+t.count+'</b></div>').join(''): '<p class="profile-muted">Ainda sem notas atribuídas.</p>')+'</div></aside></div><section class="profile-overview-latest"><div class="profile-section-heading"><div><p class="eyebrow">COLEÇÃO</p><h2>Do topo do ranking</h2></div><span>'+games.length+' jogos</span></div><div class="profile-mini-games">'+games.slice(0,6).map((g,i)=>'<div class="profile-mini-game">'+cover(g.cover,g.coverFallback,'','Capa de '+(g.name||'jogo'))+'<span><b>#'+(i+1)+' '+safe(g.name||'Jogo sem nome')+'</b>'+tier(g.rank)+'</span></div>').join('')+'</div></section></section>';
  }
  function renderRanking(payload) {
    const games=getGames(payload);
    return '<section class="friend-view-page" data-friend-page="games"><div class="profile-section-heading"><div><p class="eyebrow">COLEÇÃO PESSOAL</p><h1>'+safe(payload?.title||'Meu ranking de games')+'</h1><p>Os jogos favoritos, organizados na ordem deste jogador.</p></div><span>'+games.length+' '+(games.length===1?'jogo':'jogos')+'</span></div>'+(games.length?'<section class="games-grid">'+games.map(gameCard).join('')+'</section>':empty('Este ranking ainda está vazio.'))+'</section>';
  }
  function renderLists(payload) {
    const lists=getLists(payload);
    const cards=lists.map((list,index)=>'<article class="custom-list-card friend-custom-list"><div class="custom-list-head"><span class="friend-list-index">'+String(index+1).padStart(2,'0')+'</span><h2>'+safe(list.title||'Lista sem nome')+'</h2></div>'+(list.sections||[]).map(sec=>'<section class="list-section"><h3>'+safe(sec.title||'Itens')+' <span>'+(sec.items||[]).length+'</span></h3><div class="list-items">'+(sec.items||[]).map(item=>'<div class="list-item">'+(item.cover?cover(item.cover,item.coverFallback,'','Capa de '+(item.name||'item')):'<div class="list-item-placeholder">＋</div>')+'<strong>'+safe(item.name||'Item')+'</strong>'+tier(item.rank)+(item.tag?'<span class="custom-tag">'+safe(item.tag)+'</span>':'')+'</div>').join('')+'</div></section>').join('')+'</article>').join('');
    return '<section class="friend-view-page" data-friend-page="lists"><div class="profile-section-heading"><div><p class="eyebrow">COLEÇÕES PERSONALIZADAS</p><h1>Listas</h1><p>Organizações e seleções criadas por este jogador.</p></div><span>'+lists.length+' '+(lists.length===1?'lista':'listas')+'</span></div><div class="custom-lists">'+(cards||empty('Este jogador ainda não criou listas.'))+'</div></section>';
  }
  function renderAbout(payload) {
    const answers=getAnswers(payload);
    const cards=questions.map((q,i)=>({q,v:answers[i]||{}})).filter(x=>String(x.v.answer||'').trim()||x.v.image).map(x=>'<article class="about-card"><h3>'+safe(x.q)+'</h3><p class="friend-about-answer">'+safe(x.v.answer||'')+'</p>'+(x.v.image?'<img class="about-image" src="'+safe(x.v.image)+'" alt="Imagem de '+safe(x.q)+'">':'')+'</article>').join('');
    return '<section class="friend-view-page" data-friend-page="about"><div class="profile-section-heading"><div><p class="eyebrow">IDENTIDADE GAMER</p><h1>Sobre</h1><p>Um pouco mais sobre os gostos deste jogador.</p></div></div><div class="about-grid">'+(cards||empty('Este jogador ainda não respondeu às perguntas do perfil.'))+'</div></section>';
  }
  function setTab(tab,host) {
    host.querySelectorAll('[data-friend-tab]').forEach(b=>b.classList.toggle('active',b.dataset.friendTab===tab));
    host.querySelectorAll('[data-friend-page]').forEach(p=>p.classList.toggle('active',p.dataset.friendPage===tab));
  }
  async function openProfile(id) {
    $('friendProfileName').textContent='Carregando perfil...';
    $('friendProfileUsername').textContent='';$('friendProfileBio').textContent='';
    $('friendProfileContent').innerHTML='<p class="profile-loading">Carregando coleção do jogador...</p>';
    $('friendProfileBannerImage').hidden=true;
    const oldAvatar=$('friendProfileAvatar');oldAvatar.textContent='…';oldAvatar.removeAttribute('src');
    dialog.showModal();
    try {
      const {data:{user}}=await client.auth.getUser();
      if(!user) throw new Error('Entre novamente para ver perfis.');
      const {data:profile,error:profileError}=await client.from('profiles').select('id,username,display_name,avatar_url,banner_url,bio').eq('id',id).single();
      if(profileError) throw profileError;
      $('friendProfileName').textContent=profile.display_name||profile.username||'Jogador';
      $('friendProfileUsername').textContent=profile.username?'@'+profile.username:'';
      $('friendProfileBio').textContent=profile.bio||'';
      if(profile.avatar_url) oldAvatar.outerHTML='<img id="friendProfileAvatar" class="friend-profile-avatar" src="'+safe(profile.avatar_url)+'" alt="">';
      else oldAvatar.textContent=(profile.display_name||profile.username||'?').slice(0,1).toUpperCase();
      if(profile.banner_url){$('friendProfileBannerImage').src=profile.banner_url;$('friendProfileBannerImage').hidden=false;}
      const {data:rows,error}=await client.from('user_content').select('content_type,payload,visibility').eq('user_id',id);
      if(error) throw error;
      const content=Object.fromEntries((rows||[]).map(r=>[r.content_type,r.payload||{}]));
      if(!rows?.length){$('friendProfileContent').innerHTML=empty('Este jogador ainda não compartilhou o conteúdo com amigos.');return;}
      const ranking=content.ranking||{},lists=content.lists||{},about=content.about||{};
      const host=$('friendProfileContent');
      host.innerHTML='<nav class="friend-profile-tabs" aria-label="Seções do perfil"><button type="button" class="tab-btn active" data-friend-tab="overview">Visão geral</button><button type="button" class="tab-btn" data-friend-tab="games">Jogos</button><button type="button" class="tab-btn" data-friend-tab="lists">Listas</button><button type="button" class="tab-btn" data-friend-tab="about">Sobre</button></nav><div class="friend-profile-pages">'+renderOverview(ranking,lists,about)+renderRanking(ranking)+renderLists(lists)+renderAbout(about)+'</div>';
      host.querySelectorAll('[data-friend-tab]').forEach(btn=>btn.addEventListener('click',()=>setTab(btn.dataset.friendTab,host)));
      bindImageFallbacks(host);
      setTab('overview',host);
      dialog.style.setProperty('--red',ranking.theme||'#e44747');
    } catch(error) {
      $('friendProfileContent').innerHTML=empty(error.message||'Não foi possível carregar este perfil.');
    }
  }
  document.addEventListener('click',e=>{const btn=e.target.closest('[data-view-profile]');if(btn){e.preventDefault();openProfile(btn.dataset.viewProfile);}});
  $('closeFriendProfile').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
})();