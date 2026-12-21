// Depois de montar a app: o "Realize Mail.exe" fica com o ícone e o nome da Realize (sem isto
// mostra o ícone e o nome do Electron no Gestor de Tarefas, nos avisos e em "Abrir com").
// Em JavaScript puro (resedit), para gerar o instalador também em Linux, sem Wine nem rcedit.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

module.exports = async context => {
  if (context.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const PE = await import('pe-library');

  const { appInfo } = context.packager;
  const exePath = path.join(context.appOutDir, `${appInfo.productFilename}.exe`);
  const exe = PE.NtExecutable.from(fs.readFileSync(exePath));
  const res = PE.NtExecutableResource.from(exe);

  // Ícone: substitui o grupo de ícones do Electron pelo da Realize, com a mesma língua.
  const icon = ResEdit.Data.IconFile.from(
    fs.readFileSync(path.join(context.packager.buildResourcesDir, 'icon.ico'))
  );
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  if (!groups.length) throw new Error(`${exePath}: sem ícone para substituir`);
  for (const group of groups) {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
      res.entries,
      group.id,
      group.lang,
      icon.icons.map(item => item.data)
    );
  }

  // Nome, empresa e versão (Propriedades do ficheiro, Gestor de Tarefas, "Abrir com").
  const [info] = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  if (!info) throw new Error(`${exePath}: sem informação de versão`);
  const [major = 0, minor = 0, patch = 0] = appInfo.version.split(/[.-]/).map(Number);
  for (const { lang, codepage } of info.getAllLanguagesForStringValues()) {
    info.setFileVersion(major, minor, patch, 0, lang);
    info.setProductVersion(major, minor, patch, 0, lang);
    info.setStringValues(
      { lang, codepage },
      {
        CompanyName: appInfo.companyName || 'Realize Consultadoria, Lda',
        FileDescription: appInfo.productName,
        ProductName: appInfo.productName,
        InternalName: appInfo.productFilename,
        OriginalFilename: `${appInfo.productFilename}.exe`,
        LegalCopyright: appInfo.copyright,
      }
    );
  }
  info.outputToResourceEntries(res.entries);

  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
};
