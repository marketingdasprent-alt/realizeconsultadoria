// Realize Mail para Windows: uma janela própria com email.realizeconsultadoria.pt.
//
// O conteúdo é o site (cada publicação chega sozinha, sem reinstalar). A app acrescenta o que um
// separador do browser não tem: ícone na área de notificação (fechar a janela não sai), abrir
// com o Windows, número de não lidos no ícone da barra de tarefas, aviso do Windows quando chega
// email novo, ser a app de email padrão (ligações "mailto:"), guardar uma cópia protegida dos
// emails neste computador (abrem sem esperar pelo servidor) e atualizar-se sozinha.
//
// Gerar o instalador: npm install && npm run build:win (sai em dist/).
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  clipboard,
  ipcMain,
  nativeImage,
  safeStorage,
  session,
  shell,
} = require('electron');

const APP_URL = 'https://email.realizeconsultadoria.pt/';
const APP_ORIGIN = new URL(APP_URL).origin;
const APP_ID = 'pt.realizeconsultadoria.mail';
const NAME = 'Realize Mail';
// Fora do app.asar: o Windows lê o .ico diretamente do disco (área de notificação, avisos).
const ICON = app.isPackaged
  ? path.join(process.resourcesPath, 'icon.ico')
  : path.join(__dirname, '..', 'build', 'icon.ico');
const HIDDEN_ARG = '--hidden';
const OFFLINE_FILE = path.join(__dirname, 'offline.html');
const OFFLINE_URL = require('node:url').pathToFileURL(OFFLINE_FILE).href;
const PRELOAD = path.join(__dirname, 'preload.js');

// Páginas que podem abrir dentro da app: o Realize Mail, a entrada da Microsoft e do Google e o
// regresso pelo servidor (mail-login/mail-oauth). Tudo o resto abre no browser.
const INSIDE_HOSTS = ['jvvnsoasylusbmxfotci.supabase.co'];
const INSIDE_SUFFIXES = [
  '.microsoftonline.com',
  '.microsoft.com',
  '.live.com',
  '.msauth.net',
  '.msftauth.net',
  '.office.com',
  'accounts.google.com',
];

/** @type {BrowserWindow | null} */
let win = null;
/** @type {Tray | null} */
let tray = null;
let quitting = false;
let unread = 0;
// Ao abrir ou recarregar, o número que chega é o que já havia: não é email novo, não avisa.
let quietUntil = 0;
const QUIET_MS = 20_000;
/** @type {string | null} */
let pendingMailto = null;
/** Versão nova já descarregada (instala-se ao sair ou com "Reiniciar para atualizar"). */
let updateReady = null;
/** @type {import('electron-updater').AppUpdater | null} */
let updater = null;

// ---- Preferências (abrir com o Windows, aviso de "continua aberto") -------------------------
const prefsFile = () => path.join(app.getPath('userData'), 'preferencias.json');
const readPrefs = () => {
  try {
    return JSON.parse(fs.readFileSync(prefsFile(), 'utf8'));
  } catch {
    return {};
  }
};
const savePrefs = patch => {
  try {
    fs.writeFileSync(prefsFile(), JSON.stringify({ ...readPrefs(), ...patch }, null, 2));
  } catch {
    // Sem escrita no perfil: a app funciona na mesma, só não guarda a escolha.
  }
};

const setOpenAtLogin = on => {
  app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: [HIDDEN_ARG] });
  savePrefs({ openAtLogin: on });
};

// ---- Endereços --------------------------------------------------------------------------------
const parse = url => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};
const isApp = url => parse(url)?.origin === APP_ORIGIN;
const opensInside = url => {
  const target = parse(url);
  if (!target || target.protocol !== 'https:') return false;
  if (target.origin === APP_ORIGIN || INSIDE_HOSTS.includes(target.hostname)) return true;
  return INSIDE_SUFFIXES.some(
    suffix => target.hostname === suffix.replace(/^\./, '') || target.hostname.endsWith(suffix)
  );
};
const openOutside = url => {
  const target = parse(url);
  // Só páginas web e telefones: nada de ficheiros locais nem outros programas.
  if (target && ['https:', 'http:', 'tel:'].includes(target.protocol))
    void shell.openExternal(target.href);
};
const mailtoFrom = argv => argv.find(arg => /^mailto:/i.test(arg)) ?? null;

/** Abre um endereço na janela; uma falha de rede já é tratada em did-fail-load (página sem ligação). */
const load = url => win?.loadURL(url).catch(() => undefined);

// ---- Janela -----------------------------------------------------------------------------------
const showWindow = () => {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
};

/** Ligação "mailto:": abre uma mensagem nova no Realize Mail (o site trata ?mailto=). */
const openMailto = link => {
  const target = `${APP_URL}?mailto=${encodeURIComponent(link)}`;
  if (!win) {
    pendingMailto = link;
    return createWindow();
  }
  showWindow();
  const current = win.webContents.getURL();
  if (isApp(current)) {
    // Já aberto: muda só o endereço (sem recarregar e sem perder o que está a ser escrito).
    void win.webContents
      .executeJavaScript(
        `history.pushState(null, '', ${JSON.stringify(
          `/?mailto=${encodeURIComponent(link)}`
        )}); dispatchEvent(new PopStateEvent('popstate'));`
      )
      .catch(() => load(target));
  } else {
    load(target);
  }
};

const webPreferences = () => ({
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  preload: PRELOAD,
  spellcheck: true,
  // Escondida na área de notificação continua a ver o email novo.
  backgroundThrottling: false,
});

const createWindow = (hidden = false) => {
  const prefs = readPrefs();
  const bounds = prefs.bounds ?? {};
  win = new BrowserWindow({
    width: bounds.width ?? 1280,
    height: bounds.height ?? 820,
    x: bounds.x,
    y: bounds.y,
    minWidth: 380,
    minHeight: 500,
    title: NAME,
    icon: ICON,
    show: false,
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    webPreferences: webPreferences(),
  });
  win.setMenu(null);
  if (prefs.maximized) win.maximize();
  win.once('ready-to-show', () => {
    if (!hidden) win?.show();
  });

  const first = pendingMailto;
  pendingMailto = null;
  load(first ? `${APP_URL}?mailto=${encodeURIComponent(first)}` : APP_URL);

  const contents = win.webContents;
  guardNavigation(contents);
  contents.on('context-menu', (_event, params) => showContextMenu(contents, params));
  contents.on('before-input-event', (event, input) => handleKeys(contents, event, input));

  // Sem rede ou o site não responde: página própria, que tenta outra vez sozinha.
  contents.on('did-fail-load', (_event, code, _description, url, isMainFrame) => {
    if (!isMainFrame || code === -3 || !isApp(url)) return; // -3: navegação cancelada
    win?.loadFile(OFFLINE_FILE).catch(() => undefined);
  });
  contents.on('render-process-gone', () => load(APP_URL));
  contents.on('did-navigate', () => {
    quietUntil = Date.now() + QUIET_MS;
  });

  // "(3) Realize Mail": número no ícone da barra de tarefas e aviso quando sobe.
  win.on('page-title-updated', (_event, title) => updateUnread(title));

  win.on('close', event => {
    if (quitting || !tray) return;
    event.preventDefault();
    saveBounds();
    win?.hide();
    if (!readPrefs().trayNoticeShown && Notification.isSupported()) {
      new Notification({
        title: NAME,
        body: 'Continua aberto na área de notificação, para avisar quando chegar email. Para sair, clique com o botão direito no ícone e escolha Sair.',
        icon: ICON,
      }).show();
      savePrefs({ trayNoticeShown: true });
    }
  });
  win.on('closed', () => {
    win = null;
  });
  return win;
};

const saveBounds = () => {
  if (!win || win.isDestroyed()) return;
  savePrefs({
    maximized: win.isMaximized(),
    bounds: win.isMaximized() ? readPrefs().bounds : win.getBounds(),
  });
};

/** Navegação e janelas novas: o que é do Realize fica cá dentro, o resto vai para o browser. */
const guardNavigation = contents => {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^mailto:/i.test(url)) {
      openMailto(url);
      return { action: 'deny' };
    }
    // Janelas do próprio Realize Mail (ler num email à parte, mensagem noutra janela).
    if (url === 'about:blank' || url === '' || isApp(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          icon: ICON,
          autoHideMenuBar: true,
          backgroundColor: '#ffffff',
          webPreferences: webPreferences(),
        },
      };
    }
    openOutside(url);
    return { action: 'deny' };
  });
  contents.on('did-create-window', child => {
    child.setMenu(null);
    guardNavigation(child.webContents);
    child.webContents.on('context-menu', (_event, params) =>
      showContextMenu(child.webContents, params)
    );
  });
  const guard = (event, url) => {
    if (/^mailto:/i.test(url)) {
      event.preventDefault();
      openMailto(url);
    } else if (!opensInside(url) && url !== OFFLINE_URL) {
      event.preventDefault();
      openOutside(url);
    }
  };
  contents.on('will-navigate', guard);
  contents.on('will-redirect', guard);
};

// ---- Teclas (sem menu, as do browser não existem) ------------------------------------------
const handleKeys = (contents, event, input) => {
  if (input.type !== 'keyDown') return;
  const ctrl = input.control || input.meta;
  const key = input.key.toLowerCase();
  if (key === 'f5' || (ctrl && key === 'r')) {
    event.preventDefault();
    if (input.shift || (ctrl && key === 'f5')) contents.reloadIgnoringCache();
    else contents.reload();
  } else if (ctrl && (key === '+' || key === '=')) {
    event.preventDefault();
    contents.setZoomLevel(Math.min(contents.getZoomLevel() + 0.5, 4));
  } else if (ctrl && key === '-') {
    event.preventDefault();
    contents.setZoomLevel(Math.max(contents.getZoomLevel() - 0.5, -3));
  } else if (ctrl && key === '0') {
    event.preventDefault();
    contents.setZoomLevel(0);
  } else if (input.alt && key === 'arrowleft' && contents.navigationHistory.canGoBack()) {
    event.preventDefault();
    contents.navigationHistory.goBack();
  }
};

// ---- Menu do botão direito (sem ele não há copiar/colar com o rato) ------------------------
const showContextMenu = (contents, params) => {
  const items = [];
  for (const word of params.dictionarySuggestions ?? []) {
    items.push({ label: word, click: () => contents.replaceMisspelling(word) });
  }
  if (params.misspelledWord) {
    items.push({
      label: 'Adicionar ao dicionário',
      click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
    });
    items.push({ type: 'separator' });
  }
  if (params.linkURL) {
    const isMail = /^mailto:/i.test(params.linkURL);
    items.push(
      isMail
        ? { label: 'Escrever para este endereço', click: () => openMailto(params.linkURL) }
        : { label: 'Abrir ligação no browser', click: () => openOutside(params.linkURL) },
      {
        label: isMail ? 'Copiar endereço de email' : 'Copiar endereço da ligação',
        click: () =>
          clipboard.writeText(
            isMail ? params.linkURL.replace(/^mailto:/i, '').split('?')[0] : params.linkURL
          ),
      },
      { type: 'separator' }
    );
  }
  if (params.mediaType === 'image' && params.srcURL) {
    items.push(
      { label: 'Copiar imagem', click: () => contents.copyImageAt(params.x, params.y) },
      { label: 'Guardar imagem como…', click: () => contents.downloadURL(params.srcURL) },
      { type: 'separator' }
    );
  }
  const can = params.editFlags;
  if (params.isEditable) {
    items.push(
      { label: 'Desfazer', role: 'undo', enabled: can.canUndo },
      { label: 'Refazer', role: 'redo', enabled: can.canRedo },
      { type: 'separator' },
      { label: 'Cortar', role: 'cut', enabled: can.canCut },
      { label: 'Copiar', role: 'copy', enabled: can.canCopy },
      { label: 'Colar', role: 'paste', enabled: can.canPaste },
      { label: 'Colar sem formatação', role: 'pasteAndMatchStyle', enabled: can.canPaste },
      { type: 'separator' },
      { label: 'Selecionar tudo', role: 'selectAll' }
    );
  } else if (params.selectionText.trim()) {
    items.push({ label: 'Copiar', role: 'copy' });
  }
  while (items.length && items[items.length - 1].type === 'separator') items.pop();
  if (items.length) Menu.buildFromTemplate(items).popup();
};

// ---- Não lidos: ícone da barra de tarefas, área de notificação e aviso ----------------------
const badgeImage = async count => {
  if (!win) return null;
  const text = count > 99 ? '99+' : String(count);
  // Desenhado pela própria página (tem canvas); só sai uma imagem PNG.
  const dataUrl = await win.webContents
    .executeJavaScript(
      `(() => {
        const c = document.createElement('canvas'); c.width = 32; c.height = 32;
        const g = c.getContext('2d');
        g.fillStyle = '#dc2626'; g.beginPath(); g.arc(16, 16, 16, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold ' + (${JSON.stringify(text)}.length > 2 ? 13 : 18) + 'px Segoe UI, Arial, sans-serif';
        g.fillText(${JSON.stringify(text)}, 16, 17);
        return c.toDataURL('image/png');
      })()`
    )
    .catch(() => null);
  return typeof dataUrl === 'string' ? nativeImage.createFromDataURL(dataUrl) : null;
};

const updateUnread = async title => {
  const match = /^\((\d+)\+?\)/.exec(title ?? '');
  const count = match ? Number(match[1]) : 0;
  const grew = count > unread && Date.now() > quietUntil;
  unread = count;
  tray?.setToolTip(count ? `${NAME}: ${count} por ler` : NAME);
  if (!win) return;
  if (count) {
    const image = await badgeImage(count);
    if (image && win && !win.isDestroyed()) win.setOverlayIcon(image, `${count} emails por ler`);
  } else {
    win.setOverlayIcon(null, '');
  }
  // Email novo com a janela escondida ou em segundo plano: a barra pisca. O aviso do Windows, com
  // quem enviou e o assunto, pede-o o site (rm:notify), um por email.
  if (grew && !win.isFocused()) win.flashFrame(true);
};

// ---- Avisos de email novo (pedidos pelo site) --------------------------------------------------
const NOTICE_TITLE_MAX = 120;
const NOTICE_BODY_MAX = 240;
// Travão contra uma rajada: o servidor já junta mais de 3 emails num só aviso.
const NOTICE_BURST = 10;
const NOTICE_WINDOW_MS = 60_000;
/** @type {number[]} */
let noticeTimes = [];
// Guardados até fecharem: sem referência, o Electron pode perder o clique no aviso.
/** @type {Set<Notification>} */
const liveNotices = new Set();

/** Texto de uma linha, sem caracteres de controlo, cortado ao tamanho do aviso. */
const noticeText = (value, max) => {
  if (typeof value !== 'string') return '';
  const text = value
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

const showMailNotice = notice => {
  if (!Notification.isSupported() || !notice || typeof notice !== 'object') return;
  const title = noticeText(notice.title, NOTICE_TITLE_MAX) || 'Email novo';
  const body = noticeText(notice.body, NOTICE_BODY_MAX);
  const now = Date.now();
  noticeTimes = noticeTimes.filter(time => now - time < NOTICE_WINDOW_MS);
  if (noticeTimes.length >= NOTICE_BURST) return;
  noticeTimes.push(now);

  const shown = new Notification({ title, body, icon: ICON });
  const forget = () => liveNotices.delete(shown);
  shown.on('click', () => {
    forget();
    showWindow();
    if (win && !win.isDestroyed()) win.webContents.send('rm:notice-click');
  });
  shown.on('close', forget);
  shown.on('failed', forget);
  liveNotices.add(shown);
  // Os mais antigos já estão na Central de Notificações; não se guardam para sempre.
  if (liveNotices.size > 50) liveNotices.delete(liveNotices.values().next().value);
  shown.show();
};

// ---- Cópia dos emails neste computador ---------------------------------------------------------
// O site guarda os emails cifrados (AES-GCM) com uma chave aleatória desta instalação. A chave
// fica num ficheiro cifrado pelo Windows (DPAPI, só abre na conta do Windows de quem a criou).
/** @type {Promise<string | null> | null} */
let cacheKeyPromise = null;
const loadCacheKey = async () => {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) return null;
  const file = path.join(app.getPath('userData'), 'chave-copia.bin');
  const save = async key =>
    fs.promises.writeFile(file, await safeStorage.encryptStringAsync(key), { mode: 0o600 });
  try {
    if (fs.existsSync(file)) {
      const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
        await fs.promises.readFile(file)
      );
      if (Buffer.from(result, 'base64').length === 32) {
        if (shouldReEncrypt) await save(result).catch(() => undefined);
        return result;
      }
    }
  } catch {
    // Chave de outra conta do Windows ou estragada: faz-se uma nova (a cópia antiga deixa de
    // abrir e o site apaga-a).
  }
  try {
    const key = crypto.randomBytes(32).toString('base64');
    await save(key);
    return key;
  } catch (error) {
    console.error('Cópia dos emails indisponível:', error);
    return null;
  }
};
const cacheKey = () => {
  cacheKeyPromise ??= loadCacheKey().catch(() => null);
  return cacheKeyPromise;
};

// ---- Atualizações -----------------------------------------------------------------------------------
// A versão nova (GitHub, a última release do repositório) descarrega-se em segundo plano e
// instala-se ao sair da app, ou já, com "Reiniciar para atualizar" no menu do ícone.
const setupUpdates = () => {
  if (!app.isPackaged) return;
  try {
    updater = require('electron-updater').autoUpdater;
  } catch (error) {
    console.error('Atualizações indisponíveis:', error);
    return;
  }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.on('error', error => console.warn('Atualização falhou:', error?.message ?? error));
  updater.on('update-downloaded', info => {
    if (updateReady === info.version) return;
    updateReady = info.version;
    if (!Notification.isSupported()) return;
    const notice = new Notification({
      title: NAME,
      body: 'Há uma versão nova pronta. Fica instalada quando sair da app, ou já, em "Reiniciar para atualizar" no ícone junto ao relógio.',
      icon: ICON,
    });
    notice.on('click', installUpdate);
    notice.show();
  });
  const check = () => void updater?.checkForUpdates().catch(() => undefined);
  setTimeout(check, 60_000);
  setInterval(check, 6 * 3600_000);
};

const installUpdate = () => {
  if (!updater || !updateReady) return;
  quitting = true;
  saveBounds();
  // Instala sem perguntas (na mesma pasta) e volta a abrir a app.
  updater.quitAndInstall(true, true);
};

// ---- Área de notificação ----------------------------------------------------------------------
const createTray = () => {
  try {
    tray = new Tray(ICON);
  } catch (error) {
    // Sem ícone na área de notificação a app funciona na mesma; fechar a janela passa a sair.
    console.error('Área de notificação indisponível:', error);
    tray = null;
    return;
  }
  tray.setToolTip(NAME);
  const menu = () =>
    Menu.buildFromTemplate([
      { label: `Abrir o ${NAME}`, click: showWindow },
      { label: 'Escrever email', click: () => openMailto('mailto:') },
      { type: 'separator' },
      {
        label: 'Abrir ao iniciar o Windows',
        type: 'checkbox',
        checked: app.getLoginItemSettings({ path: process.execPath, args: [HIDDEN_ARG] })
          .openAtLogin,
        click: item => setOpenAtLogin(item.checked),
      },
      {
        label: 'Usar como app de email padrão…',
        // O Windows não deixa uma app escolher-se sozinha: abre a página certa das Definições.
        click: () => {
          // Instalada para todos (Programas) ou só nesta conta: o registo fica em sítios diferentes.
          const forAll = process.env.ProgramFiles
            ? process.execPath.toLowerCase().startsWith(process.env.ProgramFiles.toLowerCase())
            : false;
          void shell.openExternal(
            `ms-settings:defaultapps?${forAll ? 'registeredAppMachine' : 'registeredAppUser'}=${encodeURIComponent(NAME)}`
          );
        },
      },
      ...(updateReady
        ? [
            { type: 'separator' },
            { label: `Reiniciar para atualizar (versão ${updateReady})`, click: installUpdate },
          ]
        : []),
      { type: 'separator' },
      {
        label: 'Sair',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]);
  tray.on('click', showWindow);
  tray.on('right-click', () => tray?.popUpContextMenu(menu()));
};

// ---- Arranque -----------------------------------------------------------------------------------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId(APP_ID);
  // Identifica-se no site (sem o "Electron" no User-Agent, que algumas entradas recusam).
  app.userAgentFallback = `${app.userAgentFallback
    .replace(/\sElectron\/\S+/i, '')
    .replace(
      /\s(?:Realize ?Mail|realize-mail-desktop)\/\S+/i,
      ''
    )} RealizeMailDesktop/${app.getVersion()}`;
  // A ligação "mailto:" regista-a o instalador (build/installer.nsh), como app de email que o
  // Windows mostra nas apps padrão; a escolha é sempre da pessoa.

  app.on('second-instance', (_event, argv) => {
    const link = mailtoFrom(argv);
    if (link) openMailto(link);
    else showWindow();
  });

  app.whenReady().then(() => {
    // Só a página do Realize Mail recebe a chave da cópia dos emails.
    ipcMain.handle('rm:cache-key', event =>
      isApp(event.senderFrame?.url ?? '') ? cacheKey() : null
    );
    // Aviso do Windows de email novo (quem enviou e assunto), só a pedido do Realize Mail.
    ipcMain.on('rm:notify', (event, notice) => {
      if (isApp(event.senderFrame?.url ?? '')) showMailNotice(notice);
    });
    // Só o Realize Mail pode pedir avisos e área de transferência; o resto é recusado.
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
      const allowed = [
        'notifications',
        'clipboard-sanitized-write',
        'clipboard-read',
        'fullscreen',
      ];
      callback(isApp(contents.getURL()) && allowed.includes(permission));
    });
    try {
      session.defaultSession.setSpellCheckerLanguages(['pt-PT']);
    } catch {
      // No Windows a correção usa as línguas do próprio Windows.
    }

    const prefs = readPrefs();
    if (prefs.openAtLogin === undefined) setOpenAtLogin(true);

    pendingMailto = mailtoFrom(process.argv);
    createTray();
    // Sem área de notificação não há onde ficar escondida: abre sempre a janela.
    createWindow(Boolean(tray) && process.argv.includes(HIDDEN_ARG) && !pendingMailto);
    setupUpdates();
  });

  app.on('before-quit', () => {
    quitting = true;
    saveBounds();
  });
  // Com a janela fechada a app continua na área de notificação.
  app.on('window-all-closed', () => {
    if (!tray) app.quit();
  });
}
