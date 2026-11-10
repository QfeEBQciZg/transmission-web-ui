import { TorrentStatus } from '../api/types'
import type { TorrentRow } from '../stores/torrents'

/** Visual state bucket driving status icons, progress bar colors, and status styling. */
export type TorrentVisualState =
  'downloading' | 'seeding' | 'checking' | 'stopped' | 'warning' | 'error'

/**
 * Map a torrent row to its canonical visual state.
 * Precedence: error -> warning -> checking -> seeding -> stopped -> downloading.
 */
export function getTorrentVisualState(
  row: Pick<TorrentRow, 'status' | 'isError' | 'warning'>,
): TorrentVisualState {
  if (row.isError) return 'error'
  if (row.warning) return 'warning'
  switch (row.status) {
    case TorrentStatus.check:
    case TorrentStatus.check_wait:
      return 'checking'
    case TorrentStatus.seed:
    case TorrentStatus.seed_wait:
      return 'seeding'
    case TorrentStatus.stopped:
      return 'stopped'
    default:
      return 'downloading'
  }
}
