// A correr dentro da app Android (Capacitor), e não num navegador. Na app não há push web nem
// "instalar a app"; esses avisos e botões escondem-se.
import { Capacitor } from '@capacitor/core';

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/**
 * A correr dentro da app Realize Mail para Windows (desktop/realize-mail), que se identifica no
 * User-Agent. Lá os avisos de email novo são do próprio Windows: o push web não existe.
 */
export const isDesktopApp = (): boolean =>
  typeof navigator !== 'undefined' && /\bRealizeMailDesktop\//.test(navigator.userAgent);
