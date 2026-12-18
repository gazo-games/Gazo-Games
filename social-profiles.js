/* GAZO GAMES — visualização somente leitura dos perfis de amigos */
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const $ = id => document.getElementById(id);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const dialog = $('friendProfileDialog');
  const empty = message => '<p class="friend-empty">'+safe(message)+'</p>';
  const section = (title, body) => '<section class="friend-profile-section"><h3>'+safe(title)+'</h3>'+body+'</section>';
  const tier = value => value ? '<small>Nota: '+safe(value)+'</small>' : '';
  async function openProfile(id) {
    $('friendProfileName').textContent='Carregando perfil...';
    $('friendProfileUsername').textContent='';
    $('friendProfileBio').textContent='';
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
      if(profile.avatar_url){avatar.outerHTML='<img id="friendProfileAvatar" class="friend-profile-avatar" src="'+safe(profile.avatar_url)+'" alt="">';}
      else avatar.outerHTML='<div id="friendProfileAvatar" class="friend-profile-avatar">'+safe((profile.display_name||profile.username||'?').slice(0,1).toUpperCase())+'</div>';
      if(profile.banner_url){$('friendProfileBannerImage').src=profile.banner_url;$('friendProfileBannerImage').hidden=false;}
      const {data:rows,error}=await client.from('user_content').select('content_type,payload,visibility').eq('user_id',id);
      if(error) throw error;
      if(!rows?.length){$('friendProfileContent').innerHTML=empty('Este jogador ainda não compartilhou o ranking, as listas ou as respostas com amigos.');return;}
      const content=Object.fromEntries(rows.map(r=>[r.content_type,r.payload||{}]));
      let out='';
      if(content.ranking){
        const games=Array.isArray(content.ranking.games)?content.ranking.games:[];
        const cards=games.map((g,i)=>'<div class="friend-profile-item"><strong>#'+(i+1)+' '+safe(g.name||'Jogo')+'</strong>'+tier(g.rank)+'</div>').join('');
        out+=section('Ranking de jogos',cards?'<div class="friend-profile-grid">'+cards+'</div>':empty('Ranking vazio.'));
      }
      if(content.lists){
        const lists=Array.isArray(content.lists.customLists)?content.lists.customLists:[];
        out+=section('Listas',lists.length?lists.map(list=>'<div class="friend-profile-list"><h4>'+safe(list.title||'Lista')+'</h4>'+((list.sections||[]).map(sec=>'<p><strong>'+safe(sec.title||'Itens')+':</strong> '+safe((sec.items||[]).map(item=>item.name).filter(Boolean).join(', '))+'</p>').join(''))+'</div>').join(''):empty('Nenhuma lista criada.'));
      }
      if(content.about){
        const answers=content.about.aboutAnswers||{};
        const qa=Object.entries(answers).filter(([,v])=>v&&(v.answer||v.image)).map(([i,v])=>'<div class="friend-profile-item"><strong>'+safe(['Paixão recente','Franquia favorita','Melhor trilha sonora','Protagonista favorito','Coadjuvante favorito','Antagonista favorito','Melhor história','Melhor gameplay','Não jogou, mas gostaria','Você ama, todos odeiam','Você odeia, todos amam','Melhor arte/visual','Maior surpresa','Maior decepção','Jogo da infância','Jogo relaxante','Jogo estressante','Sempre joga de novo'][Number(i)]||'Resposta')+'</strong><small>'+safe(v.answer||'')+'</small></div>').join('');
        out+=section('Sobre você',qa?'<div class="friend-profile-grid">'+qa+'</div>':empty('Nenhuma resposta adicionada.'));
      }
      $('friendProfileContent').innerHTML=out||empty('Nenhum conteúdo compartilhado.');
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
