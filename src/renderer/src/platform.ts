/** True in a phone's browser, false in the app window on the PC. */
export const isWeb = (): boolean => window.api.platform === 'web'
