# TinyFlash

A lightweight flashcard application with spaced repetition (SM-2 algorithm), built with Tauri in Rust.

![Screenshot](screenshot.png)
![Screenshot Light](ss_light.png)

## Features

- **Spaced Repetition**: SM-2 algorithm (same as Anki) for optimal memory retention
- **Keyboard Shortcuts**: Full keyboard navigation
- **CSV Import**: Import flashcards from CSV files
- **CRUD Operations**: Add, review, list, and delete cards
- **Data Persistence**: Cards stored locally in SQLite database
- **Markdown + LaTeX Support**: Render cards with Markdown and LaTeX math formulas
- **Dark/Light Mode**: Toggle between dark and light themes
- **Cross-Platform**: Runs on Windows, macOS, and Linux

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `R` | Start review |
| `A` | Add new card |
| `L` | List all cards |
| `I` | Import CSV |
| `Space` | Reveal card answer (in review) |
| `1-4` | Rate card (Again/Hard/Good/Easy) |
| `ESC` / `←` | Go back |

## Data Storage

Cards are stored locally in a SQLite database:
- **Linux**: `~/.local/share/tinyflash-app/cards.db`
- **macOS**: `~/Library/Application Support/tinyflash-app/cards.db`
- **Windows**: `%LOCALAPPDATA%\tinyflash-app\cards.db`

On first launch, if an old `cards.json` file exists, it will be automatically migrated to SQLite.

## CSV Format

Import CSV files with two columns (no header):
```
question,answer
What is Go?,A programming language created by Google.
What is Tauri?,A framework for building desktop apps.
```

## Markdown + LaTeX Support

Cards support both Markdown formatting and LaTeX math formulas:

### Markdown

- **Bold**: `**text**`
- *Italic*: `*text*`
- `Code`: `` `code` ``
- Lists, blockquotes, and more

### LaTeX Math

- Inline math: `$E = mc^2$` renders as E = mc²
- Block math: `$$\int_0^\infty e^{-x^2} dx$$` renders as centered block equation

Example card:
```
Front: What is the quadratic formula?
Back: $$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$
```

Note: The text input remains a plain text field - no preview is shown while creating cards. Rendering is applied when reviewing.

## Building from Source

### Prerequisites

- [Rust](https://rustup.rs/) (latest stable)
- [Node.js](https://nodejs.org/) (v18+)
- Platform-specific build tools:
  - **Linux**: `sudo apt install libwebkit2gtk-4.1-dev libgtk-4.1-dev libadwaita-1-dev` (Ubuntu/Debian) or `sudo pacman -S webkit2gtk-4.1 gtk4 libadwaita` (Arch)
  - **macOS**: Xcode Command Line Tools
  - **Windows**: Visual Studio Build Tools

### Build Commands

```bash
# Install dependencies
npm install

# Development mode
npm run tauri dev

# Production build
npm run tauri build
```

The executable will be at `src-tauri/target/release/tinyflash-app`.

## Platform-Specific Build Instructions

### Arch Linux

```bash
# Install dependencies
sudo pacman -S webkit2gtk-4.1 gtk4 libadwaita rustup

# Initialize Rust (if not done)
rustup default stable

# Build
npm install
npm run tauri build
```

### Creating Desktop Shortcut (Linux)

To create a desktop shortcut for the application:

1. Create a `.desktop` file in `~/.local/share/applications/`:
```bash
nano ~/.local/share/applications/tinyflash-app.desktop
```

2. Add the following content:
```desktop
[Desktop Entry]
Name=TinyFlash
Comment=Flashcard app with spaced repetition
Exec=/path/to/tinyflash-app
Icon=/path/to/tinyflash-app.png
Terminal=false
Type=Application
Categories=Education;
```

3. Make it executable:
```bash
chmod +x ~/.local/share/applications/tinyflash-app.desktop
```

4. For desktop environments like GNOME or KDE, copy to desktop:
```bash
cp ~/.local/share/applications/tinyflash-app.desktop ~/Desktop/
```

Note: For a Tauri app, the executable path is typically `src-tauri/target/release/tinyflash-app` from the project root.

### Ubuntu/Debian

```bash
# Install dependencies
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev libgtk-4.1-dev libadwaita-1-dev build-essential curl

# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# Build
npm install
npm run tauri build
```

### macOS

```bash
# Install Xcode Command Line Tools (if needed)
xcode-select --install

# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# Build
npm install
npm run tauri build
```

### Windows

1. Install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with "Desktop development with C++"
2. Install [Rust](https://rustup.rs/)
3. Open Developer Command Prompt or PowerShell
4. Build:

```powershell
npm install
npm run tauri build
```

The executable will be at `src-tauri\target\release\tinyflash-app.exe`.

## License

MIT
