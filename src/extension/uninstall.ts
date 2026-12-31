// Also clear any URL registered by an earlier build.
export function setUninstallPage(): void {
  void chrome.runtime.setUninstallURL('').catch(error => console.error('[uninstall] reset failed', error));
}
