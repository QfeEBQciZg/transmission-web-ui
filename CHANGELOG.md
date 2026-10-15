# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [v0.1.3] - 2026-10-15

### Fixed
- **Multi-select label editing**: Applied differential label updates so non-shared labels on individual torrents are preserved during batch edits.
- **Detail table selection persistence**: Preserved multi-row selections across background poll updates in the Files and Trackers tabs.
- **Speed limit value preservation**: Retained existing speed limit values when unchecking speed limits instead of resetting them to `0`.
- **Polling and RPC reliability**: Prevented duplicate polling loops, capped HTTP 409 session handshakes to a single retry, and isolated post-action refresh errors.
- **Dialog and state consistency**: Synced settings drafts after config import/reset, prevented hiding the default download directory, and kept status bar free space scoped to the default directory.

### Security
- **Install script hardening**: Verified downloaded release archives against `sha256sums.txt` and removed the `--rpc-auth` CLI flag in `scripts/install.sh`.

## [v0.1.2] - 2026-10-10

### Fixed
- **Table sorting for upload ratio** (`upload_ratio`): Mapped special Transmission RPC values (`-2` for infinite ratio mapped to `+Infinity`, `-1` for inactive mapped to `-1`) to resolve inverse column sorting.
- **Reset and import column widths**: Replaced `$patch` with full state assignment (`$state = ...`) in `resetToDefaults()` and `importConfig()` so empty/cleared column widths are completely overwritten.
- **Change directory dialog checkbox synchronization**: Automatically reset `verifyAfter` to `false` when "Move data" is deselected.
- **File reader error handling**: Added `onerror` handler and synchronized file input reset in `ImportConfigDialog`.
- **Standard column backfilling**: Ensured `normalizeColumns` appends any missing standard columns to `order` for legacy configs.
- **Name cell error badge**: Added a dedicated error tooltip badge in the name cell for torrents with errors, preventing tooltip flicker while maintaining high error visibility.

### Refactored
- **Remove confirmation dialog target structure**: Replaced parallel `ids` and `names` arrays with a unified `targets` object array to eliminate potential indexing mismatches.
- **Column configuration sanitization**: Extracted `normalizeColumns` to sanitize column configurations, isolate default state, and prevent name column hiding deadlocks.

## [v0.1.1] - 2026-10-08

### Added
- **Release auto-download in install script**: Enhanced `scripts/install.sh` to support downloading the latest release tarball directly from GitHub, version selection, domestic mirror acceleration, Transmission 4.1+ verification, and official WebUI backup and `--restore`.

### Fixed
- **Duplicate tooltip flicker**: Removed redundant native `title` attribute from `TorrentCell.vue` to resolve duplicate tooltip conflicts with Element Plus.
- **Duplicate keys in delete confirmation**: Used torrent ID instead of torrent name as `:key` in `RemoveConfirmDialog.vue`.
- **File input re-selection**: Reset input value after selecting a file in `ImportConfigDialog.vue` so the same file can be re-selected.
- **Upload ratio format**: Fixed `uploadRatio` formatting where `-1` (none uploaded) was mistakenly displayed as `∞` (corrected to `-`).
- **Move and verify linkage**: Restricted verify argument in `ChangeDirDialog.vue` to only execute when move is active.
- **Prevent hiding name column**: Disabled hiding the primary "Name" column in table header context menu and store.

### Documentation
- Refined README documentation phrasing and added quick restore instructions (`--restore`).

## [v0.1.0] - 2026-09-06

### Added
- **Initial release of transmission-web-ui**: Modern, lightweight web interface replacing the Transmission built-in WebUI.
  - **Technology stack**: Vue 3, Vite, TypeScript, Pinia, Element Plus, vue-i18n.
  - **Transmission 4.1+ only**: Exclusively supports JSON-RPC 2.0 (RPC version semver ≥ 6.0.0).
  - **UI/UX design**: Clean desktop layout featuring Header, Toolbar, Filter Tree, Torrent Table, 5 Detail Tabs, and Status Bar.
  - **Key Features**:
    - Torrent table with customizable columns, sorting, pagination/virtualized scrolling, and rich context menu.
    - 5 detail tabs: General (Pieces grid), Trackers, Files (with priority settings), Peers (with geolocation flag query), and Options.
    - System configuration dialog (Basic, Network, Bandwidth, Scheduled Limits, Directory Dictionary, etc.).
    - Batch torrent management: add by URL/file, drag-and-drop, start, pause, remove, re-announce, verify, change directory, set labels, speed limits, and tracker replacement.
    - Automated CI/CD release workflow generating `.tar.gz`, `.zip`, and SHA256 checksums.
    - Standalone `scripts/install.sh` installation script.
