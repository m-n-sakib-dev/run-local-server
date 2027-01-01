/** Channel names shared by main, preload and renderer so they can't drift apart. */
export const IPC = {
  /** Returns the whole snapshot (projects + commands); every mutation returns it too. */
  stateLoad: 'state:load',
  projectsCreate: 'projects:create',
  projectsUpdate: 'projects:update',
  projectsDelete: 'projects:delete',

  commandsCreate: 'commands:create',
  commandsUpdate: 'commands:update',
  commandsDelete: 'commands:delete',
  commandsStart: 'commands:start',
  commandsStop: 'commands:stop',
  commandsRestart: 'commands:restart',
  commandsGetAllRuntimeStatus: 'commands:getAllRuntimeStatus',
  commandsGetBuffer: 'commands:getBuffer',
  commandsResize: 'commands:resize',
  commandsWrite: 'commands:write',

  dialogSelectDirectory: 'dialog:selectDirectory',
  clipboardWriteText: 'clipboard:writeText',
  /** Renderer -> main: theme changed, so native chrome (title bar, dialogs) follows. */
  windowSetTheme: 'window:setTheme',

  settingsGetAutoLaunch: 'settings:getAutoLaunch',
  settingsSetAutoLaunch: 'settings:setAutoLaunch',

  remoteGetState: 'remote:getState',
  remoteSetEnabled: 'remote:setEnabled',
  remoteSetCredentials: 'remote:setCredentials',

  updatesGetState: 'updates:getState',
  updatesCheck: 'updates:check',
  updatesInstall: 'updates:install',

  // Push channels (main -> renderer)
  stateChanged: 'state:changed',
  ptyData: 'pty:data',
  commandsStatusChanged: 'commands:statusChanged',
  updatesStateChanged: 'updates:stateChanged'
} as const
