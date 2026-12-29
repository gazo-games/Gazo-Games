/* GAZO GAMES — funções pequenas e genéricas, usadas por várias áreas do site. */
const $ = s => document.querySelector(s);
let toastTimer;

function showToast(msg){
  const t=$('#toast');
  t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'),2300);
}

// Neutraliza qualquer código escondido em texto vindo de fora (nome de jogo,
// biografia, endereço de imagem...) antes de colocar na página.
function esc(s=''){
  return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function uid(){return 'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}

function downloadBlob(blob,name){
  const a=document.createElement('a');
  const url=URL.createObjectURL(blob);
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}

function loadImage(src){
  return new Promise(resolve=>{
    const im=new Image();
    im.onload=()=>resolve(im);
    im.onerror=()=>resolve(null);
    im.src=src;
  });
}

function readImage(file){
  return new Promise((resolve,reject)=>{
    if(!file){resolve(null);return}
    if(!file.type.startsWith('image/')){reject(new Error('Escolha um arquivo de imagem.'));return}
    const r=new FileReader();
    r.onload=()=>resolve(r.result);
    r.onerror=reject;
    r.readAsDataURL(file);
  });
}

// Redimensiona e comprime a imagem antes de guardar, para não pesar o backup
// nem a sincronização com a nuvem.
function readOptimizedImage(file){
  return new Promise((resolve,reject)=>{
    if(!file){resolve(null);return}
    if(!file.type.startsWith('image/')){reject(new Error('Escolha um arquivo de imagem.'));return}
    if(file.size>20*1024*1024){reject(new Error('Escolha uma imagem de até 20 MB.'));return}
    const reader=new FileReader();
    reader.onerror=reject;
    reader.onload=()=>{
      const img=new Image();
      img.onerror=()=>reject(new Error('Não foi possível abrir a imagem.'));
      img.onload=()=>{
        const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        resolve(canvas.toDataURL('image/jpeg',.84));
      };
      img.src=reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Envia a capa de um jogo (ou candidato) direto para o armazenamento do
// Supabase, e devolve o endereço público da imagem já salva.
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

// Classificações possíveis de um jogo, candidato ou item de lista.
const tierValues=['S+','S','A+','A','B+','B','C+','C','D','E','F','N'];
function tierClass(value){return tierValues.includes(value)?'tier-'+value.replace('+','plus'):''}
function tierBadge(value){return value?`<span class="tier-badge ${tierClass(value)}">${esc(value)}</span>`:''}
function tierSelect(value='',attrs=''){
  return `<select ${attrs}>${['',...tierValues].map(v=>`<option value="${v}" ${value===v?'selected':''}>${v||'Sem classificação'}</option>`).join('')}</select>`;
}

// Abreviação curta do nome de um candidato, para caber na visualização compacta.
function candidateAbbr(name=''){
  const words=String(name).trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if(!words.length)return '—';
  const nums=words.filter(w=>/^\d+$/.test(w)).join('');
  const meaningful=words.filter(w=>!/^\d+$/.test(w)&&!['the','of','and','a','an','da','de','do','dos','das'].includes(w.toLowerCase()));
  return (meaningful.length<=1?(meaningful[0]||words[0]).slice(0,8):meaningful.slice(0,4).map(w=>Array.from(w)[0]).join('')).toUpperCase()+nums;
}
