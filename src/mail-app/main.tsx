// Realize Mail (email.realizeconsultadoria.pt): o Webmail da Realize como app própria para clientes
// de fora. Entra-se com a caixa de email; não há conta da Realize.
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '../index.css';
import '../styles/dark.css';
import '../styles/dark-remap.css';
import GlobalErrorBoundary from '../components/GlobalErrorBoundary';
import { MailApp } from './MailApp';
import { reloadWhenIdle, watchForSiteUpdates } from './siteUpdate';

registerSW({
  immediate: true,
  // A versão nova entra sem interromper uma mensagem a meio.
  onNeedReload: () => reloadWhenIdle(),
  onRegisteredSW(_swUrl, registration) {
    if (registration) watchForSiteUpdates(registration);
  },
});

createRoot(document.getElementById('root')!).render(
  <GlobalErrorBoundary>
    <MailApp />
  </GlobalErrorBoundary>
);
