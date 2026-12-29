; What the installer for Windows does besides what electron-builder has it do: it asks where to put the
; application, and sees to it that it gets a folder of its own there. All that is in that folder goes
; when the application is updated or removed.

!ifndef BUILD_UNINSTALLER
  ; whoever looks for another place gets a folder of the same name in there
  InstallDir "$LOCALAPPDATA\Programs\${APP_FILENAME}"
  ; right on a disk too, since it is in that folder and not between everything else
  AllowRootDirInstall true
!endif

!macro customInit
  ; this one has been made by now, and is of no use yet if there is nothing in it
  SetOutPath "$TEMP"
  RMDir "$LOCALAPPDATA\Programs\${APP_FILENAME}"
  ClearErrors
!macroend

; It is always for the one who installs it: that takes no password, and one question less.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customPageAfterChangeDir
  Var folder

  !insertmacro skipPageIfUpdated
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE checkFolder
  !insertmacro MUI_PAGE_DIRECTORY
  ; the page sets $INSTDIR once more when it has been left, so what has been found has to wait for the next one
  !define MUI_PAGE_CUSTOMFUNCTION_PRE takeFolder

  Function checkFolder
    StrCpy $folder $INSTDIR
    StrCpy $0 $folder 1 -1
    ${If} $0 == "\"
      StrCpy $folder $folder -1
    ${EndIf}
    ; it is its own if an earlier version is in it, or if it has the name and nothing in it
    ${DoUntil} ${FileExists} "$folder\${UNINSTALL_FILENAME}"
      ${GetFileName} "$folder" $0
      ${DirState} "$folder" $1
      ${If} $0 == "${APP_FILENAME}"
      ${AndIf} $1 != 1
        ${Break}
      ${EndIf}
      StrCpy $folder "$folder\${APP_FILENAME}"
    ${Loop}

    ClearErrors
    CreateDirectory "$folder"
    GetTempFileName $0 "$folder"
    ${If} ${Errors}
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(cannotWrite)"
      Abort
    ${EndIf}
    Delete $0
  FunctionEnd

  Function takeFolder
    ; it has not been asked for if this is an update that runs by itself
    ${If} $folder != ""
      StrCpy $INSTDIR $folder
    ${EndIf}
  FunctionEnd
!macroend

!macro customInstall
  ; electron-builder has put a copy of the installer here, for updates that fetch only what has changed. There are none
  Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  ${GetParent} "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}" $0
  RMDir $0
  ClearErrors
!macroend

!macro customHeader
  !ifndef BUILD_UNINSTALLER
    LangString cannotWrite ${LANG_SIMPCHINESE} "这个位置写不进去，请换一个文件夹：$\r$\n$folder"
    LangString cannotWrite ${LANG_TRADCHINESE} "這個位置無法寫入，請換一個資料夾：$\r$\n$folder"
    LangString cannotWrite ${LANG_JAPANESE} "この場所には書き込めません。別のフォルダーを選んでください：$\r$\n$folder"
    LangString cannotWrite ${LANG_ENGLISH} "Nothing can be written there. Please choose another folder:$\r$\n$folder"
  !endif
!macroend
