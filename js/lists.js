/* GAZO GAMES — aba Listas: listas personalizadas, com seções e itens livres. */
let editingListId=null;

function renderLists(){
  const host=$('#customLists');host.innerHTML='';$('#listsEmpty').classList.toggle('show',customLists.length===0);
  customLists.forEach(list=>{
    const card=document.createElement('article');card.className='custom-list-card';
    card.innerHTML=`<div class="custom-list-head"><h2>${esc(list.title)}</h2><div><button class="icon-btn" data-list-edit="${esc(list.id)}">Editar</button> <button class="icon-btn" data-list-delete="${esc(list.id)}">Excluir</button></div></div>`;
    (list.sections||[]).forEach(sec=>{
      const section=document.createElement('section');section.className='list-section';
      section.innerHTML=`<h3>${esc(sec.title)}</h3><div class="list-items"></div>`;
      const items=section.querySelector('.list-items');
      (sec.items||[]).forEach(item=>{
        const row=document.createElement('div');row.className='list-item';
        row.innerHTML=`${item.cover?`<img src="${esc(item.cover)}" data-fallback="${esc(item.coverFallback||'')}" alt="">`:'<div class="list-item-placeholder">＋</div>'}<strong>${esc(item.name)}</strong>${tierBadge(item.rank||'')}${item.tag?`<span class="custom-tag">${esc(item.tag)}</span>`:''}`;
        const coverImg=row.querySelector('img[data-fallback]');if(coverImg)coverImg.addEventListener('error',()=>{if(coverImg.dataset.fallback&&coverImg.src!==coverImg.dataset.fallback){coverImg.src=coverImg.dataset.fallback}else coverImg.remove()});
        items.appendChild(row);
      });
      card.appendChild(section);
    });
    host.appendChild(card);
  });
}

function openListEditor(id=null){
  editingListId=id;const list=customLists.find(x=>x.id===id);
  $('#listTitleInput').value=list?.title||'';$('#listDialogTitle').textContent=list?'Editar lista':'Criar lista';
  const host=$('#listSectionsEditor');host.innerHTML='';
  (list?.sections||[{title:'',items:[]}]).forEach(sec=>addSectionEditor(sec));
  $('#listDialog').showModal();
}

function addSectionEditor(section={title:'',items:[]}){
  const host=$('#listSectionsEditor'),wrap=document.createElement('div');wrap.className='section-editor';
  wrap.innerHTML=`<div class="section-editor-head"><input class="section-title-input" placeholder="Nome da seção (opcional)" maxlength="80" value="${esc(section.title||'')}"><button type="button" class="icon-btn remove-section">Remover seção</button></div><div class="section-items"></div><button type="button" class="btn btn-ghost add-list-item">＋ Adicionar item</button>`;
  const items=wrap.querySelector('.section-items');
  (section.items||[]).forEach(item=>addListItem(items,item));
  wrap.querySelector('.add-list-item').onclick=()=>addListItem(items);
  wrap.querySelector('.remove-section').onclick=()=>wrap.remove();
  host.appendChild(wrap);
  updateListItemMoveButtons(items);
}

function addListItem(host,item={}){
  const row=document.createElement('div');const itemId=uid();row.className='list-item-editor';row.dataset.listItemId=itemId;
  row.innerHTML=`<div class="list-item-search"><input class="list-catalog-query" data-list-query="${itemId}" type="search" autocomplete="off" placeholder="Pesquisa inteligente: procure um jogo..."><div class="list-catalog-status" data-list-status="${itemId}">Pesquise para encontrar o jogo e preencher nome e capa automaticamente, ou digite manualmente.</div><div class="list-catalog-results" data-list-results="${itemId}"></div></div><input class="item-name" placeholder="Nome do item" maxlength="100" value="${esc(item.name||'')}"><input class="item-tag" placeholder="Quadradinho/rótulo opcional" maxlength="40" value="${esc(item.tag||'')}"><label class="item-image-label">Imagem<input class="item-image" type="file" accept="image/*"></label><input type="hidden" class="item-cover" value="${esc(item.cover||'')}"><input type="hidden" class="item-cover-fallback" value="${esc(item.coverFallback||'')}"><label class="item-rank-label">Classificação${tierSelect(item.rank||'','class="item-rank"')}</label><div class="list-item-order"><button type="button" class="icon-btn move-list-item-up" aria-label="Mover item para cima" title="Mover para cima">↑</button><button type="button" class="icon-btn move-list-item-down" aria-label="Mover item para baixo" title="Mover para baixo">↓</button></div><button type="button" class="icon-btn remove-item">×</button>`;
  row.querySelector('.item-image').onchange=async e=>{try{row.querySelector('.item-cover').value=await readOptimizedImage(e.target.files[0])||'';row.querySelector('.item-cover-fallback').value='';showToast('Imagem otimizada para compartilhar com seus amigos.')}catch(err){showToast(err.message)}};
  row.querySelector('.remove-item').onclick=()=>{row.remove();updateListItemMoveButtons(host)};
  host.appendChild(row);updateListItemMoveButtons(host);
}

function updateListItemMoveButtons(host){
  const rows=[...host.querySelectorAll(':scope > .list-item-editor')];
  rows.forEach((row,i)=>{const up=row.querySelector('.move-list-item-up'),down=row.querySelector('.move-list-item-down');if(up)up.disabled=i===0;if(down)down.disabled=i===rows.length-1});
}

$('#listSectionsEditor').addEventListener('click',e=>{
  const up=e.target.closest('.move-list-item-up'),down=e.target.closest('.move-list-item-down');
  if(!up&&!down)return;
  const row=e.target.closest('.list-item-editor'),host=row?.parentElement;
  if(!row||!host)return;
  if(up&&row.previousElementSibling)host.insertBefore(row,row.previousElementSibling);
  if(down&&row.nextElementSibling)host.insertBefore(row.nextElementSibling,row);
  updateListItemMoveButtons(host);
});

let listSearchTimers=new Map();
$('#listSectionsEditor').oninput=e=>{const queryId=e.target.dataset.listQuery;if(queryId===undefined)return;clearTimeout(listSearchTimers.get(queryId));const q=e.target.value.trim();const status=$(`[data-list-status="${queryId}"]`),results=$(`[data-list-results="${queryId}"]`);if(q.length<2){if(status)status.textContent='Digite pelo menos 2 letras para pesquisar.';if(results)results.innerHTML='';return}listSearchTimers.set(queryId,setTimeout(()=>searchCatalog(q,null,queryId),350))};
$('#listSectionsEditor').onkeydown=e=>{const queryId=e.target.dataset.listQuery;if(queryId!==undefined&&e.key==='Enter'){e.preventDefault();clearTimeout(listSearchTimers.get(queryId));searchCatalog(e.target.value,null,queryId)}};
$('#createListBtn').onclick=()=>{openListEditor();$('#listTitleInput').value=$('#newListName').value.trim();$('#newListName').value=''};
$('#addSectionBtn').onclick=()=>addSectionEditor();
$('#closeListDialog').onclick=$('#cancelListDialog').onclick=()=>$('#listDialog').close();
$('#listForm').onsubmit=e=>{
  e.preventDefault();
  const sections=[...$('#listSectionsEditor').children].map(el=>({
    title:el.querySelector('.section-title-input').value.trim(),
    items:[...el.querySelectorAll('.list-item-editor')].map(r=>({
      name:r.querySelector('.item-name').value.trim(),
      tag:r.querySelector('.item-tag').value.trim(),
      cover:r.querySelector('.item-cover').value||null,
      coverFallback:r.querySelector('.item-cover-fallback').value||null,
      rank:r.querySelector('.item-rank').value||''
    })).filter(x=>x.name)
  })).filter(s=>s.title||s.items.length);
  const data={id:editingListId||uid(),title:$('#listTitleInput').value.trim(),sections};
  if(!data.title){showToast('Dê um nome à lista.');return}
  if(editingListId)customLists=customLists.map(x=>x.id===editingListId?data:x);else customLists.push(data);
  $('#listDialog').close();renderLists();save();
};
$('#customLists').onclick=e=>{
  const edit=e.target.closest('[data-list-edit]'),del=e.target.closest('[data-list-delete]');
  if(edit)openListEditor(edit.dataset.listEdit);
  if(del&&confirm('Excluir esta lista?')){customLists=customLists.filter(x=>x.id!==del.dataset.listDelete);renderLists();save()}
};
