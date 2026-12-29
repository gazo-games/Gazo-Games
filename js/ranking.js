/* GAZO GAMES — aba Ranking de Jogos: grade de cartões, editor de jogo/candidatos,
   alternância entre visualização detalhada/compacta e exportação de imagem. */
const grid = $('#gamesGrid'), dialog = $('#gameDialog'), form = $('#gameForm');
let editingId = null, draftSubs = [], mainImageData = null, mainImageFallback = null;
let rankingViewMode = 'detailed', rankingColumns = 8, editMode = false, listViewMode = false;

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

function renderSubs(){
  const host=$('#subsEditor');host.innerHTML='';
  draftSubs.forEach((s,i)=>{
    const el=document.createElement('div');el.className='sub-editor';
    el.innerHTML=`<div class="sub-editor-top"><strong>CANDIDATO ${i+1}</strong><div class="sub-editor-controls"><button type="button" class="sub-order-btn" data-sub-up="${i}" ${i===0?"disabled":""} aria-label="Mover candidato para cima" title="Subir">↑</button><button type="button" class="sub-order-btn" data-sub-down="${i}" ${i===draftSubs.length-1?"disabled":""} aria-label="Mover candidato para baixo" title="Descer">↓</button><button type="button" class="sub-remove" data-remove-sub="${i}">Remover</button></div></div><div class="sub-catalog"><strong>CATÁLOGO AMPLO</strong><input class="sub-catalog-query" data-sub-query="${i}" type="search" autocomplete="off" placeholder="Pesquisar jogo para este candidato..."><div class="sub-catalog-status" data-sub-status="${i}">Pesquise e selecione um resultado ou preencha manualmente.</div><div class="sub-catalog-results" data-sub-results="${i}"></div></div><label>Nome do candidato<input data-sub-name="${i}" maxlength="100" value="${esc(s.name||'')}" placeholder="Nome do jogo"></label><label>Capa do candidato<input data-sub-file="${i}" type="file" accept="image/*"></label><label class="tier-field">Classificação do candidato${tierSelect(s.rank||'','data-sub-rank="'+i+'"')}</label><div class="preview-note">${s.cover?'Capa atual mantida.':'Nenhuma capa selecionada'}</div>`;
    host.appendChild(el);
  });
}

$('#addGameBtn').onclick=$('#emptyAddBtn').onclick=()=>openEditor();
$('#closeDialog').onclick=$('#cancelDialog').onclick=()=>dialog.close();
$('#addSubBtn').onclick=()=>{draftSubs.push({name:'',cover:null,rank:''});renderSubs()};
$('#gameCover').onchange=e=>{const file=e.target.files[0];if(file){mainImageFallback=null;$('#mainPreview').textContent='Nova capa selecionada. Ela será enviada à nuvem ao concluir.'}};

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
  if(!editingId && games.length>=100){showToast('O limite do ranking é 100 jogos.');return}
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

$('#rankingViewMode').addEventListener('change',e=>{rankingViewMode=e.target.value==='compact'?'compact':'detailed';render();save()});
$('#rankingColumns').addEventListener('change',e=>{const value=Number(e.target.value);rankingColumns=[4,5,6,8,10].includes(value)?value:8;render();save()});
$('#rankingEditMode').addEventListener('click',()=>{editMode=!editMode;render()});
$('#rankingListView').addEventListener('click',()=>{listViewMode=!listViewMode;render()});

// Exportação do ranking como uma imagem PNG, para compartilhar fora do site.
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
