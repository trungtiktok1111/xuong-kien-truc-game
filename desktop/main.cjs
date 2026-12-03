const {app, BrowserWindow, net, protocol, shell} = require('electron');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

protocol.registerSchemesAsPrivileged([{
  scheme: 'xkg', privileges: {standard: true, secure: true, supportFetchAPI: true}
}]);

const root = path.resolve(__dirname, '..');
const home = 'xkg://app/index.html';

function localFile(requestUrl) {
  const url = new URL(requestUrl);
  if (url.hostname !== 'app') return null;
  let name;
  try { name = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html'; }
  catch { return null; }
  const file = path.resolve(root, name);
  const relative = path.relative(root, file);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative) ? file : null;
}

app.whenReady().then(() => {
  protocol.handle('xkg', request => {
    const file = localFile(request.url);
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response('Forbidden', {status: 403});
  });
  const window = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 640,
    backgroundColor: '#101923', autoHideMenuBar: true,
    webPreferences: {nodeIntegration: false, contextIsolation: true, sandbox: true}
  });
  window.webContents.setWindowOpenHandler(({url}) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return {action: 'deny'};
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== home) event.preventDefault();
  });
  window.loadURL(home);
});

app.on('window-all-closed', () => app.quit());
