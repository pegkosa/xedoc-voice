// Xedoc Voice: the microphone for Xedoc. It records only while Xedoc asks for it and gives the recording to Xedoc.
// It runs on the computer with the microphone (also when VS Code is connected to WSL, SSH or a container).
'use strict';
const vscode = require('vscode');
const { createVoice } = require('./voice');

let voice;
let sign;
let ticker;

function recorderClass() {
  // The native recorder is loaded only when it is needed.
  return require('@picovoice/pvrecorder-node').PvRecorder;
}

function showSign(on) {
  if (ticker) { clearInterval(ticker); ticker = undefined; }
  if (!on) { sign.hide(); return; }
  const started = Date.now();
  const update = () => { const s = Math.floor((Date.now() - started) / 1000); sign.text = `$(record) Recording ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  update(); sign.show(); ticker = setInterval(update, 1000);
}

function activate(context) {
  sign = vscode.window.createStatusBarItem('xedocVoice.recording', vscode.StatusBarAlignment.Left, 1000);
  sign.name = 'Xedoc Voice';
  sign.tooltip = 'Xedoc Voice is using the microphone';
  voice = createVoice({
    Recorder: new Proxy(function () {}, { construct: (_target, args) => new (recorderClass())(...args) }),
    devices: () => recorderClass().getAvailableDevices(),
    microphone: () => vscode.workspace.getConfiguration('xedocVoice').get('microphone', ''),
    onChange: showSign,
  });
  context.subscriptions.push(
    sign,
    { dispose: () => { voice.dispose(); showSign(false); } },
    // Used by Xedoc; not shown in the Command Palette.
    vscode.commands.registerCommand('xedocVoice.status', () => voice.status()),
    vscode.commands.registerCommand('xedocVoice.start', () => voice.start()),
    vscode.commands.registerCommand('xedocVoice.stop', () => voice.stop()),
    vscode.commands.registerCommand('xedocVoice.cancel', () => voice.cancel()),
    vscode.commands.registerCommand('xedocVoice.level', () => voice.level()),
    vscode.commands.registerCommand('xedocVoice.selectMicrophone', async () => {
      let names;
      try { names = recorderClass().getAvailableDevices(); } catch (error) { void vscode.window.showErrorMessage(`Xedoc Voice: ${error.message}`); return; }
      const current = vscode.workspace.getConfiguration('xedocVoice').get('microphone', '');
      const items = [{ label: 'System default', name: '' }, ...names.map(name => ({ label: name, name }))].map(item => ({ ...item, description: item.name === current ? 'current' : undefined }));
      const picked = await vscode.window.showQuickPick(items, { title: 'Xedoc Voice: Microphone' });
      if (picked) await vscode.workspace.getConfiguration('xedocVoice').update('microphone', picked.name, vscode.ConfigurationTarget.Global);
    }),
  );
}

function deactivate() { if (voice) voice.dispose(); }

module.exports = { activate, deactivate };
