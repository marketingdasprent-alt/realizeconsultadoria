import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchAllFolders } from '../hooks/useSearchAllFolders';
import { useSearchParams } from 'react-router-dom';
import { Loader2, MailOpen } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { sessionEpoch } from '@/lib/session-memory';
import { ConnectMailDialog } from '../components/ConnectMailDialog';
import { FolderManageDialogs, type FolderEdit } from '../components/FolderManageDialogs';
import { NewMailFolderDialog } from '../components/NewMailFolderDialog';
import { ContactListsDialog } from '../components/ContactListsDialog';
import { AttachmentPreview, type PreviewTarget } from '../components/AttachmentPreview';
import { MailAccountDialog, type AccountTab } from '../components/MailAccountDialog';
import { MailRulesDialog } from '../components/MailRulesDialog';
import { useLabelActions } from '../hooks/useLabelActions';
import { useLabelCounts } from '../hooks/useLabelCounts';
import { useAllMailLabels } from '../hooks/useMailLabels';
import type { ListMailAction } from '../components/MailContextMenu';
import { printMail } from '../lib/printMail';
import type { RuleDraft } from '../components/MailRuleForm';
import { MailComposer } from '../components/MailComposer';
import { MailList } from '../components/MailList';
import { MailReader, type ReaderAction } from '../components/MailReader';
import { MailSidebar } from '../components/MailSidebar';
import { SidebarResizer } from '../components/SidebarResizer';
import { MailToTaskOrEvent, type MailConversion } from '../components/MailToTaskOrEvent';
import { ProviderGrid } from '../components/ProviderGrid';
import { useContacts } from '../hooks/useContacts';
import { useKeptUnread } from '../hooks/useKeptUnread';
import { useMailAccounts } from '../hooks/useMailAccounts';
import { useMailActions } from '../hooks/useMailActions';
import { useFolderActions, type MoveTarget } from '../hooks/useFolderActions';
import { useWorkspace } from '@/modules/workspace/context/workspaceContext';
import { useMailFolders } from '../hooks/useMailFolders';
import type { MailChange } from '../hooks/useMailChanges';
import { useUnreadCounts } from '../hooks/useUnreadCounts';
import {
  useMailbox,
  useMailMessage,
  usePrefetchMessage,
  usePrefetchTop,
} from '../hooks/useMailbox';
import { FOLDERS, draftFrom, mailKey } from '../lib/mailFormat';
import { draftFromSaved } from '../lib/savedDraft';
import { composeSession } from '../lib/composeSession';
import { mailErrorText, mailService } from '../services/mailService';
import {
  NO_FILTER,
  applyListFilter,
  filterKey,
  toggleFilter,
  type ListFilter,
} from '../lib/listFilter';
import { isReaderWindow, openReaderWindow } from '../lib/readerWindow';
import { parseMailto } from '../lib/mailto';
import { MAIL_REFRESH_EVENT } from '../lib/pushMessage';
import { draftMetaService } from '../services/draftMetaService';
import { readSidebarWidth, saveSidebarWidth } from '../lib/sidebarWidth';
import { providerOf, type MailProvider } from '../lib/providers';
import type {
  ComposeDraft,
  CustomFolderRef,
  LabelFilter,
  MailAccount,
  MailFolder,
  MailSummary,
} from '../types';

/** Webmail (briefing §9): caixas ligadas, caixa unificada, ler, escrever e organizar. */
/** Mais do que isto, as barras em baixo já não cabem num ecrã normal. */
const MAX_COMPOSERS = 5;

interface OpenComposer {
  key: string;
  draft: ComposeDraft;
  minimized: boolean;
}

let composerSeq = 0;
const newComposerKey = () => `m${Date.now().toString(36)}-${++composerSeq}`;

const WebmailPage: React.FC = () => {
  const mail = useMailAccounts();
  const prefetch = usePrefetchMessage();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<string | null>(null);
  const [folder, setFolder] = useState<MailFolder>('inbox');
  // Pasta criada pela pessoa no Outlook/Gmail (em vez de uma das fixas).
  const [custom, setCustom] = useState<CustomFolderRef | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  // Pesquisar em todas as pastas (a escolha fica guardada neste browser; o texto dos emails não)
  const [searchAll, changeSearchAll] = useSearchAllFolders();
  const [searchBody, setSearchBody] = useState(false);
  const allFolders = searchAll && query.trim().length >= 2 ? { body: searchBody } : null;
  const [active, setActive] = useState<MailSummary | null>(null);
  // Janela aberta só para ler um email (duplo clique na lista): sem caixas nem lista.
  const [solo] = useState(isReaderWindow);
  const [soloTried, setSoloTried] = useState(false);
  const soloOpened = useRef(false);
  // Várias mensagens abertas ao mesmo tempo, como no Gmail e no Outlook: uma grande à frente e
  // as outras em barras no fundo do ecrã (cada uma pode ir para a sua janela do navegador).
  // As que ficaram a meio ao sair do Email voltam, minimizadas.
  const [composers, setComposers] = useState<OpenComposer[]>(() =>
    composeSession.all().map(([key, draft]) => ({ key, draft, minimized: true }))
  );
  const composersRef = useRef(composers);
  composersRef.current = composers;
  /** Abre uma mensagem nova à frente; as que estavam abertas ficam em barras em baixo. */
  const openComposer = (next: ComposeDraft) => {
    if (composersRef.current.length >= MAX_COMPOSERS) {
      toast({
        title: `Já tem ${MAX_COMPOSERS} mensagens abertas`,
        description: 'Envie ou feche uma delas para abrir outra.',
      });
      return;
    }
    setComposers(list => [
      ...list.map(item => ({ ...item, minimized: true })),
      { key: newComposerKey(), draft: next, minimized: false },
    ]);
  };
  const setDraft = (next: ComposeDraft) => openComposer(next);
  const closeComposer = (key: string) => {
    composeSession.set(key, null);
    setComposers(list => list.filter(item => item.key !== key));
  };
  const minimizeComposer = (key: string) =>
    setComposers(list =>
      list.map(item => (item.key === key ? { ...item, minimized: true } : item))
    );
  /** Põe esta à frente; a que estava grande passa a barra. */
  const restoreComposer = (key: string) =>
    setComposers(list => list.map(item => ({ ...item, minimized: item.key !== key })));
  // Anulado ou falhou: o email volta a abrir à frente, sem fechar os outros — nem perdido se a
  // pessoa já saiu do Email (fica na sessão).
  const mountedRef = useRef(true);
  // Conta com que esta página abriu: um envio que falha tarde, já noutra conta, não devolve o
  // rascunho da anterior à sessão.
  const epochRef = useRef(sessionEpoch());
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const reopen = (back: ComposeDraft) => {
    if (!mountedRef.current) {
      if (epochRef.current === sessionEpoch()) composeSession.set(newComposerKey(), back);
      return;
    }
    setComposers(list => [
      ...list.map(item => ({ ...item, minimized: true })),
      { key: newComposerKey(), draft: back, minimized: false },
    ]);
  };
  const [connect, setConnect] = useState<MailProvider | null>(null);
  const [settings, setSettings] = useState<MailAccount | null>(null);
  // Separador com que abrem as definições da caixa ("Marcadores" a partir de um email ou da lista).
  const [settingsTab, setSettingsTab] = useState<AccountTab>('general');
  const [conversion, setConversion] = useState<MailConversion | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [listsOpen, setListsOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);

  const accounts = mail.accounts;
  const customFolders = useMailFolders(accounts);
  const labels = useAllMailLabels(accounts);
  const labelCounts = useLabelCounts(accounts);
  const [labelFilter, setLabelFilter] = useState<LabelFilter | null>(null);
  const people = useContacts(accounts);
  const unread = useUnreadCounts(accounts);
  // Caixa escolhida que deixou de existir (ex.: acabou de ser desligada): volta ao normal.
  const chosen = scope === 'all' || accounts.some(a => a.id === scope) ? scope : null;
  const current = chosen ?? (accounts.length > 1 ? 'all' : (accounts[0]?.id ?? 'all'));
  const customOpen = custom && custom.accountId === current ? custom : null;
  // Os "por ler" contam só a Entrada: numa pasta da pessoa não se acertam à mão.
  const actions = useMailActions(customOpen ? undefined : folder);
  const folderActions = useFolderActions(customOpen ? undefined : folder);
  const labelActions = useLabelActions(customOpen ? undefined : folder);
  const { isPreview, posto } = useWorkspace();
  const [rulesDialog, setRulesDialog] = useState<{
    accountId: string | null;
    prefill: Partial<RuleDraft> | null;
  } | null>(null);
  const [folderEdit, setFolderEdit] = useState<FolderEdit | null>(null);
  const [newFolder, setNewFolder] = useState<{
    accountId: string | null;
    parentId: string | null;
  } | null>(null);
  // Filtros da lista (não lidos, lidos, com estrela, com anexos): valem para a caixa e a pasta
  // abertas (mudar de caixa ou de pasta limpa-os) e combinam com a pesquisa e os marcadores.
  const [listFilter, setListFilter] = useState<ListFilter>(NO_FILTER);
  // Emails abertos com "Não lidos" ligado: ficam na lista, já como lidos, até se mudar o filtro.
  const [openedUnread, setOpenedUnread] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => setListFilter(NO_FILTER), [current, folder, customOpen?.id]);
  // O marcador é de uma caixa: ao passar para outra caixa deixa de valer.
  useEffect(() => {
    if (labelFilter && current !== 'all' && labelFilter.accountId !== current) setLabelFilter(null);
  }, [current, labelFilter]);
  const box = useMailbox(
    accounts,
    current,
    folder,
    query,
    customOpen?.id ?? null,
    labelFilter,
    listFilter,
    allFolders
  );
  // "Abrir o email" do popup de email novo, já estando aqui: vai buscar os emails novos.
  const refetchRef = useRef(box.refetch);
  refetchRef.current = box.refetch;
  useEffect(() => {
    const refresh = () => void refetchRef.current();
    window.addEventListener(MAIL_REFRESH_EVENT, refresh);
    return () => window.removeEventListener(MAIL_REFRESH_EVENT, refresh);
  }, []);
  // Em "Não lidos" o email aberto fica na lista até se sair da pasta ou atualizar.
  const list = useKeptUnread(folder, current, query, box.messages);
  usePrefetchTop(list.messages);
  useEffect(() => setOpenedUnread(new Set()), [listFilter, current, folder, customOpen?.id, query]);
  const shown = useMemo(
    () =>
      applyListFilter(
        labelFilter
          ? list.messages.filter(
              m =>
                m.accountId === labelFilter.accountId && m.labelIds?.includes(labelFilter.labelId)
            )
          : list.messages,
        listFilter,
        openedUnread
      ),
    [list.messages, labelFilter, listFilter, openedUnread]
  );
  // Chegou email novo (o total de não lidos subiu): a lista atualiza-se logo, sem esperar.
  // E se a lista da Entrada mostra mais por ler do que o fornecedor conta (lidos noutro sítio,
  // ex. no Outlook ou no telemóvel), também se atualiza: as bolinhas não ficam presas.
  const lastTotal = useRef<number | null>(null);
  useEffect(() => {
    // Todas as caixas, também as sem avisos: o email novo nelas também atualiza a lista.
    const grew = lastTotal.current !== null && unread.allTotal > lastTotal.current;
    lastTotal.current = unread.allTotal;
    const stale =
      !customOpen &&
      folder === 'inbox' &&
      Object.entries(unread.counts).some(
        ([accountId, count]) =>
          list.messages.filter(m => m.accountId === accountId && m.unread).length > count
      );
    if (grew || stale) void box.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando os números chegam
  }, [unread.counts]);
  const selected = active
    ? (list.messages.find(m => mailKey(m) === mailKey(active)) ?? active)
    : null;
  const {
    message,
    isLoading: messageLoading,
    isError: messageError,
    retry: retryMessage,
  } = useMailMessage(active);
  // Marca como lido só depois de o email abrir: nas caixas IMAP as operações vão em fila na
  // mesma ligação, e marcar primeiro atrasava a abertura.
  const readMarked = useRef<string | null>(null);
  useEffect(() => {
    if (!active || !message || message.id !== active.id) return;
    const key = mailKey(active);
    if (readMarked.current === key) return;
    readMarked.current = key;
    void actions.setRead(active, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o email aberto carrega
  }, [message, active]);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search), 400);
    return () => window.clearTimeout(timer);
  }, [search]);

  // "Abrir em nova janela": ?conta=…&email=… abre o Webmail já com esse email aberto.
  const viewAccount = params.get('conta');
  const viewMail = params.get('email');
  useEffect(() => {
    if (!viewAccount || !viewMail) {
      // Janela só de leitura sem email no endereço: não há nada a abrir.
      if (solo) setSoloTried(true);
      return;
    }
    if (mail.isLoading || soloOpened.current) return;
    soloOpened.current = solo; // só uma vez: um email apagado ou movido não volta a abrir
    // Na janela só de leitura o endereço fica (recarregar com F5 volta a abrir o mesmo email).
    if (!solo) setParams({}, { replace: true });
    if (!accounts.some(a => a.id === viewAccount)) return setSoloTried(true);
    void mailService.get(viewAccount, viewMail).then(({ data }) => {
      setSoloTried(true);
      if (!data) {
        toast({ title: 'Não foi possível abrir o email', variant: 'destructive' });
        return;
      }
      setScope(viewAccount);
      setFolder('inbox');
      setCustom(null);
      setActive(data);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao chegar com ?conta=&email=
  }, [viewAccount, viewMail, mail.isLoading]);

  // Ligação de email de fora (?mailto=<mailto:…>, ex.: a app Realize Mail no Windows como app de
  // email padrão): abre uma mensagem nova com os campos dela, na caixa à vista.
  const mailtoLink = params.get('mailto');
  useEffect(() => {
    if (!mailtoLink || solo || mail.isLoading) return;
    setParams({}, { replace: true });
    const fields = parseMailto(mailtoLink);
    if (!fields) return;
    if (!accounts.length) {
      toast({
        title: 'Não há nenhuma caixa ligada',
        description: 'Ligue uma caixa de email para escrever a mensagem.',
        variant: 'destructive',
      });
      return;
    }
    openComposer({ ...fields, accountId: current === 'all' ? undefined : current });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao chegar com ?mailto=
  }, [mailtoLink, mail.isLoading]);

  // Regresso da autorização do Google/Microsoft (?mail=ligada | erro).
  const result = params.get('mail');
  useEffect(() => {
    if (!result) return;
    if (result === 'ligada') toast({ title: 'Caixa de correio ligada' });
    else
      toast({
        title: 'A caixa não foi ligada',
        description: 'Tente novamente.',
        variant: 'destructive',
      });
    setParams({}, { replace: true });
    void mail.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao chegar com ?mail=
  }, [result]);

  // Na pasta Rascunhos, abrir um email continua-o no compositor.
  const openSavedDraft = async (summary: MailSummary) => {
    const loading = toast({ title: 'A abrir o rascunho…' });
    const [{ data, error }, meta] = await Promise.all([
      mailService.get(summary.accountId, summary.id),
      draftMetaService.get(summary.accountId, summary.id),
    ]);
    loading.dismiss();
    if (error || !data)
      return void toast({
        title: 'O rascunho não abriu',
        // O motivo do servidor (ex.: o rascunho já não está na pasta), em vez de só "não abriu".
        description:
          mailErrorText(error) || 'O servidor de email não devolveu o rascunho. Tente outra vez.',
        variant: 'destructive',
      });
    // Volta com o que o servidor de email não guarda: Bcc, conversa, citação e anexos remotos
    const base = draftFromSaved(data);
    setDraft(
      meta
        ? {
            ...base,
            bcc: meta.bcc ?? base.bcc,
            inReplyTo: meta.inReplyTo,
            replyHtml: meta.replyHtml,
            forward: meta.forward?.html ? meta.forward : undefined,
            attach: meta.remote?.items.length
              ? {
                  accountId: meta.remote.accountId,
                  messageId: meta.remote.messageId,
                  attachments: meta.remote.items,
                }
              : !meta.forward?.html && meta.forward?.attachments.length
                ? {
                    accountId: meta.forward.accountId,
                    messageId: meta.forward.messageId,
                    attachments: meta.forward.attachments,
                  }
                : undefined,
            saved: base.saved ? { ...base.saved, signature: meta.signature } : base.saved,
          }
        : base
    );
  };

  const open = (summary: MailSummary) => {
    if (folder === 'drafts' && !customOpen) return void openSavedDraft(summary);
    setActive(summary);
    if (summary.unread) {
      list.keep(summary);
      if (listFilter.has('unread')) setOpenedUnread(keys => new Set(keys).add(mailKey(summary)));
    }
  };
  // Duplo clique: o email numa janela própria (nos Rascunhos continua-se no compositor).
  const openInWindow = (summary: MailSummary) => {
    if (!openReaderWindow(summary))
      toast({
        title: 'O navegador bloqueou a janela nova',
        description: 'Permita janelas pop-up para este site e tente outra vez.',
        variant: 'destructive',
      });
  };
  // Lixo pela lista (um ou vários): se o email aberto for um deles, o leitor fecha.
  const closeIfAmong = (mails: MailSummary[]) => {
    if (active && mails.some(m => mailKey(m) === mailKey(active))) setActive(null);
  };
  const moveMails = (mails: MailSummary[], target: MoveTarget) => {
    closeIfAmong(mails);
    list.drop(mails);
    void folderActions.move(mails, target);
  };
  const bulk = (mails: MailSummary[], kind: MailChange) => {
    if (kind === 'trash') {
      closeIfAmong(mails);
      list.drop(mails);
    }
    void actions.bulk(mails, kind);
  };
  const choose = (next: () => void) => {
    next();
    setActive(null);
    setMenuOpen(false);
  };
  /** Definições de uma caixa, no separador pedido (os marcadores vivem lá). */
  const openSettings = (account: MailAccount, tab: AccountTab = 'general') => {
    setMenuOpen(false);
    setSettingsTab(tab);
    setSettings(account);
  };
  const openLabels = (accountId: string) => {
    const account = accounts.find(a => a.id === accountId) ?? accounts[0];
    if (account) openSettings(account, 'labels');
  };
  // Marcadores que se podem escolher no filtro da lista: os das caixas à vista.
  const labelGroups = accounts
    .filter(a => current === 'all' || a.id === current)
    .map(account => ({ account, labels: labels.byAccount[account.id] ?? [] }))
    .filter(group => group.labels.length > 0);
  const onAction = (action: ReaderAction) => {
    if (!selected) return;
    const email = accounts.find(a => a.id === selected.accountId)?.email ?? '';
    if (action === 'star') return void actions.toggleStar(selected);
    if (action === 'trash' || action === 'unread') {
      if (action === 'trash') list.drop([selected]);
      void (action === 'trash' ? actions.trash(selected) : actions.setRead(selected, false));
      return setActive(null);
    }
    // Imprimir é tratado no próprio leitor.
    if (!message || action === 'print') return;
    if (action === 'task' || action === 'event') return setConversion({ kind: action, message });
    setDraft(draftFrom(message, action, email));
  };

  // Ação pedida no menu do clique direito (responder, tarefa…): abre o email e, quando ele
  // carrega, faz a ação.
  const [pending, setPending] = useState<{ key: string; action: ListMailAction } | null>(null);
  const fromList = (target: MailSummary, action: ListMailAction) => {
    open(target);
    setPending({ key: mailKey(target), action });
  };
  useEffect(() => {
    if (!pending) return;
    if (!active || mailKey(active) !== pending.key) return setPending(null);
    if (!message || message.id !== active.id) return;
    setPending(null);
    if (pending.action === 'print') printMail(message);
    else onAction(pending.action);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o email pedido carrega
  }, [pending, active, message]);

  if (mail.isLoading)
    return <Loader2 className="mx-auto mt-24 h-7 w-7 animate-spin text-rz-primary" />;

  const connectDialog = (
    <ConnectMailDialog
      provider={connect}
      onClose={() => setConnect(null)}
      onOAuth={provider => mail.startOAuth(provider.key)}
      onImap={mail.connectImap}
      onSwitch={setConnect}
    />
  );
  if (posto && !accounts.length)
    return (
      <div className="mx-auto mt-24 max-w-sm px-6 text-center">
        <p className="text-[15px] font-bold">Este posto ainda não tem caixas.</p>
        <p className="mt-1 text-[13px] text-rz-muted">
          As caixas aparecem aqui assim que a Realize as ligar. Volte a abrir a app daqui a pouco.
        </p>
      </div>
    );
  if (!posto && (!accounts.length || params.get('ligar')))
    return (
      <>
        <ProviderGrid
          onPick={setConnect}
          onBack={accounts.length ? () => setParams({}) : undefined}
        />
        {connectDialog}
      </>
    );

  const sidebar = (className: string, style?: React.CSSProperties) => (
    <MailSidebar
      accounts={accounts}
      scope={current}
      folder={folder}
      unread={unread.counts}
      unreadTotal={unread.total}
      onReorder={ids => void mail.reorder(ids)}
      onFolder={(id, key) =>
        choose(() => {
          setScope(id);
          setFolder(key);
          setCustom(null);
        })
      }
      customFolders={customFolders.byAccount}
      customFolder={customOpen}
      onRules={
        isPreview
          ? undefined
          : accountId => {
              setMenuOpen(false);
              setRulesDialog({
                accountId: accountId ?? (current === 'all' ? null : current),
                prefill: null,
              });
            }
      }
      onDropToFolder={
        isPreview
          ? undefined
          : (mails, folder) => moveMails(mails, { id: folder.id, name: folder.name })
      }
      onRenameFolder={
        isPreview
          ? undefined
          : folder =>
              setFolderEdit({
                kind: 'rename',
                accountId: folder.accountId,
                folderId: folder.id,
                name: folder.name,
              })
      }
      onDeleteFolder={
        isPreview
          ? undefined
          : folder =>
              setFolderEdit({
                kind: 'delete',
                accountId: folder.accountId,
                folderId: folder.id,
                name: folder.name,
              })
      }
      onLabels={isPreview ? undefined : openLabels}
      onNewFolder={
        isPreview ? undefined : (accountId, parentId) => setNewFolder({ accountId, parentId })
      }
      onCustomFolder={picked =>
        choose(() => {
          setScope(picked.accountId);
          setFolder('inbox');
          setCustom(picked);
        })
      }
      onCompose={() => {
        setMenuOpen(false);
        setDraft({ accountId: current === 'all' ? undefined : current });
      }}
      onConnect={posto ? undefined : () => setParams({ ligar: '1' })}
      onSettings={account => openSettings(account)}
      onLists={() => {
        setMenuOpen(false);
        setListsOpen(true);
      }}
      className={className}
      style={style}
    />
  );

  return (
    <div className="flex h-full">
      {!solo && sidebar('hidden shrink-0 lg:flex', { width: sidebarWidth })}
      {!solo && (
        <SidebarResizer
          width={sidebarWidth}
          onChange={setSidebarWidth}
          onCommit={saveSidebarWidth}
        />
      )}
      {!solo && (
        <MailList
          title={
            allFolders
              ? 'Resultados em todas as pastas'
              : (customOpen?.name ?? FOLDERS.find(f => f.key === folder)?.label ?? 'Email')
          }
          searchScope={
            isPreview
              ? undefined
              : {
                  allFolders: searchAll,
                  onAllFolders: changeSearchAll,
                  includeBody: searchBody,
                  onIncludeBody: setSearchBody,
                  active: !!allFolders,
                  info: box.allFoldersInfo,
                  folderLabel:
                    customOpen?.name ?? FOLDERS.find(f => f.key === folder)?.label ?? 'Esta pasta',
                }
          }
          messages={shown}
          labelsById={isPreview ? undefined : labels.byId}
          labelsByAccount={isPreview ? undefined : labels.byAccount}
          onLabel={isPreview ? undefined : (mails, label) => void labelActions.toggle(mails, label)}
          onManageLabels={isPreview ? undefined : openLabels}
          accounts={accounts}
          activeKey={active ? mailKey(active) : null}
          showAccount={current === 'all'}
          selectionKey={`${current}|${customOpen?.id ?? folder}|${query}|${filterKey(listFilter)}|${allFolders ? (allFolders.body ? 'tp+' : 'tp') : ''}`}
          search={search}
          onSearch={setSearch}
          onOpen={open}
          onOpenWindow={
            isPreview || (folder === 'drafts' && !customOpen) ? undefined : openInWindow
          }
          onToggleStar={actions.toggleStar}
          onTrash={target => {
            closeIfAmong([target]);
            void actions.trash(target);
          }}
          onBulk={bulk}
          onMove={moveMails}
          onAction={isPreview ? undefined : fromList}
          onRule={
            isPreview
              ? undefined
              : target =>
                  setRulesDialog({
                    accountId: target.accountId,
                    prefill: { fromContains: target.from?.email ?? '' },
                  })
          }
          onHover={prefetch}
          onRefresh={() => {
            list.clear();
            setOpenedUnread(new Set());
            void box.refetch();
          }}
          onMenu={() => setMenuOpen(true)}
          isLoading={box.isLoading}
          isRefreshing={box.isRefreshing}
          hasMore={box.hasMore}
          isLoadingMore={box.isLoadingMore}
          loadMoreFailed={box.loadMoreFailed}
          pageCount={box.pageCount}
          onLoadMore={() => void box.loadMore()}
          filter={listFilter}
          onToggleFilter={key => setListFilter(current => toggleFilter(current, key))}
          onClearFilter={() => {
            setListFilter(NO_FILTER);
            setLabelFilter(null);
          }}
          filterDisabled={folder === 'unread' && !customOpen ? ['read'] : undefined}
          labelFilter={
            isPreview
              ? undefined
              : {
                  groups: labelGroups,
                  selected: labelFilter,
                  counts: labelCounts,
                  onPick: setLabelFilter,
                  onManage: openLabels,
                }
          }
          errors={box.errors}
          className={cn(
            'w-full border-r border-rz-line md:w-[340px] xl:w-[400px]',
            active && 'hidden md:flex'
          )}
        />
      )}
      <div className={cn('min-w-0 flex-1', active || solo ? 'flex' : 'hidden md:flex')}>
        {selected ? (
          <MailReader
            summary={selected}
            message={message}
            isLoading={messageLoading}
            isError={messageError}
            onRetry={retryMessage}
            onBack={() => setActive(null)}
            onAction={onAction}
            onDownload={(mail, id) => void actions.download(mail, id)}
            onOpenAttachment={(mail, attachment) =>
              setPreview({ accountId: mail.accountId, messageId: mail.id, attachment })
            }
            onWrite={address => setDraft({ accountId: selected.accountId, to: address.email })}
            accounts={accounts}
            onMove={moveMails}
            labelsById={isPreview ? undefined : labels.byId}
            labels={labels.byAccount[selected.accountId]}
            onLabel={
              isPreview ? undefined : (mails, label) => void labelActions.toggle(mails, label)
            }
            onManageLabels={isPreview ? undefined : openLabels}
          />
        ) : solo && !soloTried ? (
          <div
            className="flex flex-1 items-center justify-center"
            role="status"
            aria-label="A abrir o email"
          >
            <Loader2 className="h-7 w-7 animate-spin text-rz-primary" />
          </div>
        ) : solo ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-rz-muted">
            <span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-rz-primary-soft text-rz-primary">
              <MailOpen className="h-8 w-8" />
            </span>
            <p className="text-sm">Este email já não está aqui ou não abriu.</p>
            <button
              type="button"
              onClick={() => window.close()}
              className="h-10 rounded-full bg-rz-primary px-5 text-sm font-bold text-white"
            >
              Fechar a janela
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-rz-muted">
            <span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-rz-primary-soft text-rz-primary">
              <MailOpen className="h-8 w-8" />
            </span>
            <p className="text-sm">Escolha um email para ler.</p>
          </div>
        )}
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[290px] border-0 p-0">
          <SheetTitle className="sr-only">Caixas e pastas</SheetTitle>
          {sidebar('h-full pt-12')}
        </SheetContent>
      </Sheet>
      <MailRulesDialog
        open={!!rulesDialog}
        onClose={() => setRulesDialog(null)}
        accounts={accounts}
        accountId={rulesDialog?.accountId ?? null}
        prefill={rulesDialog?.prefill}
      />
      <FolderManageDialogs
        edit={folderEdit}
        onClose={() => setFolderEdit(null)}
        onRename={async (edit, name) => {
          const error = await folderActions.rename(edit.accountId, edit.folderId, name);
          // Nas caixas IMAP o id da pasta é o caminho: muda com o nome, a vista volta à Entrada
          if (!error && custom?.accountId === edit.accountId && custom.id === edit.folderId)
            setCustom(null);
          return error;
        }}
        onDelete={async edit => {
          const error = await folderActions.remove(edit.accountId, edit.folderId);
          if (!error && custom?.accountId === edit.accountId) setCustom(null);
          return error;
        }}
      />
      <NewMailFolderDialog
        open={!!newFolder}
        onClose={() => setNewFolder(null)}
        accounts={accounts}
        accountId={newFolder?.accountId ?? null}
        parentId={newFolder?.parentId ?? null}
        onCreate={async (accountId, name, parentId) => {
          const result = await folderActions.create(accountId, name, parentId);
          return result.error;
        }}
      />
      {composers.map(item => {
        // Lugar da barra em baixo: só contam as que estão minimizadas, pela ordem de abertura.
        const dockIndex = composers.filter(other => other.minimized).indexOf(item);
        return (
          <MailComposer
            key={item.key}
            sessionKey={item.key}
            dockIndex={Math.max(0, dockIndex)}
            othersOpen={composers.length > 1}
            otherMessages={composers
              .filter(other => other.key !== item.key)
              .map(other => ({
                key: other.key,
                // O assunto como está agora (a mensagem guarda-se na sessão a cada alteração)
                title:
                  (composeSession.get(other.key)?.subject ?? other.draft.subject ?? '').trim() ||
                  'Nova mensagem',
              }))}
            onSwitchTo={restoreComposer}
            draft={item.draft}
            accounts={accounts}
            contacts={people.contacts}
            lists={people.lists}
            onClose={() => closeComposer(item.key)}
            minimized={item.minimized}
            onMinimize={() => minimizeComposer(item.key)}
            onRestore={() => restoreComposer(item.key)}
            onSend={async (input, asItWas) => {
              const result = await actions.send(input);
              // Anulou nos 10 s: o email volta a abrir exatamente como estava (com os anexos)
              if (result === 'undone') {
                reopen(asItWas);
                return false;
              }
              const ok = result;
              // Falhou: o email volta a abrir exatamente como estava (texto, citação, assinatura
              // escolhida e anexos), como no "Anular" — antes reabria sem assinatura e sem anexos.
              if (!ok) reopen({ ...asItWas, restored: true });
              return ok;
            }}
            toBase64={actions.toBase64}
          />
        );
      })}
      <ContactListsDialog
        open={listsOpen}
        onClose={() => setListsOpen(false)}
        lists={people.lists}
        team={people.team}
        contacts={people.contacts}
        onSave={people.saveList}
        onDelete={people.deleteList}
      />
      <MailAccountDialog
        account={settings}
        initialTab={settingsTab}
        withLabels={!isPreview}
        onClose={() => setSettings(null)}
        onSave={mail.update}
        onSaveSignatures={mail.saveSignatures}
        onReconnect={account => mail.startOAuth(providerOf(account.provider).key)}
        onDisconnect={account => mail.disconnect(account.id)}
      />
      <AttachmentPreview
        target={preview}
        onClose={() => setPreview(null)}
        onNewEmail={target => {
          setPreview(null);
          setDraft({
            accountId: target.accountId,
            attach: {
              accountId: target.accountId,
              messageId: target.messageId,
              attachments: [target.attachment],
            },
          });
        }}
        onDownload={target =>
          void actions.download(
            { accountId: target.accountId, id: target.messageId } as MailSummary,
            target.attachment.id
          )
        }
      />
      <MailToTaskOrEvent value={conversion} onClose={() => setConversion(null)} />
      {connectDialog}
    </div>
  );
};

export default WebmailPage;
