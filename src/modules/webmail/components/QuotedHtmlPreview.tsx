import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readerDocument } from '../lib/mailFormat';

/**
 * O email original de uma resposta ou reencaminhamento tal como sai: em HTML, com as imagens e a
 * formatação de quem o enviou (como no Outlook), em vez do texto simples. Isolado num iframe sem
 * scripts; a altura acompanha o conteúdo e os emails largos encolhem para caber.
 */
export const QuotedHtmlPreview: React.FC<{ html: string }> = ({ html }) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(160);
  const doc = useMemo(() => readerDocument({ html, text: null }), [html]);
  const fit = () => {
    const iframe = frame.current;
    const inner = iframe?.contentDocument;
    if (!iframe || !inner?.body) return;
    const body = inner.body as HTMLElement & { style: CSSStyleDeclaration & { zoom: string } };
    body.style.zoom = '1';
    const available = iframe.clientWidth;
    const wide = inner.documentElement.scrollWidth;
    body.style.zoom = String(wide > available + 2 ? Math.max(0.45, available / wide) : 1);
    setHeight(Math.max(60, Math.ceil(inner.documentElement.scrollHeight) + 8));
  };
  const onLoad = () => {
    fit();
    frame.current?.contentDocument
      ?.querySelectorAll('img')
      .forEach(img => img.addEventListener('load', fit, { once: true }));
  };
  useEffect(() => {
    const iframe = frame.current;
    // Na app de Windows a mensagem vive na sua própria janela: usa o observador dessa janela.
    const Observer =
      iframe?.ownerDocument.defaultView?.ResizeObserver ??
      (typeof ResizeObserver === 'undefined' ? undefined : ResizeObserver);
    if (!iframe || !Observer) return;
    let last = iframe.clientWidth;
    const observer = new Observer(() => {
      if (iframe.clientWidth === last) return;
      last = iframe.clientWidth;
      fit();
    });
    observer.observe(iframe);
    return () => observer.disconnect();
  }, [doc]);

  return (
    // No tema escuro fica num cartão branco, como a assinatura (o email original é claro).
    <div className="rz-keep-light rounded-xl bg-white dark:px-3 dark:py-2">
      <iframe
        ref={frame}
        title="Mensagem original"
        // Sem allow-scripts: o HTML do email original nunca corre código.
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        srcDoc={doc}
        onLoad={onLoad}
        style={{ height }}
        className="block w-full border-0 bg-white"
      />
    </div>
  );
};
