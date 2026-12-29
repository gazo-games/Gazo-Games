/* GAZO GAMES — leitura e gravação de tudo que fica salvo neste navegador:
   ranking, listas, Sobre Você, cor do tema e preferências de visualização.
   Um único lugar monta e lê esse "pacote" de dados (antes havia duas versões
   de save()/load(), uma por cima da outra; agora é só uma). */

let games = [], customLists = [], aboutAnswers = {};
let aboutQuestions = ['Paixão recente','Franquia favorita','Melhor trilha sonora','Protagonista favorito','Coadjuvante favorito','Antagonista favorito','Melhor história','Melhor gameplay','Não jogou, mas gostaria','Você ama, todos odeiam','Você odeia, todos amam','Melhor arte/visual','Maior surpresa','Maior decepção','Jogo da infância','Jogo relaxante','Jogo estressante','Sempre joga de novo'];
let rankingViewMode = 'detailed', rankingColumns = 8;

function storageKey(){ return window.gazoStorageKey || 'gameRankingData' }
function themeKey(){ return window.gazoThemeKey || 'gazoTheme' }

function currentPayload(){
  return {
    format:'gazo-games-backup', version:2,
    title:$('#rankingTitle').textContent.trim(),
    games, customLists, aboutQuestions, aboutAnswers,
    theme: localStorage.getItem(themeKey()) || '#e44747',
    rankingViewMode, rankingColumns
  };
}

// notify=true mostra o aviso "salvo neste aparelho"; notify=false (usada ao
// digitar, por exemplo) salva do mesmo jeito mas sem interromper com um aviso
// a cada letra digitada.
function persist(notify){
  try{
    localStorage.setItem(storageKey(), JSON.stringify(currentPayload()));
    window.dispatchEvent(new CustomEvent('gazo:local-save'));
    if(notify) showToast('GAZO GAMES salvo neste aparelho!');
  }catch(e){
    if(notify) showToast('Não foi possível salvar. Verifique o espaço disponível para imagens.');
  }
}
function save(){ persist(true) }
function saveQuiet(){ persist(false) }

function load(){
  try{
    const d=JSON.parse(localStorage.getItem(storageKey())||'{}');
    games=Array.isArray(d.games)?d.games:[];
    customLists=Array.isArray(d.customLists)?d.customLists:[];
    aboutAnswers=d.aboutAnswers&&typeof d.aboutAnswers==='object'?d.aboutAnswers:{};
    if(Array.isArray(d.aboutQuestions)&&d.aboutQuestions.length) aboutQuestions=d.aboutQuestions.map(q=>String(q||'').trim()).filter(Boolean);
    if(d.title) $('#rankingTitle').textContent=d.title;
    rankingViewMode = d.rankingViewMode==='compact' ? 'compact' : 'detailed';
    rankingColumns = [4,5,6,8,10].includes(Number(d.rankingColumns)) ? Number(d.rankingColumns) : 8;
    applyTheme(d.theme || localStorage.getItem(themeKey()) || '#e44747');
  }catch(e){
    games=[];customLists=[];aboutAnswers={};rankingViewMode='detailed';rankingColumns=8;
  }
  render(); renderLists(); renderAbout();
}

function applyTheme(color){
  if(!/^#[0-9a-f]{6}$/i.test(color)) color='#e44747';
  document.documentElement.style.setProperty('--red', color);
  const picker=$('#themeColor'); if(picker) picker.value=color;
  localStorage.setItem(themeKey(), color);
}

$('#saveBtn').onclick = save;
$('#rankingTitle').onblur = () => save();
$('#themeColor').addEventListener('input', e => applyTheme(e.target.value));
$('#themeToggle').onclick = () => $('#themeColor').click();

document.querySelectorAll('[data-tab]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.tab-btn').forEach(x=>x.classList.toggle('active',x.dataset.tab===btn.dataset.tab));
  document.querySelectorAll('.tab-page').forEach(x=>x.classList.toggle('active',x.id===({ranking:'rankingPage',lists:'listsPage',friends:'friendsPage',about:'aboutPage'}[btn.dataset.tab])));
}));

// Backup completo (lê também o formato antigo do Game Ranking, que só tinha "games").
$('#backupBtn').onclick=()=>{
  downloadBlob(new Blob([JSON.stringify(currentPayload(),null,2)],{type:'application/json'}),'gazo-games-backup.json');
  showToast('Backup completo baixado!');
};
$('#importBtn').onclick=()=>$('#backupFile').click();
$('#backupFile').onchange=async e=>{
  const f=e.target.files[0];
  if(!f)return;
  try{
    const d=JSON.parse(await f.text());
    if(!Array.isArray(d.games))throw Error('Arquivo de backup inválido.');
    if(confirm('Importar este backup? Os dados atuais serão substituídos.')){
      games=d.games;
      customLists=Array.isArray(d.customLists)?d.customLists:[];
      aboutAnswers=d.aboutAnswers&&typeof d.aboutAnswers==='object'?d.aboutAnswers:{};
      if(Array.isArray(d.aboutQuestions)&&d.aboutQuestions.length) aboutQuestions=d.aboutQuestions.map(q=>String(q||'').trim()).filter(Boolean);
      $('#rankingTitle').textContent=d.title||'Meu ranking de games';
      applyTheme(d.theme||'#e44747');
      render();renderLists();renderAbout();save();
      showToast('Backup importado!');
    }
  }catch(err){showToast(err.message||'Não foi possível importar.')}
  e.target.value='';
};
