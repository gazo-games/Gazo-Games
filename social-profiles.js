/* GAZO GAMES — página completa de perfil de amigos, inspirada em plataformas de tracking gamer */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const $ = id => document.getElementById(id);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const dialog = $('friendProfileDialog');
  const questions = ['Paixão recente','Franquia favorita','Melhor trilha sonora','Protagonista favorito','Coadjuvante favorito','Antagonista favorito','Melhor história','Melhor gameplay','Não jogou, mas gostaria','Você ama, todos odeiam','Você odeia, todos amam','Melhor arte/visual','Maior surpresa','Maior decepção','Jogo da infância','Jogo relaxante','Jogo estressante','Sempre joga de novo'];
  const empty = message => '<div class="friend-empty-state"><span>✦</span><h3>'+safe(message)+'</h3></div>';
  const tier = value => { const classes = {'S+':'tier-Splus','S':'tier-S','A+':'tier-Aplus','A':'tier-A','B+':'tier-Bplus','B':'tier-B','C+':'tier-Cplus','C':'tier-C','D':'tier-D','E':'tier-E','F':'tier-F','N':'tier-N'}; return value ? '<span class="tier-badge '+(classes[value]||'')+'">'+safe(value)+'</span>' : ''; };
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
    const candidates=subs.length ? '<section class="friend-candidates"><div class="friend-candidates-heading"><span>'+safe(g.subsLabel||'Candidatos')+'</span><b>'+subs.length+'</b></div><div class="friend-candidate-grid">'+subs.map(s=>'<article class="friend-candidate-card"><div class="friend-candidate-info"><strong>'+safe(s.name||'Jogo sem nome')+'</strong>'+tier(s.rank)+'</div>'+(s.cover?cover(s.cover,s.coverFallback,'friend-candidate-cover','Capa de '+(s.name||'candidato')):'<div class="friend-candidate-placeholder">'+safe((s.name||'J').slice(0,1).toUpperCase())+'</div>')+'</article>').join('')+'</div></section>' : '';
    return '<article class="game-card friend-game-card"><div class="game-layout"><div class="rank"><span>TOP</span>'+String(i+1).padStart(2,'0')+'</div><div class="cover-wrap">'+cover(g.cover,g.coverFallback,'main-cover','Capa de '+(g.name||'jogo'))+tier(g.rank)+'</div></div><div class="game-title">'+safe(g.name||'Jogo sem nome')+'</div>'+candidates+'</article>';
  }
  function renderOverview(ranking,lists,about) {
    const games=getGames(ranking), candidates=allCandidates(games), answers=getAnswers(about);
    const answered=questions.filter((q,i)=>String(answers[i]?.answer||'').trim()).length;
    const tiers=['S+','S','A+','A','B+','B','C+','C','D','E','F','N'].map(t=>({name:t,count:games.filter(g=>g.rank===t).length})).filter(x=>x.count);
    return '<section class="friend-view-page active" data-friend-page="overview"><aside class="profile-overview-side profile-overview-stats-only"><p class="eyebrow">ESTATÍSTICAS</p><div class="profile-stats">'+stat(games.length,'jogos no ranking')+stat(candidates.length,'candidatos')+stat(lists.length,'listas')+stat(answered,'respostas no perfil')+'</div><div class="profile-tier-summary"><h3>Notas do ranking</h3>'+(tiers.length?tiers.map(t=>'<div class="tier-stat"><span>'+safe(t.name)+'</span><div><i style="width:'+Math.round(t.count/Math.max(games.length,1)*100)+'%"></i></div><b>'+t.count+'</b></div>').join(''): '<p class="profile-muted">Ainda sem notas atribuídas.</p>')+'</div></aside></section>';
  }
  function renderRanking(payload) {
    const games=getGames(payload);
    const cards=games.map((g,i)=>{
      const subs=(g.subs||[]).filter(s=>s.name||s.cover);
      const visuals=subs.slice(0,4).map(s=>s.cover?'<img class="sub-thumb" src="'+safe(s.cover)+'" data-fallback="'+safe(s.coverFallback||'')+'" title="'+safe(s.name||'Candidato')+'" alt="Capa de '+safe(s.name||'Candidato')+'">':'<div class="sub-no-cover" title="'+safe(s.name||'Candidato')+'">'+safe((s.name||'Candidato').slice(0,2).toUpperCase())+'</div>').join('');
      const compactNames=subs.map(s=>{const words=String(s.name||'').trim().split(/[^a-zA-Z0-9À-ÿ]+/g).filter(Boolean),nums=words.filter(w=>/^[0-9]+$/.test(w)).join(''),meaningful=words.filter(w=>!/^[0-9]+$/.test(w)&&!['the','of','and','a','an','da','de','do','dos','das'].includes(w.toLowerCase())),abbr=(meaningful.length<=1?(meaningful[0]||words[0]||'—').slice(0,8):meaningful.slice(0,4).map(w=>Array.from(w)[0]).join('')).toUpperCase()+nums;return '<div class="compact-candidate" title="'+safe(s.name||'Jogo sem nome')+'">'+(s.cover?'<img class="sub-thumb" src="'+safe(s.cover)+'" data-fallback="'+safe(s.coverFallback||'')+'" alt="Capa de '+safe(s.name||'Candidato')+'">':'<div class="sub-no-cover">'+safe(abbr)+'</div>')+'<span class="compact-candidate-meta"><span class="compact-candidate-name">'+safe(abbr)+'</span>'+(s.rank?'<span class="compact-candidate-rank">'+tier(s.rank)+'</span>':'')+'</span></div>';}).join('');
      const names=subs.map(s=>'<span class="candidate-name">'+safe(s.name||'Jogo sem nome')+tier(s.rank)+'</span>').join('');
      const heading='<div class="main-game-heading"><div class="game-title">'+safe(g.name||'Jogo sem nome')+'</div>'+tier(g.rank)+'</div>';
      const layout='<div class="game-layout"><div class="rank"><span>TOP</span>'+String(i+1).padStart(2,'0')+'</div>'+heading+'<div class="cover-wrap">'+(g.cover?cover(g.cover,g.coverFallback,'main-cover','Capa de '+(g.name||'jogo')):'<div class="cover-placeholder">CAPA NÃO<br>ADICIONADA</div>')+'</div>'+(subs.length?'<aside class="sub-stack"><span class="sub-side-label">'+safe(g.subsLabel||'Candidatos')+'</span><div class="compact-candidates">'+compactNames+'</div><div class="detailed-sub-visuals">'+visuals+(subs.length>4?'<span class="sub-count">+'+(subs.length-4)+'</span>':'')+'</div></aside>':'<aside class="sub-stack sub-stack-empty"></aside>')+'</div>';
      return '<article class="game-card public-game-card">'+layout+'<div class="game-title public-detailed-title">'+safe(g.name||'Jogo sem nome')+'</div>'+tier(g.rank)+(subs.length?'<div class="sub-label">'+safe(g.subsLabel||'Candidatos')+'</div><div class="sub-names">'+names+'</div>':'')+'</article>';
    }).join('');
    const columns=[2,4,5,6,7,8,9,10].includes(Number(payload?.rankingColumns))?Number(payload.rankingColumns):2;
    return '<section class="friend-view-page public-games-page active" data-friend-page="games" style="--compact-columns:'+columns+'"><div class="public-games-heading"><div><p class="eyebrow">RANKING DE JOGOS</p><h1>'+safe(payload?.title||'Meu ranking de games')+'</h1><p>Jogos organizados na ordem deste jogador.</p></div><div class="public-ranking-tools"><span>'+games.length+' '+(games.length===1?'jogo':'jogos')+'</span><label>Jogos por linha <select data-public-columns aria-label="Quantidade de jogos por linha"><option value="2"'+(columns===2?' selected':'')+'>2</option><option value="4"'+(columns===4?' selected':'')+'>4</option><option value="5"'+(columns===5?' selected':'')+'>5</option><option value="6"'+(columns===6?' selected':'')+'>6</option><option value="7"'+(columns===7?' selected':'')+'>7</option><option value="8"'+(columns===8?' selected':'')+'>8</option><option value="9"'+(columns===9?' selected':'')+'>9</option><option value="10"'+(columns===10?' selected':'')+'>10</option></select></label><button type="button" class="public-compact-toggle" data-public-compact>Ver formato compacto</button></div></div>'+(games.length?'<section class="games-grid">'+cards+'</section>':empty('Este ranking ainda está vazio.'))+'</section>';
  }
  function renderLists(payload) {
    const lists=getLists(payload);
    const cards=lists.map((list,index)=>'<article class="custom-list-card friend-custom-list"><div class="custom-list-head"><span class="friend-list-index">'+String(index+1).padStart(2,'0')+'</span><h2>'+safe(list.title||'Lista sem nome')+'</h2></div>'+(list.sections||[]).map(sec=>'<section class="list-section"><h3>'+safe(sec.title||'Itens')+' <span>'+(sec.items||[]).length+'</span></h3><div class="list-items">'+(sec.items||[]).map(item=>'<div class="list-item">'+(item.cover?cover(item.cover,item.coverFallback,'','Capa de '+(item.name||'item')):'<div class="list-item-placeholder">＋</div>')+'<strong>'+safe(item.name||'Item')+'</strong>'+tier(item.rank)+(item.tag?'<span class="custom-tag">'+safe(item.tag)+'</span>':'')+'</div>').join('')+'</div></section>').join('')+'</article>').join('');
    return '<section class="friend-view-page" data-friend-page="lists"><div class="profile-section-heading"><div><p class="eyebrow">COLEÇÕES PERSONALIZADAS</p><h1>Listas</h1><p>Organizações e seleções criadas por este jogador.</p></div><span>'+lists.length+' '+(lists.length===1?'lista':'listas')+'</span></div><div class="custom-lists">'+(cards||empty('Este jogador ainda não criou listas.'))+'</div></section>';
  }
  function renderAbout(payload) {
    const answers=getAnswers(payload);
    const profileQuestions=Array.isArray(payload?.aboutQuestions)&&payload.aboutQuestions.length?payload.aboutQuestions:questions;
    const cards=profileQuestions.map((q,i)=>({q,v:answers[i]||{}})).filter(x=>String(x.v.answer||'').trim()||x.v.image).map(x=>'<article class="about-card"><h3>'+safe(x.q)+'</h3><p class="friend-about-answer">'+safe(x.v.answer||'')+'</p>'+(x.v.image?'<img class="about-image" src="'+safe(x.v.image)+'" alt="Imagem de '+safe(x.q)+'">':'')+'</article>').join('');
    return '<section class="friend-view-page" data-friend-page="about"><div class="profile-section-heading"><div><p class="eyebrow">IDENTIDADE GAMER</p><h1>Sobre Você</h1><p>Um pouco mais sobre os gostos deste jogador.</p></div></div><div class="about-grid">'+(cards||empty('Este jogador ainda não respondeu às perguntas do perfil.'))+'</div></section>';
  }
  function setTab(tab,host) {
    host.querySelectorAll('[data-friend-tab]').forEach(b=>b.classList.toggle('active',b.dataset.friendTab===tab));
    host.querySelectorAll('[data-friend-page]').forEach(p=>p.classList.toggle('active',p.dataset.friendPage===tab));
  }
  async function openProfile(id, publicMode = false) {
    $('friendProfileName').textContent='Carregando perfil...';
    $('friendProfileUsername').textContent='';$('friendProfileBio').textContent='';
    $('friendProfileContent').innerHTML='<p class="profile-loading">Carregando coleção do jogador...</p>';
    $('friendProfileBannerImage').hidden=true;
    const oldAvatar=$('friendProfileAvatar');oldAvatar.textContent='…';oldAvatar.removeAttribute('src');
    dialog.showModal();
    try {
      const {data:{user}}=await client.auth.getUser();
      if(!user && !publicMode) throw new Error('Entre novamente para ver perfis.');
      let profileQuery=client.from('profiles').select('id,username,display_name,avatar_url,banner_url,bio');
      profileQuery=profileQuery.eq(publicMode?'username':'id',id);
      const {data:profile,error:profileError}=await profileQuery.maybeSingle();
      if(profileError) throw profileError;
      if(!profile) throw new Error('Não encontramos essa página de jogos. Confira o nome de usuário no link.');
      $('friendProfileName').textContent=profile.display_name||profile.username||'Jogador';
      $('friendProfileUsername').textContent=profile.username?'@'+profile.username:'';
      $('friendProfileBio').textContent=profile.bio||'';
      if(profile.avatar_url) oldAvatar.outerHTML='<img id="friendProfileAvatar" class="friend-profile-avatar" src="'+safe(profile.avatar_url)+'" alt="">';
      else oldAvatar.textContent=(profile.display_name||profile.username||'?').slice(0,1).toUpperCase();
      if(profile.banner_url){$('friendProfileBannerImage').src=profile.banner_url;$('friendProfileBannerImage').hidden=false;}
      const {data:rows,error}=await client.from('user_content').select('content_type,payload,visibility').eq('user_id',profile.id).in('content_type',['ranking','lists','about']).eq('visibility','public');
      if(error) throw error;
      const content=Object.fromEntries((rows||[]).map(r=>[r.content_type,r.payload||{}]));
      if(!rows?.length){$('friendProfileContent').innerHTML=empty('Este jogador ainda não publicou conteúdo.');return;}
      const ranking=content.ranking||{},lists=content.lists||{},about=content.about||{};
      const host=$('friendProfileContent');
      const firstTab=publicMode?'games':'overview';
      host.innerHTML='<nav class="friend-profile-tabs" aria-label="Seções do perfil">'+(publicMode?'':'<button type="button" class="tab-btn" data-friend-tab="overview">Visão geral</button>')+'<button type="button" class="tab-btn" data-friend-tab="games">Ranking de Jogos</button><button type="button" class="tab-btn" data-friend-tab="lists">Listas</button><button type="button" class="tab-btn" data-friend-tab="about">Sobre Você</button></nav><div class="friend-profile-pages">'+(publicMode?'':renderOverview(ranking,lists,about))+renderRanking(ranking)+renderLists(lists)+renderAbout(about)+'</div>';
      host.querySelectorAll('[data-friend-tab]').forEach(btn=>btn.addEventListener('click',()=>setTab(btn.dataset.friendTab,host)));
      if(publicMode){
         const rankingPage=host.querySelector('[data-friend-page="games"]');
         const compactButton=rankingPage?.querySelector('[data-public-compact]');
         const columnsSelect=rankingPage?.querySelector('[data-public-columns]');
         compactButton?.addEventListener('click',()=>{
           const cardsGrid=rankingPage.querySelector('.games-grid');
           if(!cardsGrid)return;
           const compact=cardsGrid.classList.toggle('is-compact');
           compactButton.textContent=compact?'Ver formato normal':'Ver formato compacto';
           compactButton.setAttribute('aria-pressed',String(compact));
         });
         columnsSelect?.addEventListener('change',()=>rankingPage.style.setProperty('--compact-columns',String([2,4,5,6,7,8,9,10].includes(Number(columnsSelect.value))?Number(columnsSelect.value):2)));
       }
       setTab(firstTab,host);
      bindImageFallbacks(host);
      dialog.style.setProperty('--red',/^#[0-9a-f]{6}$/i.test(ranking.theme)?ranking.theme:'#e44747');
    } catch(error) {
      $('friendProfileName').textContent='Perfil indisponível';
      $('friendProfileContent').innerHTML=empty(error.message||'Não foi possível carregar este perfil.');
    }
  }
  document.addEventListener('click',e=>{const btn=e.target.closest('[data-view-profile]');if(btn){e.preventDefault();openProfile(btn.dataset.viewProfile);}});
  $('closeFriendProfile').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog && !window.gazoPublicProfileRoute)dialog.close();});
  const publicParams=new URLSearchParams(window.location.search);
  const publicUsername=publicParams.get('jogos') || publicParams.get('perfil');
  if(publicUsername){
    document.body.classList.add('public-profile-mode');
    $('closeFriendProfile').hidden=true;
    dialog.addEventListener('cancel',e=>e.preventDefault());
    openProfile(publicUsername,true);
  }
})();