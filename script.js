const $ = s => document.querySelector(s);
const grid = $('#gamesGrid'), dialog = $('#gameDialog'), form = $('#gameForm');
let games = [], editingId = null, draftSubs = [], mainImageData = null, mainImageFallback = null, toastTimer;
let rankingViewMode = 'detailed', rankingColumns = 8, editMode = false, listViewMode = false;

function uid(){return 'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function showToast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2300)}
function readImage(file){return new Promise((resolve,reject)=>{if(!file){resolve(null);return}if(!file.type.startsWith('image/')){reject(new Error('Escolha um arquivo de imagem.'));return}const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}
async function uploadGameCover(file, gameId, label='cover'){
  if(!file)return null;
  const client=window.gazoAuth;
  if(!client)throw new Error('Não foi possível conectar ao armazenamento. Entre novamente na sua conta.');
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)throw new Error('Sua sessão expirou. Entre novamente antes de salvar a capa.');
  const optimized=await readOptimizedImage(file);
  const blob=await (await fetch(optimized)).blob();
  const safeId=String(gameId||uid()).replace(/[^a-zA-Z0-9_-]/g,'');
  const path=user.id+'/'+safeId+'/'+label+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)+'.jpg';
  const {data,error}=await client.storage.from('game-covers').upload(path,blob,{contentType:'image/jpeg',cacheControl:'31536000',upsert:false});
  if(error||!data?.path)throw new Error('Não consegui enviar a capa para a nuvem: '+(error?.message||'erro no envio')+'. Tente novamente.');
  const {data:publicData}=client.storage.from('game-covers').getPublicUrl(data.path);
  if(!publicData?.publicUrl)throw new Error('A capa foi enviada, mas não consegui gerar o endereço dela.');
  return publicData.publicUrl;
}
function readOptimizedImage(file){return new Promise((resolve,reject)=>{if(!file){resolve(null);return}if(!file.type.startsWith('image/')){reject(new Error('Escolha um arquivo de imagem.'));return}if(file.size>20*1024*1024){reject(new Error('Escolha uma imagem de até 20 MB.'));return}const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const img=new Image();img.onerror=()=>reject(new Error('Não foi possível abrir a imagem.'));img.onload=()=>{const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.84))};img.src=reader.result};reader.readAsDataURL(file)})}
function save(){try{localStorage.setItem((window.gazoStorageKey || 'gameRankingData'),JSON.stringify({title:$('#rankingTitle').textContent.trim(),games,rankingViewMode,rankingColumns}));window.dispatchEvent(new Event('gazo:local-save'));showToast('Ranking salvo neste aparelho!')}catch(e){showToast('Não foi possível salvar. Talvez as imagens sejam grandes demais.')}} 
function load(){try{const d=JSON.parse(localStorage.getItem((window.gazoStorageKey || 'gameRankingData'))||'{}');games=Array.isArray(d.games)?d.games:[];if(d.title)$('#rankingTitle').textContent=d.title;rankingViewMode=d.rankingViewMode==='compact'?'compact':'detailed';rankingColumns=[4,5,6,8,10].includes(Number(d.rankingColumns))?Number(d.rankingColumns):8}catch(e){games=[];rankingViewMode='detailed';rankingColumns=8}render()}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const tierValues=['S+','S','A+','A','B+','B','C+','C','D','E','F','N'];
function tierClass(value){return tierValues.includes(value)?'tier-'+value.replace('+','plus'):''}
function tierBadge(value){return value?`<span class="tier-badge ${tierClass(value)}">${esc(value)}</span>`:''}
function candidateAbbr(name=''){
 const words=String(name).trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 if(!words.length)return '—';
 const nums=words.filter(w=>/^\d+$/.test(w)).join('');
 const meaningful=words.filter(w=>!/^\d+$/.test(w)&&!['the','of','and','a','an','da','de','do','dos','das'].includes(w.toLowerCase()));
 return (meaningful.length<=1?(meaningful[0]||words[0]).slice(0,8):meaningful.slice(0,4).map(w=>Array.from(w)[0]).join('')).toUpperCase()+nums;
}
function tierSelect(value='',attrs=''){return `<select ${attrs}>${['','S+','S','A+','A','B+','B','C+','C','D','E','F','N'].map(v=>`<option value="${v}" ${value===v?'selected':''}>${v||'Sem classificação'}</option>`).join('')}</select>`}
function render(){
  grid.innerHTML='';$('#gameCount').textContent=`${games.length} ${games.length===1?'jogo':'jogos'} no ranking`;
  grid.classList.toggle('is-compact',rankingViewMode==='compact');
  grid.classList.toggle('is-editing',editMode);
  grid.classList.toggle('is-list-view',listViewMode);
  const editToggle=$('#rankingEditMode'),listToggle=$('#rankingListView');
  if(editToggle){editToggle.textContent=editMode?'Concluir edição':'Editar';editToggle.setAttribute('aria-pressed',String(editMode));}
  if(listToggle){listToggle.setAttribute('aria-pressed',String(listViewMode));listToggle.textContent=listViewMode?'Visualização em grade':'Visualização em lista';}
  grid.style.setProperty('--compact-columns',String(rankingColumns));
  const modeControl=$('#rankingViewMode'),columnControl=$('#rankingColumns'),columnLabel=$('#rankingColumnsLabel');
  if(modeControl)modeControl.value=rankingViewMode;
  if(columnControl)columnControl.value=String(rankingColumns);
  if(columnControl)columnControl.disabled=rankingViewMode!=='compact';
  if(columnLabel)columnLabel.classList.toggle('is-disabled',rankingViewMode!=='compact');
  $('#emptyState').classList.toggle('show',games.length===0);
  games.forEach((g,i)=>{
    const card=document.createElement('article');card.className='game-card';
    const subs=(g.subs||[]).filter(s=>s.name||s.cover);
    const subVisuals=subs.slice(0,4).map(s=>s.cover
      ? `<img class="sub-thumb" src="${esc(s.cover)}" data-fallback="${esc(s.coverFallback||'')}" title="${esc(s.name||'Candidato')}" alt="Capa de ${esc(s.name||'Candidato')}">`
      : `<div class="sub-no-cover" title="${esc(s.name||'Candidato')}">${esc((s.name||'Candidato').slice(0,2).toUpperCase())}</div>`).join('');
    const compactCandidates=subs.map(s=>`<div class="compact-candidate" title="${esc(s.name||'Jogo sem nome')}">${s.cover?`<img class="sub-thumb" src="${esc(s.cover)}" data-fallback="${esc(s.coverFallback||'')}" alt="Capa de ${esc(s.name||'Candidato')}">`:`<div class="sub-no-cover">${esc(candidateAbbr(s.name||''))}</div>`}<span class="compact-candidate-meta"><span class="compact-candidate-name">${esc(candidateAbbr(s.name||''))}</span>${s.rank?`<span class="compact-candidate-rank">${tierBadge(s.rank)}</span>`:''}</span></div>`).join('');
    const candidateNames=subs.map(s=>`<span class="candidate-name">${esc(s.name||'Jogo sem nome')}${tierBadge(s.rank||'')}</span>`).join('');
    if(rankingViewMode==='compact'){
      card.innerHTML=`<div class="game-layout"><div class="rank"><span>TOP</span>${String(i+1).padStart(2,'0')}</div><div class="main-game-heading"><div class="game-title">${esc(g.name)}</div>${tierBadge(g.rank||'')}</div><div class="cover-wrap">${g.cover?`<img class="main-cover" src="${esc(g.cover)}" data-fallback="${esc(g.coverFallback||'')}" alt="Capa de ${esc(g.name)}">`:`<div class="cover-placeholder">CAPA NÃO<br>ADICIONADA</div>`}</div>${subs.length?`<aside class="sub-stack" aria-label="Capas da seção"><span class="sub-side-label">${esc(g.subsLabel||'Candidatos')}</span><div class="compact-candidates">${compactCandidates}</div>${subs.length>4?`<span class="sub-count">+${subs.length-4}</span>`:''}</aside>`:`<aside class="sub-stack sub-stack-empty"></aside>`}</div><div class="card-actions"><button class="icon-btn" data-action="edit" data-id="${esc(g.id)}">Editar</button><button class="icon-btn" data-action="up" data-id="${esc(g.id)}" ${i===0?'disabled':''}>↑</button><button class="icon-btn" data-action="down" data-id="${esc(g.id)}" ${i===games.length-1?'disabled':''}>↓</button><button class="icon-btn" data-action="delete" data-id="${esc(g.id)}">Excluir</button></div>`;
    }else{
      card.innerHTML=`<div class="game-layout"><div class="rank"><span>TOP</span>${String(i+1).padStart(2,'0')}</div><div class="cover-wrap">${g.cover?`<img class="main-cover" src="${esc(g.cover)}" data-fallback="${esc(g.coverFallback||'')}" alt="Capa de ${esc(g.name)}">`:`<div class="cover-placeholder">CAPA NÃO<br>ADICIONADA</div>`}</div>${subs.length?`<aside class="sub-stack" aria-label="Capas da seção"><span class="sub-side-label">${esc(g.subsLabel||'Candidatos')}</span>${subVisuals}${subs.length>4?`<span class="sub-count">+${subs.length-4}</span>`:''}</aside>`:`<aside class="sub-stack sub-stack-empty"></aside>`}</div><div class="game-title">${esc(g.name)}</div>${tierBadge(g.rank||'')}${subs.length?`<div class="sub-label">${esc(g.subsLabel||'Candidatos')}</div><div class="sub-names">${candidateNames}</div>`:''}<div class="card-actions"><button class="icon-btn" data-action="edit" data-id="${esc(g.id)}">Editar</button><button class="icon-btn" data-action="up" data-id="${esc(g.id)}" ${i===0?'disabled':''}>↑</button><button class="icon-btn" data-action="down" data-id="${esc(g.id)}" ${i===games.length-1?'disabled':''}>↓</button><button class="icon-btn" data-action="delete" data-id="${esc(g.id)}">Excluir</button></div>`;
    }
    card.querySelectorAll('img[data-fallback]').forEach(img=>img.addEventListener('error',()=>{const fallback=img.dataset.fallback;if(fallback&&img.src!==fallback){img.src=fallback}else if(img.classList.contains('main-cover')){const ph=document.createElement('div');ph.className='cover-placeholder';ph.innerHTML='CAPA NÃO<br>ADICIONADA';img.replaceWith(ph)}else if(img.classList.contains('sub-thumb')){const ph=document.createElement('div');ph.className='sub-no-cover';ph.textContent='JOGO';img.replaceWith(ph)}else img.remove()}));
    grid.appendChild(card);
  });
}
$('#rankingViewMode').addEventListener('change',e=>{rankingViewMode=e.target.value==='compact'?'compact':'detailed';render();save()});
$('#rankingColumns').addEventListener('change',e=>{const value=Number(e.target.value);rankingColumns=[4,5,6,8,10].includes(value)?value:8;render();save()});
$('#rankingEditMode').addEventListener('click',()=>{editMode=!editMode;render()});
$('#rankingListView').addEventListener('click',()=>{listViewMode=!listViewMode;render()});
function openEditor(id=null){
  editingId=id;const g=id?games.find(x=>x.id===id):null;
  $('#dialogTitle').textContent=g?'Editar jogo':'Adicionar jogo';$('#gameName').value=g?.name||'';$('#gameCover').value='';$('#catalogQuery').value='';$('#catalogResults').innerHTML='';$('#catalogStatus').textContent='Ou pule a pesquisa e preencha os dados manualmente abaixo.';mainImageData=g?.cover||null;mainImageFallback=g?.coverFallback||null;
  $('#mainPreview').textContent=mainImageData?'Capa atual mantida. Escolha outra imagem para substituir.':'Nenhuma capa selecionada';
  $('#gameTier').value=g?.rank||'';
  $('#subsLabel').value=g?.subsLabel||'Candidatos';
  $('#subsHeading').textContent=$('#subsLabel').value;
  $('#subsLabel').oninput=()=>$('#subsHeading').textContent=$('#subsLabel').value.trim()||'Nome da seção';
  draftSubs=(g?.subs||[]).map(s=>({...s}));renderSubs();dialog.showModal();
}
function renderSubs(){const host=$('#subsEditor');host.innerHTML='';draftSubs.forEach((s,i)=>{const el=document.createElement('div');el.className='sub-editor';el.innerHTML=`<div class="sub-editor-top"><strong>CANDIDATO ${i+1}</strong><div class="sub-editor-controls"><button type="button" class="sub-order-btn" data-sub-up="${i}" ${i===0?"disabled":""} aria-label="Mover candidato para cima" title="Subir">↑</button><button type="button" class="sub-order-btn" data-sub-down="${i}" ${i===draftSubs.length-1?"disabled":""} aria-label="Mover candidato para baixo" title="Descer">↓</button><button type="button" class="sub-remove" data-remove-sub="${i}">Remover</button></div></div><div class="sub-catalog"><strong>CATÁLOGO AMPLO</strong><input class="sub-catalog-query" data-sub-query="${i}" type="search" autocomplete="off" placeholder="Pesquisar jogo para este candidato..."><div class="sub-catalog-status" data-sub-status="${i}">Pesquise e selecione um resultado ou preencha manualmente.</div><div class="sub-catalog-results" data-sub-results="${i}"></div></div><label>Nome do candidato<input data-sub-name="${i}" maxlength="100" value="${esc(s.name||'')}" placeholder="Nome do jogo"></label><label>Capa do candidato<input data-sub-file="${i}" type="file" accept="image/*"></label><label class="tier-field">Classificação do candidato<select data-sub-rank="${i}">${['','S+','S','A+','A','B+','B','C+','C','D','E','F','N'].map(v=>`<option value="${v}" ${((s.rank||'')===v)?'selected':''}>${v||'Sem classificação'}</option>`).join('')}</select></label><div class="preview-note">${s.cover?'Capa atual mantida.':'Nenhuma capa selecionada'}</div>`;host.appendChild(el)})}
$('#addGameBtn').onclick=$('#emptyAddBtn').onclick=()=>openEditor();
$('#closeDialog').onclick=$('#cancelDialog').onclick=()=>dialog.close();
$('#addSubBtn').onclick=()=>{draftSubs.push({name:'',cover:null,rank:''});renderSubs()};
$('#gameCover').onchange=e=>{const file=e.target.files[0];if(file){mainImageFallback=null;$('#mainPreview').textContent='Nova capa selecionada. Ela será enviada à nuvem ao concluir.'}};
// Catálogo amplo: pesquisa de jogos com seleção direta para o ranking ou para uma SUB.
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
let subSearchTimers=new Map();
$('#subsEditor').oninput=e=>{
  const nameIndex=e.target.dataset.subName;if(nameIndex!==undefined)draftSubs[+nameIndex].name=e.target.value;
  const queryIndex=e.target.dataset.subQuery;if(queryIndex!==undefined){const i=+queryIndex;clearTimeout(subSearchTimers.get(i));const q=e.target.value.trim();if(q.length<2){const status=$(`[data-sub-status="${i}"]`),results=$(`[data-sub-results="${i}"]`);if(status)status.textContent='Digite pelo menos 2 letras para pesquisar.';if(results)results.innerHTML='';return}subSearchTimers.set(i,setTimeout(()=>searchCatalog(q,i),350))}
};
$('#subsEditor').onkeydown=e=>{const queryIndex=e.target.dataset.subQuery;if(queryIndex!==undefined&&e.key==='Enter'){e.preventDefault();const i=+queryIndex;clearTimeout(subSearchTimers.get(i));searchCatalog(e.target.value,i)}};
$('#subsEditor').onchange=e=>{const rankIndex=e.target.dataset.subRank;if(rankIndex!==undefined){draftSubs[+rankIndex].rank=e.target.value;return}const idx=e.target.dataset.subFile;if(idx!==undefined&&e.target.files[0]){draftSubs[+idx].coverFile=e.target.files[0];draftSubs[+idx].coverFallback=null;e.target.parentElement.nextElementSibling.textContent='Nova capa selecionada. Será enviada à nuvem ao concluir.'}};
$('#subsEditor').onclick=e=>{const up=e.target.closest('[data-sub-up]'),down=e.target.closest('[data-sub-down]'),remove=e.target.closest('[data-remove-sub]');if(up){const i=+up.dataset.subUp;if(i>0){[draftSubs[i-1],draftSubs[i]]=[draftSubs[i],draftSubs[i-1]];renderSubs()}return}if(down){const i=+down.dataset.subDown;if(i<draftSubs.length-1){[draftSubs[i+1],draftSubs[i]]=[draftSubs[i],draftSubs[i+1]];renderSubs()}return}if(remove){draftSubs.splice(+remove.dataset.removeSub,1);renderSubs()}};
form.onsubmit=async e=>{
  e.preventDefault();
  const name=$('#gameName').value.trim();
  if(!name){showToast('Digite o nome do jogo.');return}
  const submitButton=form.querySelector('button[type="submit"]');
  const originalLabel=submitButton?.textContent;
  if(submitButton){submitButton.disabled=true;submitButton.textContent='ENVIANDO CAPAS...'}
  try{
    const isEditing=editingId, gameId=isEditing||uid();
    const rank=$('#gameTier').value||'', subsLabel=$('#subsLabel').value.trim()||'Candidatos';
    const currentCover=mainImageData, currentFallback=mainImageFallback, subs=draftSubs.map(s=>({...s}));
    const mainFile=$('#gameCover').files[0];
    const uploaded=mainFile?await uploadGameCover(mainFile,gameId,'main'):null;
    const savedSubs=[];
    for(let i=0;i<subs.length;i++){
      const candidate=subs[i];
      if(!candidate.name.trim())continue;
      const candidateCover=candidate.coverFile
        ?await uploadGameCover(candidate.coverFile,gameId,'candidate-'+i)
        :candidate.cover||null;
      savedSubs.push({name:candidate.name.trim(),cover:candidateCover,coverFallback:candidate.coverFile?null:(candidate.coverFallback||null),rank:candidate.rank||''});
    }
    const game={id:gameId,name,cover:uploaded||currentCover,coverFallback:uploaded?null:currentFallback,rank,subsLabel,subs:savedSubs};
    if(isEditing){games=games.map(x=>x.id===isEditing?game:x)}else games.push(game);
    dialog.close();render();save();
  }catch(err){showToast(err.message||'Não foi possível salvar as capas. Seus dados anteriores foram mantidos.')}
  finally{if(submitButton){submitButton.disabled=false;submitButton.textContent=originalLabel||'Concluir'}}
};
grid.onclick=e=>{const b=e.target.closest('button[data-action]');if(!b)return;const i=games.findIndex(g=>g.id===b.dataset.id);if(i<0)return;switch(b.dataset.action){case'edit':openEditor(games[i].id);break;case'delete':if(confirm(`Excluir "${games[i].name}" do ranking?`)){games.splice(i,1);render();save()}break;case'up':if(i>0){[games[i-1],games[i]]=[games[i],games[i-1]];render();save()}break;case'down':if(i<games.length-1){[games[i+1],games[i]]=[games[i],games[i+1]];render();save()}break}};
$('#saveBtn').onclick=save;
$('#rankingTitle').onblur=()=>{save()};
$('#backupBtn').onclick=()=>{const data={format:'game-ranking-backup',version:1,title:$('#rankingTitle').textContent.trim(),games};downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'game-ranking-backup.json');showToast('Backup baixado!')};
function downloadBlob(blob,name){const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
$('#importBtn').onclick=()=>$('#backupFile').click();
$('#backupFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.games))throw Error('Arquivo de backup inválido.');if(confirm('Importar este backup? O ranking atual será substituído.')){games=d.games;$('#rankingTitle').textContent=d.title||'Meu ranking de games';render();save();showToast('Backup importado!')}}catch(err){showToast(err.message||'Não foi possível importar.')}e.target.value=''};
function loadImage(src){return new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=src})}
$('#exportBtn').onclick=async()=>{
 if(!games.length){showToast('Adicione jogos antes de exportar.');return}
 const title=$('#rankingTitle').textContent.trim()||'Meu ranking';
 const cols=3, cardW=430, cardH=390, gap=34, margin=58, titleH=112, rows=Math.ceil(games.length/cols);
 const canvas=document.createElement('canvas');canvas.width=margin*2+cols*cardW+(cols-1)*gap;canvas.height=margin*2+titleH+rows*cardH+(rows-1)*gap;
 const c=canvas.getContext('2d');c.fillStyle='#101010';c.fillRect(0,0,canvas.width,canvas.height);
 c.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--red').trim()||'#e44747';c.font='800 17px Arial';c.fillText('GAZO GAMES',margin,margin+18);c.fillStyle='#fff';c.font='900 38px Arial';c.fillText(title,margin,margin+70);
 for(let i=0;i<games.length;i++){
   const g=games[i],x=margin+(i%cols)*(cardW+gap),y=margin+titleH+Math.floor(i/cols)*(cardH+gap);
   const rankW=48, coverW=245, coverH=cardH-76, coverX=x+rankW+12, coverY=y;
   c.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--red').trim()||'#e44747';c.font='900 25px Arial';c.fillText(String(i+1).padStart(2,'0'),x,y+coverH/2+9);
   const img=g.cover?(await loadImage(g.cover))||(g.coverFallback?await loadImage(g.coverFallback):null):null;
   c.fillStyle='#242424';c.fillRect(coverX,coverY,coverW,coverH);
   if(img){const r=Math.max(coverW/img.width,coverH/img.height),w=img.width*r,h=img.height*r;c.save();c.beginPath();c.rect(coverX,coverY,coverW,coverH);c.clip();c.drawImage(img,coverX+(coverW-w)/2,coverY+(coverH-h)/2,w,h);c.restore()}
   else{c.fillStyle='#888';c.font='16px Arial';c.fillText('CAPA NÃO ADICIONADA',coverX+18,coverY+70)}
   const subs=(g.subs||[]).filter(s=>s.name||s.cover), sx=coverX+coverW+17;let sy=coverY+8;
   if(subs.length){c.fillStyle='#999';c.font='bold 12px Arial';c.fillText((g.subsLabel||'Candidatos').toUpperCase(),sx,sy+10);sy+=22}
   for(const sub of subs.slice(0,3)){
     const si=sub.cover?(await loadImage(sub.cover))||(sub.coverFallback?await loadImage(sub.coverFallback):null):null;
     if(si){const w=78,h=112,r=Math.max(w/si.width,h/si.height);c.save();c.beginPath();c.rect(sx,sy,w,h);c.clip();c.drawImage(si,sx+(w-si.width*r)/2,sy+(h-si.height*r)/2,si.width*r,si.height*r);c.restore()}
     else{c.fillStyle='#292929';c.fillRect(sx,sy,78,54);c.fillStyle='#ddd';c.font='bold 13px Arial';c.fillText((sub.name||'SUB').slice(0,10),sx+5,sy+30)}
     sy+=120;
   }
   if(subs.length>3){c.fillStyle='#aaa';c.font='12px Arial';c.fillText(`+${subs.length-3} ${(g.subsLabel||'Candidatos').toLowerCase()}`,sx,sy+4)}
   c.fillStyle='#fff';c.font='bold 19px Arial';wrapText(c,g.name,x,y+cardH-50,cardW,23);
   const names=subs.map(s=>s.name?`${s.name}${s.rank?` [${s.rank}]`:''}`:'').filter(Boolean);if(names.length){c.fillStyle='#aaa';c.font='12px Arial';c.fillText(names.join(' · ').slice(0,55),x,y+cardH-12)}
   if(g.rank){c.fillStyle='#f0c45b';c.font='bold 13px Arial';c.fillText(`CLASSIFICAÇÃO ${g.rank}`,x,y+cardH-29)}
 }
 function wrapText(ctx,text,x,y,maxWidth,lineHeight){let line='',yy=y;ctx.font='bold 19px Arial';for(const word of text.split(' ')){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxWidth&&line){ctx.fillText(line,x,yy);line=word;yy+=lineHeight}else line=test}ctx.fillText(line,x,yy)}
 canvas.toBlob(blob=>{if(blob){downloadBlob(blob,'meu-ranking-de-games.png');showToast('Imagem do ranking baixada!')}else showToast('Falha ao gerar imagem.')},'image/png')
};
load();
// GAZO GAMES: novas áreas independentes, personalização e backup completo.
let customLists=[], aboutAnswers={}, editingListId=null;
let aboutQuestions=['Paixão recente','Franquia favorita','Melhor trilha sonora','Protagonista favorito','Coadjuvante favorito','Antagonista favorito','Melhor história','Melhor gameplay','Não jogou, mas gostaria','Você ama, todos odeiam','Você odeia, todos amam','Melhor arte/visual','Maior surpresa','Maior decepção','Jogo da infância','Jogo relaxante','Jogo estressante','Sempre joga de novo'];
const legacySave=save;
save=function(){try{const payload={format:'gazo-games-backup',version:2,title:$('#rankingTitle').textContent.trim(),games,customLists,aboutQuestions,aboutAnswers,theme:localStorage.getItem((window.gazoThemeKey || 'gazoTheme'))||'#e44747'};localStorage.setItem((window.gazoStorageKey || 'gameRankingData'),JSON.stringify(payload));window.dispatchEvent(new CustomEvent('gazo:local-save'));showToast('GAZO GAMES salvo neste aparelho!')}catch(e){showToast('Não foi possível salvar. Verifique o espaço disponível para imagens.')}};
// O botão precisa apontar para a versão completa do salvamento, não para a função antiga capturada antes.
$('#saveBtn').onclick=save;
const legacyLoad=load;
load=function(){try{const d=JSON.parse(localStorage.getItem((window.gazoStorageKey || 'gameRankingData'))||'{}');games=Array.isArray(d.games)?d.games:[];customLists=Array.isArray(d.customLists)?d.customLists:[];aboutAnswers=d.aboutAnswers&&typeof d.aboutAnswers==='object'?d.aboutAnswers:{};if(Array.isArray(d.aboutQuestions)&&d.aboutQuestions.length)aboutQuestions=d.aboutQuestions.map(q=>String(q||'').trim()).filter(Boolean);if(d.title)$('#rankingTitle').textContent=d.title;const theme=d.theme||localStorage.getItem((window.gazoThemeKey || 'gazoTheme'))||'#e44747';applyTheme(theme)}catch(e){games=[];customLists=[];aboutAnswers={}}render();renderLists();renderAbout()};
function applyTheme(color){if(!/^#[0-9a-f]{6}$/i.test(color))color='#e44747';document.documentElement.style.setProperty('--red',color);const picker=$('#themeColor');if(picker)picker.value=color;localStorage.setItem((window.gazoThemeKey || 'gazoTheme'),color)}
$('#themeColor').addEventListener('input',e=>applyTheme(e.target.value));$('#themeToggle').onclick=()=>$('#themeColor').click();
document.querySelectorAll('[data-tab]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.tab-btn').forEach(x=>x.classList.toggle('active',x.dataset.tab===btn.dataset.tab));document.querySelectorAll('.tab-page').forEach(x=>x.classList.toggle('active',x.id===({ranking:'rankingPage',lists:'listsPage',friends:'friendsPage',about:'aboutPage'}[btn.dataset.tab])))}));
function renderLists(){const host=$('#customLists');host.innerHTML='';$('#listsEmpty').classList.toggle('show',customLists.length===0);customLists.forEach(list=>{const card=document.createElement('article');card.className='custom-list-card';card.innerHTML=`<div class="custom-list-head"><h2>${esc(list.title)}</h2><div><button class="icon-btn" data-list-edit="${esc(list.id)}">Editar</button> <button class="icon-btn" data-list-delete="${esc(list.id)}">Excluir</button></div></div>`; (list.sections||[]).forEach(sec=>{const section=document.createElement('section');section.className='list-section';section.innerHTML=`<h3>${esc(sec.title)}</h3><div class="list-items"></div>`;const items=section.querySelector('.list-items');(sec.items||[]).forEach(item=>{const row=document.createElement('div');row.className='list-item';row.innerHTML=`${item.cover?`<img src="${esc(item.cover)}" data-fallback="${esc(item.coverFallback||'')}" alt="">`:'<div class="list-item-placeholder">＋</div>'}<strong>${esc(item.name)}</strong>${tierBadge(item.rank||'')}${item.tag?`<span class="custom-tag">${esc(item.tag)}</span>`:''}`;const coverImg=row.querySelector('img[data-fallback]');if(coverImg)coverImg.addEventListener('error',()=>{if(coverImg.dataset.fallback&&coverImg.src!==coverImg.dataset.fallback){coverImg.src=coverImg.dataset.fallback}else coverImg.remove()});items.appendChild(row)});card.appendChild(section)});host.appendChild(card)})}
function openListEditor(id=null){editingListId=id;const list=customLists.find(x=>x.id===id);$('#listTitleInput').value=list?.title||'';$('#listDialogTitle').textContent=list?'Editar lista':'Criar lista';const host=$('#listSectionsEditor');host.innerHTML='';(list?.sections||[{title:'',items:[]}]).forEach(sec=>addSectionEditor(sec));$('#listDialog').showModal()}
function addSectionEditor(section={title:'',items:[]}){const host=$('#listSectionsEditor'),wrap=document.createElement('div');wrap.className='section-editor';wrap.innerHTML=`<div class="section-editor-head"><input class="section-title-input" placeholder="Nome da seção (opcional)" maxlength="80" value="${esc(section.title||'')}"><button type="button" class="icon-btn remove-section">Remover seção</button></div><div class="section-items"></div><button type="button" class="btn btn-ghost add-list-item">＋ Adicionar item</button>`;const items=wrap.querySelector('.section-items');(section.items||[]).forEach(item=>addListItem(items,item));wrap.querySelector('.add-list-item').onclick=()=>addListItem(items);wrap.querySelector('.remove-section').onclick=()=>wrap.remove();host.appendChild(wrap);updateListItemMoveButtons(items)}
function addListItem(host,item={}){const row=document.createElement('div');const itemId=uid();row.className='list-item-editor';row.dataset.listItemId=itemId;row.innerHTML=`<div class="list-item-search"><input class="list-catalog-query" data-list-query="${itemId}" type="search" autocomplete="off" placeholder="Pesquisa inteligente: procure um jogo..."><div class="list-catalog-status" data-list-status="${itemId}">Pesquise para encontrar o jogo e preencher nome e capa automaticamente, ou digite manualmente.</div><div class="list-catalog-results" data-list-results="${itemId}"></div></div><input class="item-name" placeholder="Nome do item" maxlength="100" value="${esc(item.name||'')}"><input class="item-tag" placeholder="Quadradinho/rótulo opcional" maxlength="40" value="${esc(item.tag||'')}"><label class="item-image-label">Imagem<input class="item-image" type="file" accept="image/*"></label><input type="hidden" class="item-cover" value="${esc(item.cover||'')}"><input type="hidden" class="item-cover-fallback" value="${esc(item.coverFallback||'')}"><label class="item-rank-label">Classificação${tierSelect(item.rank||'','class="item-rank"')}</label><div class="list-item-order"><button type="button" class="icon-btn move-list-item-up" aria-label="Mover item para cima" title="Mover para cima">↑</button><button type="button" class="icon-btn move-list-item-down" aria-label="Mover item para baixo" title="Mover para baixo">↓</button></div><button type="button" class="icon-btn remove-item">×</button>`;row.querySelector('.item-image').onchange=async e=>{try{row.querySelector('.item-cover').value=await readOptimizedImage(e.target.files[0])||'';row.querySelector('.item-cover-fallback').value='';showToast('Imagem otimizada para compartilhar com seus amigos.')}catch(err){showToast(err.message)}};row.querySelector('.remove-item').onclick=()=>{row.remove();updateListItemMoveButtons(host)};host.appendChild(row);updateListItemMoveButtons(host)}
function updateListItemMoveButtons(host){const rows=[...host.querySelectorAll(':scope > .list-item-editor')];rows.forEach((row,i)=>{const up=row.querySelector('.move-list-item-up'),down=row.querySelector('.move-list-item-down');if(up)up.disabled=i===0;if(down)down.disabled=i===rows.length-1})}
$('#listSectionsEditor').addEventListener('click',e=>{const up=e.target.closest('.move-list-item-up'),down=e.target.closest('.move-list-item-down');if(!up&&!down)return;const row=e.target.closest('.list-item-editor'),host=row?.parentElement;if(!row||!host)return;if(up&&row.previousElementSibling)host.insertBefore(row,row.previousElementSibling);if(down&&row.nextElementSibling)host.insertBefore(row.nextElementSibling,row);updateListItemMoveButtons(host)});
let listSearchTimers=new Map();
$('#listSectionsEditor').oninput=e=>{const queryId=e.target.dataset.listQuery;if(queryId===undefined)return;clearTimeout(listSearchTimers.get(queryId));const q=e.target.value.trim();const status=$(`[data-list-status="${queryId}"]`),results=$(`[data-list-results="${queryId}"]`);if(q.length<2){if(status)status.textContent='Digite pelo menos 2 letras para pesquisar.';if(results)results.innerHTML='';return}listSearchTimers.set(queryId,setTimeout(()=>searchCatalog(q,null,queryId),350))};
$('#listSectionsEditor').onkeydown=e=>{const queryId=e.target.dataset.listQuery;if(queryId!==undefined&&e.key==='Enter'){e.preventDefault();clearTimeout(listSearchTimers.get(queryId));searchCatalog(e.target.value,null,queryId)}};
$('#createListBtn').onclick=()=>{openListEditor();$('#listTitleInput').value=$('#newListName').value.trim();$('#newListName').value=''};$('#addSectionBtn').onclick=()=>addSectionEditor();$('#closeListDialog').onclick=$('#cancelListDialog').onclick=()=>$('#listDialog').close();
$('#listForm').onsubmit=e=>{e.preventDefault();const sections=[...$('#listSectionsEditor').children].map(el=>({title:el.querySelector('.section-title-input').value.trim(),items:[...el.querySelectorAll('.list-item-editor')].map(r=>({name:r.querySelector('.item-name').value.trim(),tag:r.querySelector('.item-tag').value.trim(),cover:r.querySelector('.item-cover').value||null,coverFallback:r.querySelector('.item-cover-fallback').value||null,rank:r.querySelector('.item-rank').value||''})).filter(x=>x.name)})).filter(s=>s.title||s.items.length);const data={id:editingListId||uid(),title:$('#listTitleInput').value.trim(),sections};if(!data.title){showToast('Dê um nome à lista.');return}if(editingListId)customLists=customLists.map(x=>x.id===editingListId?data:x);else customLists.push(data);$('#listDialog').close();renderLists();save()};
$('#customLists').onclick=e=>{const edit=e.target.closest('[data-list-edit]'),del=e.target.closest('[data-list-delete]');if(edit)openListEditor(edit.dataset.listEdit);if(del&&confirm('Excluir esta lista?')){customLists=customLists.filter(x=>x.id!==del.dataset.listDelete);renderLists();save()}};
function renderAbout(){const host=$('#aboutGrid');host.innerHTML='';aboutQuestions.forEach((q,i)=>{const data=aboutAnswers[i]||{};const card=document.createElement('article');card.className='about-card';card.innerHTML=`<div class="about-card-heading"><input class="about-title-input" data-about-title="${i}" maxlength="70" aria-label="Título da ficha" value="${esc(q)}"><label class="about-image-edit about-image-edit-outside" title="${data.image?'Trocar imagem':'Adicionar imagem'}" aria-label="${data.image?'Trocar imagem':'Adicionar imagem'}">✎<input type="file" accept="image/*" data-about-image="${i}"></label><button type="button" class="about-remove-card" data-about-remove="${i}" title="Remover ficha" aria-label="Remover ficha">×</button></div><input data-about-answer="${i}" maxlength="160" placeholder="Sua resposta..." value="${esc(data.answer||'')}"><div class="about-image-drop" data-about-drop="${i}">${data.image?`<img class="about-image" src="${esc(data.image)}" alt="Imagem para ${esc(q)}">`:`<label class="about-image-label">＋ Adicionar imagem<input type="file" accept="image/*" data-about-image="${i}"></label><span class="about-drop-hint">ou arraste uma imagem para cá</span>`}</div>`;host.appendChild(card)});const add=document.createElement('button');add.type='button';add.className='about-add-card';add.textContent='＋ Adicionar ficha';add.onclick=()=>{if(aboutQuestions.length>=60){showToast('Você atingiu o limite de 60 fichas.');return}aboutQuestions.push('Nova ficha');aboutAnswers[aboutQuestions.length-1]={};renderAbout();const input=host.querySelector('[data-about-title="'+(aboutQuestions.length-1)+'"]');input?.focus();input?.select();save()};host.appendChild(add)}
async function setAboutImage(index,file){if(!file)return;if(!file.type.startsWith('image/')){showToast('Escolha um arquivo de imagem.');return}try{aboutAnswers[index]=aboutAnswers[index]||{};aboutAnswers[index].image=await readOptimizedImage(file);renderAbout();save()}catch(err){showToast(err.message)}}
$('#aboutGrid').onchange=async e=>{const i=e.target.dataset.aboutImage;if(i===undefined)return;await setAboutImage(+i,e.target.files[0])};
$('#aboutGrid').ondragover=e=>{const zone=e.target.closest('[data-about-drop]');if(!zone)return;e.preventDefault();zone.classList.add('is-dragging')};
$('#aboutGrid').ondragleave=e=>{const zone=e.target.closest('[data-about-drop]');if(!zone)return;if(!zone.contains(e.relatedTarget))zone.classList.remove('is-dragging')};
$('#aboutGrid').ondrop=async e=>{const zone=e.target.closest('[data-about-drop]');if(!zone)return;e.preventDefault();zone.classList.remove('is-dragging');const file=e.dataTransfer?.files?.[0];if(file)await setAboutImage(+zone.dataset.aboutDrop,file)};
$('#aboutGrid').onclick=e=>{const b=e.target.closest('[data-about-remove]');if(!b)return;const i=+b.dataset.aboutRemove;if(!confirm('Remover esta ficha do Sobre Você?'))return;aboutQuestions.splice(i,1);const next={};Object.keys(aboutAnswers).forEach(k=>{const n=+k;if(n<i)next[n]=aboutAnswers[k];else if(n>i)next[n-1]=aboutAnswers[k]});aboutAnswers=next;renderAbout();save()};
$('#aboutGrid').oninput=e=>{const ti=e.target.dataset.aboutTitle;if(ti!==undefined){aboutQuestions[+ti]=e.target.value;saveAboutDraft();return}const i=e.target.dataset.aboutAnswer;if(i===undefined)return;aboutAnswers[i]=aboutAnswers[i]||{};aboutAnswers[i].answer=e.target.value;saveAboutDraft()};
function saveAboutDraft(){try{const d=JSON.parse(localStorage.getItem((window.gazoStorageKey || 'gameRankingData'))||'{}');Object.assign(d,{format:'gazo-games-backup',version:2,title:$('#rankingTitle').textContent.trim(),games,customLists,aboutQuestions,aboutAnswers,theme:localStorage.getItem((window.gazoThemeKey || 'gazoTheme'))||'#e44747'});localStorage.setItem((window.gazoStorageKey || 'gameRankingData'),JSON.stringify(d));window.dispatchEvent(new CustomEvent('gazo:local-save'))}catch(err){}}
// O backup atual passa a carregar também as novas áreas, mantendo leitura de backups antigos.
$('#backupBtn').onclick=()=>{const data={format:'gazo-games-backup',version:2,title:$('#rankingTitle').textContent.trim(),games,customLists,aboutQuestions,aboutAnswers,theme:localStorage.getItem((window.gazoThemeKey || 'gazoTheme'))||'#e44747'};downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'gazo-games-backup.json');showToast('Backup completo baixado!')};
$('#importBtn').onclick=()=>$('#backupFile').click();$('#backupFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.games))throw Error('Arquivo de backup inválido.');if(confirm('Importar este backup? Os dados atuais serão substituídos.')){games=d.games;customLists=Array.isArray(d.customLists)?d.customLists:[];aboutAnswers=d.aboutAnswers&&typeof d.aboutAnswers==='object'?d.aboutAnswers:{};if(Array.isArray(d.aboutQuestions)&&d.aboutQuestions.length)aboutQuestions=d.aboutQuestions.map(q=>String(q||'').trim()).filter(Boolean);$('#rankingTitle').textContent=d.title||'Meu ranking de games';applyTheme(d.theme||'#e44747');render();renderLists();renderAbout();save();showToast('Backup importado!')}}catch(err){showToast(err.message||'Não foi possível importar.')}e.target.value=''};
// Até 100 jogos no ranking principal.
const originalSubmit=form.onsubmit;form.onsubmit=async e=>{if(games.length>=100&&!editingId){e.preventDefault();showToast('O limite do ranking é 100 jogos.');return}return originalSubmit(e)};

// ===== GAZO GAMES V2: autenticação própria por e-mail e senha =====
(() => {
  const SUPABASE_URL = 'https://zueaxaktqkgdoujnhorn.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_tL-kB3on9Svsv8eBql6vnA_U_oE1g3O';
  const authClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  window.gazoAuth = authClient;
  let authMode = 'login';
  const $auth = (id) => document.getElementById(id);
  const authScreen = $auth('authScreen');
  const publicParams = new URLSearchParams(window.location.search);
  const publicProfileName = publicParams.get('jogos') || publicParams.get('perfil');
  window.gazoPublicProfileRoute = publicProfileName;
  if (publicProfileName) {
    document.body.classList.add('public-profile-mode');
    authScreen.hidden = true;
  }
  const setMessage = (message, error = false) => {
    const el = $auth('authMessage'); el.textContent = message || ''; el.classList.toggle('is-error', !!error);
  };
  const setMode = (mode) => {
    authMode = mode; const signup = mode === 'signup', recovery = mode === 'recovery', newPassword = mode === 'newpassword';
    $auth('authHeading').textContent = recovery ? 'RECUPERAR SENHA' : newPassword ? 'NOVA SENHA' : signup ? 'CRIAR SUA CONTA' : 'BEM-VINDO DE VOLTA';
    $auth('authSubtitle').textContent = recovery ? 'Vamos enviar um link para seu e-mail.' : newPassword ? 'Escolha uma nova senha para sua conta.' : signup ? 'Crie sua conta exclusiva do GAZO GAMES.' : 'Entre com seu e-mail.';
    $auth('emailField').firstChild.textContent = 'E-mail';
    $auth('authEmail').type = 'email';
    $auth('authEmail').placeholder = 'seuemail@exemplo.com';
    $auth('authEmail').autocomplete = 'email';
    $auth('usernameField').hidden = !signup; $auth('confirmPasswordField').hidden = !(signup || newPassword);
    $auth('passwordField').hidden = recovery; $auth('forgotPasswordBtn').hidden = signup || recovery || newPassword;
    $auth('resendConfirmationBtn').hidden = signup || recovery || newPassword;
    $auth('authSubmit').textContent = recovery ? 'ENVIAR LINK' : newPassword ? 'SALVAR NOVA SENHA' : signup ? 'CRIAR CONTA' : 'ENTRAR';
    $auth('authSwitchText').textContent = signup ? 'Já tem uma conta?' : 'Ainda não tem conta?';
    $auth('authSwitchBtn').textContent = signup ? 'FAZER LOGIN' : 'CRIAR CONTA';
    $auth('authSwitchBtn').hidden = recovery || newPassword;
    $auth('authPassword').required = !(recovery); $auth('authPasswordConfirm').required = signup || newPassword; $auth('authUsername').required = signup;
    $auth('authUsername').value = ''; $auth('authPassword').value = ''; $auth('authPasswordConfirm').value = ''; setMessage('');
  };
  const profileDialog = $auth('profileDialog');
  const profileMessage = (message, error = false) => { const el = $auth('profileMessage'); el.textContent = message || ''; el.classList.toggle('is-error', !!error); };
  const mediaBucket = 'profile-media';
  let savedAvatarUrl = '', savedBannerUrl = '';
  const updateAvatarPreview = (url) => {
    const img = $auth('profileAvatarPreview'), fallback = $auth('profileAvatarFallback');
    if (url) { img.src = url; img.hidden = false; fallback.hidden = true; }
    else { img.removeAttribute('src'); img.hidden = true; fallback.hidden = false; }
  };
  const updateBannerPreview = (url) => {
    const img = $auth('profileBannerPreview'), fallback = $auth('profileCoverFallback');
    if (url) { img.src = url; img.hidden = false; fallback.hidden = true; }
    else { img.removeAttribute('src'); img.hidden = true; fallback.hidden = false; }
  };
  const previewSelectedFile = (input, kind) => {
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      input.value = ''; profileMessage('Escolha uma imagem de até 5 MB.', true); return;
    }
    const url = URL.createObjectURL(file);
    if (kind === 'avatar') updateAvatarPreview(url); else updateBannerPreview(url);
    profileMessage('Imagem selecionada. Salve o perfil para aplicar.');
  };
  $auth('profileAvatarFile').addEventListener('change', e => previewSelectedFile(e.target, 'avatar'));
  $auth('profileBannerFile').addEventListener('change', e => previewSelectedFile(e.target, 'banner'));
  const uploadProfileImage = async (userId, file, kind) => {
    if (!file) return null;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) throw new Error('Cada imagem deve ter até 5 MB.');
    const ext = ({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'})[file.type];
    if (!ext) throw new Error('Formato não aceito. Use JPG, PNG, WEBP ou GIF.');
    const path = `${userId}/${kind}-${Date.now()}.${ext}`;
    const { error } = await authClient.storage.from(mediaBucket).upload(path, file, { upsert: false, contentType: file.type, cacheControl: '3600' });
    if (error) throw error;
    return authClient.storage.from(mediaBucket).getPublicUrl(path).data.publicUrl;
  };
  const openProfile = async () => {
    profileMessage('Carregando perfil...');
    $auth('profileUsername').value = ''; $auth('profileDisplayName').value = ''; $auth('profileBio').value = '';
    $auth('profileAvatarFile').value = ''; $auth('profileBannerFile').value = '';
    savedAvatarUrl = ''; savedBannerUrl = ''; updateAvatarPreview(''); updateBannerPreview('');
    profileDialog.showModal();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) { profileMessage('Sua sessão expirou. Entre novamente.', true); return; }
    const { data, error } = await authClient.from('profiles').select('username, display_name, avatar_url, banner_url, bio').eq('id', user.id).single();
    if (error) { profileMessage('Não foi possível carregar seu perfil: ' + error.message, true); return; }
    $auth('profileUsername').value = data.username || ''; $auth('profileDisplayName').value = data.display_name || ''; const publicPageAddress = $auth('publicPageAddress'); if (publicPageAddress && data.username) { const publicUrl = window.location.origin + window.location.pathname + '?perfil=' + encodeURIComponent(data.username); publicPageAddress.href = publicUrl; publicPageAddress.textContent = publicUrl; }
    $auth('profileBio').value = data.bio || ''; savedAvatarUrl = data.avatar_url || ''; savedBannerUrl = data.banner_url || '';
    updateAvatarPreview(savedAvatarUrl); updateBannerPreview(savedBannerUrl); profileMessage('');
  };


  $auth('closeProfileDialog').addEventListener('click', () => profileDialog.close());
  $auth('cancelProfileDialog').addEventListener('click', () => profileDialog.close());
  $auth('profileForm').addEventListener('submit', async e => {
    e.preventDefault();
    const saveButton = $auth('saveProfileBtn');
    const display_name = $auth('profileDisplayName').value.trim();
    const bio = $auth('profileBio').value.trim();
    let avatarFile = null, bannerFile = null;
    if (!display_name || display_name.length > 40) { profileMessage('Informe um nome de exibição com até 40 caracteres.', true); return; }
    avatarFile = $auth('profileAvatarFile').files?.[0] || null; bannerFile = $auth('profileBannerFile').files?.[0] || null;
    for (const file of [avatarFile, bannerFile]) if (file && (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024)) { profileMessage('Escolha imagens de até 5 MB.', true); return; }
    saveButton.disabled = true; profileMessage('Salvando imagens e perfil...');
    try {
      const { data: { user } } = await authClient.auth.getUser();
      if (!user) throw new Error('Sua sessão expirou. Entre novamente.');
      const avatar_url = avatarFile ? await uploadProfileImage(user.id, avatarFile, 'avatar') : savedAvatarUrl;
      const banner_url = bannerFile ? await uploadProfileImage(user.id, bannerFile, 'banner') : savedBannerUrl;
      const { error } = await authClient.from('profiles').update({ display_name, avatar_url: avatar_url || null, banner_url: banner_url || null, bio: bio || null, public_profile: true, updated_at: new Date().toISOString() }).eq('id', user.id);
      if (error) throw error;
      savedAvatarUrl = avatar_url || ''; savedBannerUrl = banner_url || '';
      const label = $auth('accountMenu')?.querySelector('.account-label'); if (label) label.textContent = display_name;
      const accountAvatar = $auth('accountMenu')?.querySelector('.account-avatar'); if (accountAvatar) { if (avatar_url) { accountAvatar.src = avatar_url; accountAvatar.hidden = false; } else { accountAvatar.removeAttribute('src'); accountAvatar.hidden = true; } }
      updateAvatarPreview(savedAvatarUrl); updateBannerPreview(savedBannerUrl);
      window.dispatchEvent(new CustomEvent('gazo:sharing-changed'));
      profileMessage('Perfil salvo com sucesso!'); showToast('Perfil atualizado!');
      setTimeout(() => profileDialog.close(), 700);
    } catch (error) { profileMessage('Não foi possível salvar: ' + (error?.message || 'Erro desconhecido.'), true); }
    finally { saveButton.disabled = false; }
  });
  const refreshAccountIdentity = async (user) => {
    const menu = $auth('accountMenu'); if (!menu) return;
    const { data } = await authClient.from('profiles').select('display_name, avatar_url').eq('id', user.id).single();
    const label = menu.querySelector('.account-label'); if (label && data?.display_name) label.textContent = data.display_name;
    const avatar = menu.querySelector('.account-avatar');
    if (avatar) { if (data?.avatar_url) { avatar.src = data.avatar_url; avatar.hidden = false; } else { avatar.removeAttribute('src'); avatar.hidden = true; } }
  };
  const showApp = (user) => {
    const safeId = user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    window.gazoStorageKey = `gazo-games-user-${safeId}`; window.gazoThemeKey = `gazo-theme-user-${safeId}`;
    document.body.classList.remove('auth-required'); authScreen.hidden = true; load();
    const topActions = document.querySelector('.top-actions');
    if (topActions && !$auth('accountMenu')) {
      const wrap = document.createElement('div'); wrap.id = 'accountMenu'; wrap.className = 'account-menu';
      const avatar = document.createElement('img'); avatar.className = 'account-avatar'; avatar.alt = 'Foto de perfil'; avatar.hidden = true;
      const label = document.createElement('span'); label.className = 'account-label';
      label.textContent = user.user_metadata?.username || user.email || 'Minha conta';
      const profile = document.createElement('button'); profile.className = 'btn btn-ghost'; profile.type = 'button'; profile.textContent = 'Meu perfil'; profile.addEventListener('click', openProfile);
      const friends = document.createElement('button'); friends.className = 'btn btn-ghost account-friends-btn'; friends.type = 'button'; friends.textContent = 'Amigos'; friends.addEventListener('click', () => { document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active')); document.querySelectorAll('.tab-page').forEach(x=>x.classList.toggle('active',x.id==='friendsPage')); });
      const logout = document.createElement('button'); logout.className = 'btn btn-ghost'; logout.type = 'button'; logout.textContent = 'Sair';
      logout.addEventListener('click', async () => { logout.disabled = true; const { error } = await authClient.auth.signOut(); if (error) { showToast(error.message); logout.disabled = false; } });
      wrap.append(avatar, label, profile, friends, logout); topActions.appendChild(wrap); refreshAccountIdentity(user);
    } else if ($auth('accountMenu')) { $auth('accountMenu').querySelector('.account-label').textContent = user.user_metadata?.username || user.email || 'Minha conta'; refreshAccountIdentity(user); }
  };
  const showAuth = () => { if (window.gazoPublicProfileRoute) { document.body.classList.remove('auth-required'); authScreen.hidden = true; return; } document.body.classList.add('auth-required'); authScreen.hidden = false; const menu = $auth('accountMenu'); if (menu) menu.remove(); setMode('login'); };
  $auth('authSwitchBtn').addEventListener('click', () => setMode(authMode === 'signup' ? 'login' : 'signup'));
  $auth('forgotPasswordBtn').addEventListener('click', () => setMode('recovery'));
  $auth('resendConfirmationBtn').addEventListener('click', async () => {
    const email = $auth('authEmail').value.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setMessage('Digite seu e-mail completo no campo acima.', true); $auth('authEmail').focus(); return; }
    const button = $auth('resendConfirmationBtn'); button.disabled = true; setMessage('Enviando novo e-mail de confirmação...');
    try {
      const { error } = await authClient.auth.resend({ type: 'signup', email, options: { emailRedirectTo: window.location.origin } });
      if (error) throw error;
      setMessage('Solicitação enviada! Confira sua caixa de entrada e o spam. Use somente o e-mail mais recente.');
    } catch (error) {
      let message = error?.message || 'Não foi possível reenviar o e-mail.';
      if (/already confirmed/i.test(message)) message = 'Esse e-mail já foi confirmado. Tente entrar com sua senha.';
      setMessage(message, true);
    } finally { button.disabled = false; }
  });
  $auth('authForm').addEventListener('submit', async (event) => {
    event.preventDefault(); const submit = $auth('authSubmit'); submit.disabled = true; setMessage('Só um instante...');
    const identifier = $auth('authEmail').value.trim(), password = $auth('authPassword').value;
    const email = identifier;
    try {
      if (authMode === 'newpassword') {
        const confirm = $auth('authPasswordConfirm').value;
        if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        if (password !== confirm) throw new Error('As senhas não coincidem.');
        const { error } = await authClient.auth.updateUser({ password });
        if (error) throw error;
        await authClient.auth.signOut(); showAuth(); setMessage('Senha atualizada! Agora entre com sua nova senha.');
      } else if (authMode === 'signup') {
        const username = $auth('authUsername').value.trim().toLowerCase(), confirm = $auth('authPasswordConfirm').value;
        if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new Error('Use de 3 a 20 caracteres: letras sem acento, números ou _.');
        if (password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        if (password !== confirm) throw new Error('As senhas não coincidem.');
        const { data, error } = await authClient.auth.signUp({ email, password, options: { data: { username, display_name: username } } });
        if (error) throw error;
        if (data.session && data.user) showApp(data.user);
        else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setMode('login'); setMessage('Esse e-mail já foi usado. Se a confirmação ainda estiver pendente, use o botão Reenviar e-mail de confirmação.');
        } else { setMode('login'); setMessage('Conta criada! Confira seu e-mail e confirme o cadastro antes de entrar. Se o link vencer, use Reenviar e-mail de confirmação.'); } 
      } else if (authMode === 'recovery') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Digite um e-mail válido para recuperar sua senha.');
        const { error } = await authClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split('#')[0] });
        if (error) throw error;
        setMessage('Se esse e-mail estiver cadastrado, você receberá um link para redefinir a senha.');
      } else {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Digite um e-mail válido.');
        const { data, error } = await authClient.auth.signInWithPassword({ email, password });
        if (error) throw error; showApp(data.user);
      }
    } catch (error) {
      let message = error?.message || 'Não foi possível concluir. Tente novamente.';
      if (/duplicate key|unique constraint/i.test(message)) message = 'Esse nome de usuário já está em uso. Escolha outro.';
      if (/invalid login credentials/i.test(message)) message = 'E-mail ou senha incorretos.';
      setMessage(message, true);
    } finally { submit.disabled = false; }
  });
  const refreshPublicPageLink = async user => {
    const link = $auth('publicPageAddress');
    if (!link || !user) return;
    const { data } = await authClient.from('profiles').select('username').eq('id', user.id).single();
    if (data?.username) {
      const publicUrl = window.location.origin + window.location.pathname + '?perfil=' + encodeURIComponent(data.username);
      link.href = publicUrl;
      link.textContent = publicUrl;
    }
  };
  authClient.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      showAuth(); setMode('newpassword');
    }
    if (event === 'SIGNED_OUT') showAuth();
    if (event === 'SIGNED_IN' && session?.user) { refreshPublicPageLink(session.user).catch(() => {}); if (publicProfileName) showAuth(); else showApp(session.user); }
  });
  authClient.auth.getSession().then(({ data, error }) => {
    if (publicProfileName) { showAuth(); return; }
    if (error) { showAuth(); setMessage('Não foi possível verificar sua sessão. Entre novamente.', true); }
    else if (data.session?.user) { refreshPublicPageLink(data.session.user).catch(() => {}); showApp(data.session.user); } else showAuth();
  });
})();


// ===== GAZO GAMES: sistema de amizades =====
(() => {
  const client = window.gazoAuth;
  if (!client) return;
  const $f = id => document.getElementById(id);
  const state = { user: null, busy: false };
  const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const setStatus = (message, error=false) => { const el=$f('friendSearchStatus'); if(el){el.textContent=message;el.classList.toggle('is-error',error);} };
  const avatar = (profile) => profile.avatar_url ? `<img class="friend-avatar" src="${safe(profile.avatar_url)}" alt="">` : `<span class="friend-avatar friend-avatar-fallback">${safe((profile.display_name||profile.username||'?').slice(0,1).toUpperCase())}</span>`;
  const personName = p => safe(p.display_name || p.username || 'Jogador');
  const personMeta = p => p.username ? `@${safe(p.username)}` : 'Usuário GAZO';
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
        return `<article class="friend-row search-person">${avatar(p)}<div class="friend-person"><strong>${personName(p)}</strong><small>${personMeta(p)}</small>${p.bio?`<small class="friend-bio">${safe(p.bio)}</small>`:''}</div><div class="friend-actions"><button class="btn btn-ghost btn-small" data-view-profile="${p.id}">Ver perfil</button>${action}</div></article>`;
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
