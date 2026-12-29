/* GAZO GAMES — autenticação por e-mail e senha (Supabase Auth), perfil da
   conta e a rota de visitante público (?perfil=usuario). */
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
    $auth('profileUsername').value = data.username || ''; $auth('profileDisplayName').value = data.display_name || '';
    const publicPageAddress = $auth('publicPageAddress');
    if (publicPageAddress && data.username) {
      const publicUrl = window.location.origin + window.location.pathname + '?perfil=' + encodeURIComponent(data.username);
      publicPageAddress.href = publicUrl; publicPageAddress.textContent = publicUrl;
    }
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
