// Ponte mínima entre o Realize Mail (o site) e a app de Windows: só o que o site precisa e nada
// mais (sem acesso a ficheiros nem ao Node).
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('realizeDesktop', {
  /**
   * Chave da cópia dos emails neste computador (base64, 32 bytes), guardada protegida pela conta
   * do Windows; null se o Windows não a puder proteger (aí não se guarda cópia nenhuma).
   */
  cacheKey: () => ipcRenderer.invoke('rm:cache-key'),
  /** Aviso do Windows de email novo: título (quem enviou) e texto (assunto). */
  notify: notice => {
    if (!notice || typeof notice !== 'object') return;
    ipcRenderer.send('rm:notify', {
      title: String(notice.title ?? ''),
      body: String(notice.body ?? ''),
    });
  },
  /** Chamado quando a pessoa toca num desses avisos. Devolve a função que deixa de ouvir. */
  onNoticeClick: handler => {
    if (typeof handler !== 'function') return () => undefined;
    const listener = () => handler();
    ipcRenderer.on('rm:notice-click', listener);
    return () => ipcRenderer.removeListener('rm:notice-click', listener);
  },
});
