/* GAZO GAMES — Catálogo Amplo: busca automática de jogos (Steam, com reserva na
   Wikipédia), usada no ranking principal, nos candidatos e nas listas. */
const catalogRequests=new Map();
let mainSearchTimer=null;

async function searchCatalog(query=$('#catalogQuery').value.trim(), subIndex=null, listTarget=null){
  query=String(query||'').trim();
  const key=listTarget?`list-${listTarget}`:(subIndex===null?'main':`sub-${subIndex}`);
  const status=listTarget?$(`[data-list-status="${listTarget}"]`):(subIndex===null?$('#catalogStatus'):$(`[data-sub-status="${subIndex}"]`));
  const results=listTarget?$(`[data-list-results="${listTarget}"]`):(subIndex===null?$('#catalogResults'):$(`[data-sub-results="${subIndex}"]`));
  if(!status||!results)return;
  if(!query){status.textContent='Digite o nome de um jogo para pesquisar.';results.innerHTML='';return}
  const request=(catalogRequests.get(key)||0)+1;catalogRequests.set(key,request);
  status.textContent='Pesquisando somente jogos...';results.innerHTML='';
  let found=[];
  try{
    // Steam Store Search: retorna produtos do tipo jogo, evitando resultados de pessoas.
    const steamUrl='https://store.steampowered.com/api/storesearch/?term='+encodeURIComponent(query)+'&cc=br&l=portuguese';
    const response=await fetch('https://proxy.cors.dev/'+steamUrl,{credentials:'omit'});
    if(!response.ok)throw new Error('Steam indisponível');
    const data=await response.json();
    found=(data.items||[]).filter(item=>item.type==='app'&&typeof item.name==='string'&&item.name&&Number.isSafeInteger(item.id)&&item.id>0).slice(0,8).map(item=>({
      name:item.name,
      image:`https://cdn.akamai.steamstatic.com/steam/apps/${item.id}/library_600x900.jpg`,
      fallback:`https://cdn.akamai.steamstatic.com/steam/apps/${item.id}/header.jpg`,
      source:'Steam'
    }));
  }catch(steamError){found=[]}
  if(!found.length){
    // Fallback restrito a páginas identificadas como jogos na Wikipédia; nunca mostra biografias genéricas.
    try{
      const wikiUrl='https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent(query+' (video game)')+'&gsrnamespace=0&gsrlimit=10&prop=pageimages%7Cdescription&pithumbsize=420&format=json&origin=*';
      const response=await fetch(wikiUrl);if(!response.ok)throw new Error('Wikipédia indisponível');
      const data=await response.json();
      found=Object.values(data.query?.pages||{}).sort((a,b)=>(a.index||0)-(b.index||0))
        .filter(page=>/video game|game series|game franchise|computer game/i.test((page.description||'')+' '+page.title))
        .slice(0,8).map(page=>({name:page.title.replace(/\s*\(video game\)\s*/i,'').trim(),image:page.thumbnail?.source||null,fallback:null,source:'Wikipédia'}));
    }catch(wikiError){found=[]}
  }
  if(catalogRequests.get(key)!==request)return;
  if(!found.length){status.textContent='Nenhum jogo encontrado com imagem confiável. Tente outro nome ou envie a capa manualmente.';return}
  status.textContent=`${found.length} jogo(s) encontrado(s). Selecione o correto.`;
  found.forEach(game=>{
    const btn=document.createElement('button');btn.type='button';btn.className='catalog-result';
    const image=game.image;
    btn.innerHTML=`${image?`<img src="${esc(image)}" data-fallback="${esc(game.fallback||'')}" alt="Capa de ${esc(game.name)}">`:'<span class="catalog-no-image"></span>'}<span class="catalog-result-copy"><strong>${esc(game.name)}</strong><small>${esc(game.source)} · Jogo</small></span>`;
    const resultImg=btn.querySelector('img[data-fallback]');if(resultImg)resultImg.addEventListener('error',()=>{const fallback=resultImg.dataset.fallback;if(fallback&&resultImg.src!==fallback){resultImg.src=fallback}else resultImg.remove()});
    btn.addEventListener('click',()=>{
      if(listTarget){
        const row=document.querySelector(`[data-list-item-id="${listTarget}"]`);
        if(!row)return;
        row.querySelector('.item-name').value=game.name;
        row.querySelector('.item-cover').value=image||'';
        row.querySelector('.item-cover-fallback').value=game.fallback||'';
        status.textContent=`“${game.name}” selecionado. Você ainda pode editar o nome e escolher uma imagem manual.`;
        results.innerHTML='';
        return;
      }
      if(subIndex!==null){
        draftSubs[subIndex]={...draftSubs[subIndex],name:game.name,cover:image||draftSubs[subIndex].cover||null,coverFallback:game.fallback||null,coverFile:image?null:draftSubs[subIndex].coverFile};
        renderSubs();showToast(`“${game.name}” adicionado aos Candidatos.`);return;
      }
      if(editingId){
        $('#gameName').value=game.name;if(image)$('#gameCover').value='';mainImageData=image||mainImageData;mainImageFallback=game.fallback||null;
        $('#mainPreview').textContent=image?'Arte do jogo selecionada.':'Este resultado não possui imagem; você pode enviar uma capa.';
        status.textContent=`“${game.name}” selecionado. Clique em Concluir para salvar.`;results.innerHTML='';
      }else{
        if(games.length>=100){showToast('O limite do ranking é 100 jogos.');return}
        games.push({id:uid(),name:game.name,cover:image||null,coverFallback:game.fallback||null,subs:[]});
        dialog.close();render();save();showToast(`“${game.name}” adicionado ao ranking!`);
      }
    });
    results.appendChild(btn);
  });
}

$('#catalogSearchBtn').onclick=()=>searchCatalog();
$('#catalogQuery').oninput=()=>{clearTimeout(mainSearchTimer);const q=$('#catalogQuery').value.trim();if(q.length<2){$('#catalogResults').innerHTML='';$('#catalogStatus').textContent='Digite pelo menos 2 letras para pesquisar.';return}mainSearchTimer=setTimeout(()=>searchCatalog(q),350)};
$('#catalogQuery').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(mainSearchTimer);searchCatalog()}};
