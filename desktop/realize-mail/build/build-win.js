// Gera o instalador de Windows (dist/RealizeMail-Setup-<versão>.exe) em Windows, Linux ou macOS.
//
// Fora do Windows, o electron-builder corre o instalador no Wine só para tirar o desinstalador lá
// de dentro. No macOS moderno já o tira em JavaScript (UninstallerReader), sem Wine; aqui usa-se
// esse mesmo caminho também em Linux (o Wine portátil do electron-builder para Linux não traz as
// DLLs do Windows e não arranca).
'use strict';

const { build, Platform, Arch } = require('electron-builder');

if (process.platform !== 'win32') {
  require('app-builder-lib/out/util/macosVersion').isMacOsCatalina = () => true;
}

build({
  targets: Platform.WINDOWS.createTarget('nsis', Arch.x64),
  publish: 'never',
}).catch(error => {
  console.error(error);
  process.exit(1);
});
