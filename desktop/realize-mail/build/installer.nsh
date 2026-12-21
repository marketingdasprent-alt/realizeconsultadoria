; Realize Mail como app de email do Windows: aparece em Definições > Apps > Apps padrão para as
; ligações "mailto:". Não se impõe como padrão (o Windows não o permite); a pessoa escolhe-a lá,
; ou pelo menu do ícone na área de notificação ("Usar como app de email padrão…").
; SHCTX: na conta da pessoa ou, se instalada para todos, na máquina.

!define RM_PROGID "RealizeMail.mailto"
!define RM_CAPS "Software\Realize Consultadoria\Realize Mail\Capabilities"

!macro customInstall
  WriteRegStr SHCTX "Software\Classes\${RM_PROGID}" "" "Ligação de email (Realize Mail)"
  WriteRegStr SHCTX "Software\Classes\${RM_PROGID}" "URL Protocol" ""
  WriteRegStr SHCTX "Software\Classes\${RM_PROGID}\DefaultIcon" "" "$appExe,0"
  WriteRegStr SHCTX "Software\Classes\${RM_PROGID}\shell\open\command" "" '"$appExe" "%1"'

  WriteRegStr SHCTX "${RM_CAPS}" "ApplicationName" "Realize Mail"
  WriteRegStr SHCTX "${RM_CAPS}" "ApplicationDescription" "Email da Realize Consultadoria"
  WriteRegStr SHCTX "${RM_CAPS}" "ApplicationIcon" "$appExe,0"
  WriteRegStr SHCTX "${RM_CAPS}\URLAssociations" "mailto" "${RM_PROGID}"
  WriteRegStr SHCTX "Software\RegisteredApplications" "Realize Mail" "${RM_CAPS}"

  ; Avisa o Windows de que as associações mudaram.
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  DeleteRegValue SHCTX "Software\RegisteredApplications" "Realize Mail"
  DeleteRegKey SHCTX "Software\Realize Consultadoria\Realize Mail"
  DeleteRegKey /ifempty SHCTX "Software\Realize Consultadoria"
  DeleteRegKey SHCTX "Software\Classes\${RM_PROGID}"
  ${ifNot} ${isUpdated}
    ; Desinstalada de vez: deixa de abrir com o Windows.
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "pt.realizeconsultadoria.mail"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "pt.realizeconsultadoria.mail"
  ${endIf}
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
