// Ponte do aviso de email novo no canto do ecrã (notice.html) com a app: só recebe o que mostra e
// diz o que a pessoa fez (abrir, fechar, rato por cima, altura do conteúdo).
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('realizeNotice', {
  /** Chamado com { items, icon, chime } sempre que a lista de avisos muda. */
  onShow: handler => {
    if (typeof handler !== 'function') return;
    ipcRenderer.on('rm-alert:show', (_event, data) => handler(data));
  },
  open: id => ipcRenderer.send('rm-alert:open', Number(id)),
  dismiss: id => ipcRenderer.send('rm-alert:dismiss', id === undefined ? null : Number(id)),
  hover: on => ipcRenderer.send('rm-alert:hover', Boolean(on)),
  resize: height => ipcRenderer.send('rm-alert:size', Number(height)),
});
