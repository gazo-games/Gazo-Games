/* GAZO GAMES — aba Sobre Você: fichas de perguntas, com resposta e imagem,
   totalmente editáveis (título, adicionar e remover fichas). */

function renderAbout(){
  const host=$('#aboutGrid');host.innerHTML='';
  aboutQuestions.forEach((q,i)=>{
    const data=aboutAnswers[i]||{};
    const card=document.createElement('article');card.className='about-card';
    card.innerHTML=`<div class="about-card-heading"><input class="about-title-input" data-about-title="${i}" maxlength="70" aria-label="Título da ficha" value="${esc(q)}"><label class="about-image-edit about-image-edit-outside" title="${data.image?'Trocar imagem':'Adicionar imagem'}" aria-label="${data.image?'Trocar imagem':'Adicionar imagem'}">✎<input type="file" accept="image/*" data-about-image="${i}"></label><button type="button" class="about-remove-card" data-about-remove="${i}" title="Remover ficha" aria-label="Remover ficha">×</button></div><input data-about-answer="${i}" maxlength="160" placeholder="Sua resposta..." value="${esc(data.answer||'')}"><div class="about-image-drop" data-about-drop="${i}">${data.image?`<img class="about-image" src="${esc(data.image)}" alt="Imagem para ${esc(q)}">`:`<label class="about-image-label">＋ Adicionar imagem<input type="file" accept="image/*" data-about-image="${i}"></label><span class="about-drop-hint">ou arraste uma imagem para cá</span>`}</div>`;
    host.appendChild(card);
  });
  const add=document.createElement('button');add.type='button';add.className='about-add-card';add.textContent='＋ Adicionar ficha';
  add.onclick=()=>{
    if(aboutQuestions.length>=60){showToast('Você atingiu o limite de 60 fichas.');return}
    aboutQuestions.push('Nova ficha');aboutAnswers[aboutQuestions.length-1]={};renderAbout();
    const input=host.querySelector('[data-about-title="'+(aboutQuestions.length-1)+'"]');input?.focus();input?.select();save();
  };
  host.appendChild(add);
}

async function setAboutImage(index,file){
  if(!file)return;
  if(!file.type.startsWith('image/')){showToast('Escolha um arquivo de imagem.');return}
  try{
    aboutAnswers[index]=aboutAnswers[index]||{};
    aboutAnswers[index].image=await readOptimizedImage(file);
    renderAbout();save();
  }catch(err){showToast(err.message)}
}

$('#aboutGrid').onchange=async e=>{const i=e.target.dataset.aboutImage;if(i===undefined)return;await setAboutImage(+i,e.target.files[0])};
$('#aboutGrid').ondragover=e=>{const zone=e.target.closest('[data-about-drop]');if(!zone)return;e.preventDefault();zone.classList.add('is-dragging')};
$('#aboutGrid').ondragleave=e=>{const zone=e.target.closest('[data-about-drop]');if(!zone)return;if(!zone.contains(e.relatedTarget))zone.classList.remove('is-dragging')};
$('#aboutGrid').ondrop=async e=>{const zone=e.target.closest('[data-about-drop]');if(!zone)return;e.preventDefault();zone.classList.remove('is-dragging');const file=e.dataTransfer?.files?.[0];if(file)await setAboutImage(+zone.dataset.aboutDrop,file)};
$('#aboutGrid').onclick=e=>{
  const b=e.target.closest('[data-about-remove]');if(!b)return;
  const i=+b.dataset.aboutRemove;
  if(!confirm('Remover esta ficha do Sobre Você?'))return;
  aboutQuestions.splice(i,1);
  const next={};Object.keys(aboutAnswers).forEach(k=>{const n=+k;if(n<i)next[n]=aboutAnswers[k];else if(n>i)next[n-1]=aboutAnswers[k]});
  aboutAnswers=next;renderAbout();save();
};
$('#aboutGrid').oninput=e=>{
  const ti=e.target.dataset.aboutTitle;
  if(ti!==undefined){aboutQuestions[+ti]=e.target.value;saveQuiet();return}
  const i=e.target.dataset.aboutAnswer;if(i===undefined)return;
  aboutAnswers[i]=aboutAnswers[i]||{};aboutAnswers[i].answer=e.target.value;saveQuiet();
};
