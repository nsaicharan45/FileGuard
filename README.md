# FileGuard

A privacy-focused, browser-based file integrity
verification application built with vanilla JavaScript.

## Overview

FileGuard detects changes in files by comparing
SHA-256 hashes against previously saved snapshots.

All file processing and snapshot storage happen
locally in the browser without requiring a backend.

## Screenshot

![FileGuard Dashboard](assets/fileguard-preview.png)

## Features

- Multiple file selection and drag-and-drop
- SHA-256 cryptographic hashing
- Persistent snapshot storage using IndexedDB
- Detection of unchanged, modified, missing
  and newly added files
- JSON snapshot import and export
- Snapshot schema validation
- Search and status-based filtering
- Downloadable verification reports
- Line-by-line text comparison using LCS
- Responsive and keyboard-accessible interface

## Tech Stack

- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- JavaScript ES Modules
- Web Crypto API
- IndexedDB
- File API
- Drag and Drop API

## Algorithms

| Algorithm | Purpose                      |
| --------- | ---------------------------- |
| SHA-256   | File content hashing         |
| Map       | Efficient file comparison    |
| Set       | Duplicate filename detection |
| LCS       | Line-by-line text comparison |

## Project Structure

```text
FileGuard/
├── index.html
├── style.css
├── js/
│   ├── app.js
│   ├── config.js
│   ├── database.js
│   ├── hashing.js
│   ├── verification.js
│   ├── text-diff.js
│   └── transfer.js
└── README.md
```

## How It Works

1. Select or drag files into the application.
2. Generate SHA-256 hashes.
3. Create and store a reference snapshot.
4. Select the current versions of the files.
5. Verify them against the saved snapshot.
6. Review the detected changes and download a report.

## Run Locally

1. Clone or download the repository.
2. Open the project folder in VS Code.
3. Open index.html using Live Server.

No external dependencies or backend setup are required.

## Privacy

File processing takes place locally in the browser.

Original text contents are persisted only when
the user enables the text storage option.

Exported snapshots may contain sensitive file
metadata and optional original text.

## Limitations

- Files are identified by their filenames.
- Duplicate filenames are not supported.
- Text comparison supports eligible UTF-8 files
  up to 128 KiB and 1,000 lines per file.
- Browser storage can be cleared.
- Snapshots are not complete file backups.
- Verification requires a trusted reference snapshot.

## Future Improvements

- Folder-based verification
- Web Workers for expensive computations
- Automated testing
- Digitally signed snapshots

## Live Demo

[Try FileGuard](https://nsaicharan45.github.io/FileGuard/)
