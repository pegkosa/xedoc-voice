# Building Xedoc Voice

You need **Node.js 22**, **Python 3** and **Git**.

```sh
git clone https://github.com/pegkosa/xedoc-voice.git
cd xedoc-voice
npm ci
npm run package
```

`npm run package` runs the tests (with a fake microphone) and creates `dist/xedoc-voice-<version>.vsix`. Every file in it gets
the same fixed time and order, so the same sources always make the same file, on your PC and on GitHub.

A tag such as `v0.1.0` (the same version as in `package.json`) starts the **Release** workflow on GitHub: it tests, builds
and attaches the VSIX to a GitHub release.
Install it with **Extensions** view → **…** → **Install from VSIX…**.

Xedoc Voice is the microphone for [Xedoc](https://github.com/pegkosa/xedoc): it only records and gives the recording to Xedoc.
