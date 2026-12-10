# Xedoc Voice

The microphone for [Xedoc](https://marketplace.visualstudio.com/items?itemName=pegkosa.xedoc): speak your message instead of typing it.

When Xedoc Voice is installed, Xedoc shows a **microphone button** in its message box.

1. Click the microphone (or press **Ctrl+Alt+M**) and speak. A live waveform and a timer show that it is recording.
2. Click it again. Xedoc turns your speech into text and puts it in the message box.
3. Read the text, change it if you want, and send it.

**Esc** cancels a recording.

## Your privacy

- Xedoc Voice records **only** between your two clicks. At all other times the microphone is closed.
- While it records, VS Code shows **Recording** in the status bar, and your operating system shows that the microphone is in use.
- The recording stays in memory. Xedoc Voice writes no file, has no key and sends nothing anywhere.
- While it records, it tells Xedoc how loud the sound is (a number, not the sound), so the message box can show a live waveform.
- Xedoc sends the recording to OpenAI's speech-to-text service with the same OpenAI key you use for Codex, and puts the text in the message box. The recording is then removed from memory.
- A recording stops by itself after 10 minutes.

## Settings

- **Xedoc Voice: Select Microphone** (Command Palette) chooses the microphone. The default is the system microphone.

## Requirements

- Xedoc 0.7.7 or newer.
- An OpenAI API key for speech to text. If you sign in to Codex with an API key, Xedoc uses that key.
- Windows. macOS and Linux will follow after testing.

Xedoc Voice runs on the computer with the microphone, also when VS Code is connected to WSL, SSH or a container.

## Source code

https://github.com/pegkosa/xedoc-voice. How to build it: [BUILDING.md](https://github.com/pegkosa/xedoc-voice/blob/main/BUILDING.md).
