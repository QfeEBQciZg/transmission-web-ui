import { describe, expect, it } from 'vitest'
import rawSideNav from '../components/layout/SideNav.vue?raw'
import {
  getLabelIcon,
  IconLabelAnime,
  IconLabelArchive,
  IconLabelAudiobook,
  IconLabelBook,
  IconLabelDisc,
  IconLabelDocumentary,
  IconLabelEducation,
  IconLabelGame,
  IconLabelKeep,
  IconLabelMovie,
  IconLabelMusic,
  IconLabelPhoto,
  IconLabelPt,
  IconLabelSoftware,
  IconLabelSports,
  IconLabelSystem,
  IconLabelTag,
  IconLabelTv,
} from '../components/common/LabelSvgIcons'

describe('getLabelIcon', () => {
  it('maps all 5 built-in preset labels to their dedicated icons across diverse cases & whitespace', () => {
    // 1. TitleCase & Lowercase
    expect(getLabelIcon('Movies')).toBe(IconLabelMovie)
    expect(getLabelIcon('movies')).toBe(IconLabelMovie)
    expect(getLabelIcon('TV')).toBe(IconLabelTv)
    expect(getLabelIcon('tv')).toBe(IconLabelTv)
    expect(getLabelIcon('Music')).toBe(IconLabelMusic)
    expect(getLabelIcon('music')).toBe(IconLabelMusic)
    expect(getLabelIcon('Software')).toBe(IconLabelSoftware)
    expect(getLabelIcon('software')).toBe(IconLabelSoftware)
    expect(getLabelIcon('Games')).toBe(IconLabelGame)
    expect(getLabelIcon('games')).toBe(IconLabelGame)

    // 2. Full UPPERCASE
    expect(getLabelIcon('MOVIES')).toBe(IconLabelMovie)
    expect(getLabelIcon('MUSIC')).toBe(IconLabelMusic)
    expect(getLabelIcon('SOFTWARE')).toBe(IconLabelSoftware)
    expect(getLabelIcon('GAMES')).toBe(IconLabelGame)

    // 3. Mixed Case Variations
    expect(getLabelIcon('mOvIeS')).toBe(IconLabelMovie)
    expect(getLabelIcon('Tv')).toBe(IconLabelTv)
    expect(getLabelIcon('mUsIc')).toBe(IconLabelMusic)
    expect(getLabelIcon('sOfTwArE')).toBe(IconLabelSoftware)
    expect(getLabelIcon('gAmEs')).toBe(IconLabelGame)

    // 4. Leading / Trailing Whitespace & Newlines
    expect(getLabelIcon('  Movies  ')).toBe(IconLabelMovie)
    expect(getLabelIcon(' tv ')).toBe(IconLabelTv)
    expect(getLabelIcon('\tMusic\n')).toBe(IconLabelMusic)
    expect(getLabelIcon('  Software')).toBe(IconLabelSoftware)
    expect(getLabelIcon('Games  ')).toBe(IconLabelGame)

    // 5. Singular / Base Tokens
    expect(getLabelIcon('Movie')).toBe(IconLabelMovie)
    expect(getLabelIcon('Game')).toBe(IconLabelGame)
    expect(getLabelIcon('Song')).toBe(IconLabelMusic)
    expect(getLabelIcon('App')).toBe(IconLabelSoftware)
  })

  it('recognizes commonly used Chinese and English label names across all core categories', () => {
    // 电影 (Movies & Cinema)
    expect(getLabelIcon('电影')).toBe(IconLabelMovie)
    expect(getLabelIcon('Film')).toBe(IconLabelMovie)
    expect(getLabelIcon('Cinema')).toBe(IconLabelMovie)
    expect(getLabelIcon('院线')).toBe(IconLabelMovie)
    expect(getLabelIcon('影片')).toBe(IconLabelMovie)

    // 电视剧 (TV & Series)
    expect(getLabelIcon('电视剧')).toBe(IconLabelTv)
    expect(getLabelIcon('剧集')).toBe(IconLabelTv)
    expect(getLabelIcon('美剧')).toBe(IconLabelTv)
    expect(getLabelIcon('日剧')).toBe(IconLabelTv)
    expect(getLabelIcon('韩剧')).toBe(IconLabelTv)
    expect(getLabelIcon('综艺')).toBe(IconLabelTv)
    expect(getLabelIcon('Series')).toBe(IconLabelTv)
    expect(getLabelIcon('Drama')).toBe(IconLabelTv)

    // 音乐 (Music & Audio)
    expect(getLabelIcon('音乐')).toBe(IconLabelMusic)
    expect(getLabelIcon('无损')).toBe(IconLabelMusic)
    expect(getLabelIcon('FLAC')).toBe(IconLabelMusic)
    expect(getLabelIcon('OST')).toBe(IconLabelMusic)
    expect(getLabelIcon('Lossless')).toBe(IconLabelMusic)
    expect(getLabelIcon('HiRes')).toBe(IconLabelMusic)
    expect(getLabelIcon('Soundtrack')).toBe(IconLabelMusic)

    // 软件 (Software & Applications)
    expect(getLabelIcon('软件')).toBe(IconLabelSoftware)
    expect(getLabelIcon('Apps')).toBe(IconLabelSoftware)
    expect(getLabelIcon('Application')).toBe(IconLabelSoftware)
    expect(getLabelIcon('工具')).toBe(IconLabelSoftware)
    expect(getLabelIcon('Plugin')).toBe(IconLabelSoftware)

    // 游戏 (Games)
    expect(getLabelIcon('游戏')).toBe(IconLabelGame)
    expect(getLabelIcon('Switch')).toBe(IconLabelGame)
    expect(getLabelIcon('Steam')).toBe(IconLabelGame)
    expect(getLabelIcon('PS5')).toBe(IconLabelGame)
    expect(getLabelIcon('单机')).toBe(IconLabelGame)

    // 动漫 (Anime & ACG)
    expect(getLabelIcon('动漫')).toBe(IconLabelAnime)
    expect(getLabelIcon('番剧')).toBe(IconLabelAnime)
    expect(getLabelIcon('动画')).toBe(IconLabelAnime)
    expect(getLabelIcon('Anime')).toBe(IconLabelAnime)
    expect(getLabelIcon('ACG')).toBe(IconLabelAnime)

    // 电子书 (Books & Literature)
    expect(getLabelIcon('电子书')).toBe(IconLabelBook)
    expect(getLabelIcon('图书')).toBe(IconLabelBook)
    expect(getLabelIcon('小说')).toBe(IconLabelBook)
    expect(getLabelIcon('漫画')).toBe(IconLabelBook)
    expect(getLabelIcon('Ebooks')).toBe(IconLabelBook)
    expect(getLabelIcon('EPUB')).toBe(IconLabelBook)

    // 有声书 (Audiobooks & Podcasts)
    expect(getLabelIcon('有声书')).toBe(IconLabelAudiobook)
    expect(getLabelIcon('Podcast')).toBe(IconLabelAudiobook)
    expect(getLabelIcon('播客')).toBe(IconLabelAudiobook)

    // 纪录片 (Documentaries)
    expect(getLabelIcon('纪录片')).toBe(IconLabelDocumentary)
    expect(getLabelIcon('Documentary')).toBe(IconLabelDocumentary)
    expect(getLabelIcon('BBC')).toBe(IconLabelDocumentary)
    expect(getLabelIcon('Discovery')).toBe(IconLabelDocumentary)

    // 教程 (Education)
    expect(getLabelIcon('教程')).toBe(IconLabelEducation)
    expect(getLabelIcon('Courses')).toBe(IconLabelEducation)
    expect(getLabelIcon('公开课')).toBe(IconLabelEducation)

    // 体育 (Sports)
    expect(getLabelIcon('体育')).toBe(IconLabelSports)
    expect(getLabelIcon('Sports')).toBe(IconLabelSports)
    expect(getLabelIcon('NBA')).toBe(IconLabelSports)

    // 摄影/壁纸 (Photos)
    expect(getLabelIcon('壁纸')).toBe(IconLabelPhoto)
    expect(getLabelIcon('Photography')).toBe(IconLabelPhoto)
    expect(getLabelIcon('Wallpaper')).toBe(IconLabelPhoto)

    // 系统 (System & OS)
    expect(getLabelIcon('Linux')).toBe(IconLabelSystem)
    expect(getLabelIcon('系统镜像')).toBe(IconLabelSystem)
    expect(getLabelIcon('Ubuntu')).toBe(IconLabelSystem)
    expect(getLabelIcon('Windows')).toBe(IconLabelSystem)

    // 4K & 原盘 (Disc & High Definition)
    expect(getLabelIcon('4K')).toBe(IconLabelDisc)
    expect(getLabelIcon('原盘')).toBe(IconLabelDisc)
    expect(getLabelIcon('Remux')).toBe(IconLabelDisc)
    expect(getLabelIcon('Blu-ray')).toBe(IconLabelDisc)
    expect(getLabelIcon('UHD')).toBe(IconLabelDisc)
    expect(getLabelIcon('1080p')).toBe(IconLabelDisc)

    // 归档 (Archive & Backup)
    expect(getLabelIcon('备份')).toBe(IconLabelArchive)
    expect(getLabelIcon('Archive')).toBe(IconLabelArchive)
    expect(getLabelIcon('合集')).toBe(IconLabelArchive)

    // 保种 (Keep & Seed Preservation)
    expect(getLabelIcon('保种')).toBe(IconLabelKeep)
    expect(getLabelIcon('收藏')).toBe(IconLabelKeep)
    expect(getLabelIcon('官种')).toBe(IconLabelKeep)
    expect(getLabelIcon('Favorite')).toBe(IconLabelKeep)
    expect(getLabelIcon('永久')).toBe(IconLabelKeep)
    expect(getLabelIcon('VIP')).toBe(IconLabelKeep)

    // PT 相关 (PT & Traffic)
    expect(getLabelIcon('刷流')).toBe(IconLabelPt)
    expect(getLabelIcon('Free')).toBe(IconLabelPt)
    expect(getLabelIcon('PT')).toBe(IconLabelPt)
  })

  it('matches compound label names with various delimiters, bracket styles, and CJK-ASCII compound words', () => {
    // Delimiters: Space, Hyphen, Underscore, Slash, Dot
    expect(getLabelIcon('4K Movies')).toBe(IconLabelMovie)
    expect(getLabelIcon('PC-Games')).toBe(IconLabelGame)
    expect(getLabelIcon('Linux_ISO')).toBe(IconLabelSystem)
    expect(getLabelIcon('Music/FLAC')).toBe(IconLabelMusic)
    expect(getLabelIcon('Software.Tools')).toBe(IconLabelSoftware)

    // Chinese compound terms
    expect(getLabelIcon('长期保种')).toBe(IconLabelKeep)
    expect(getLabelIcon('动作电影')).toBe(IconLabelMovie)
    expect(getLabelIcon('无损音乐')).toBe(IconLabelMusic)
    expect(getLabelIcon('热门电视剧')).toBe(IconLabelTv)

    // Brackets and punctuation
    expect(getLabelIcon('[电影] 流浪地球')).toBe(IconLabelMovie)
    expect(getLabelIcon('【动漫】鬼灭之刃')).toBe(IconLabelAnime)
    expect(getLabelIcon('(保种) 官方发布')).toBe(IconLabelKeep)
    expect(getLabelIcon('《电子书》三体')).toBe(IconLabelBook)

    // CJK-ASCII transition splitting
    expect(getLabelIcon('4K资源')).toBe(IconLabelDisc)
    expect(getLabelIcon('PT种子')).toBe(IconLabelPt)
    expect(getLabelIcon('Remux版')).toBe(IconLabelDisc)
    expect(getLabelIcon('FLAC分轨')).toBe(IconLabelMusic)
    expect(getLabelIcon('Switch独占')).toBe(IconLabelGame)

    // Punctuation boundaries
    expect(getLabelIcon('Anime!')).toBe(IconLabelAnime)
    expect(getLabelIcon('Movies;TV')).toBe(IconLabelMovie)
    expect(getLabelIcon('[Movies]')).toBe(IconLabelMovie)
    expect(getLabelIcon('4K+HDR')).toBe(IconLabelDisc)

    // Priority: content category preferred over resolution qualifier
    expect(getLabelIcon('4K Movies')).toBe(IconLabelMovie)
    expect(getLabelIcon('1080p Drama')).toBe(IconLabelTv)
    expect(getLabelIcon('4K Documentary')).toBe(IconLabelDocumentary)
    expect(getLabelIcon('4K 动漫')).toBe(IconLabelAnime)
    expect(getLabelIcon('长期保种 电影')).toBe(IconLabelMovie)
  })

  it('strictly prevents false-matching English substrings inside unrelated words', () => {
    // 1. tv substring traps
    expect(getLabelIcon('creative')).toBe(IconLabelTag)
    expect(getLabelIcon('activity')).toBe(IconLabelTag)

    // 2. docu substring traps
    expect(getLabelIcon('document')).toBe(IconLabelTag)

    // 3. os / rom / app substring traps
    expect(getLabelIcon('platform')).toBe(IconLabelTag)

    // 4. ost substring traps
    expect(getLabelIcon('post')).toBe(IconLabelTag)
    expect(getLabelIcon('costume')).toBe(IconLabelTag)

    // 5. app substring traps
    expect(getLabelIcon('apple')).toBe(IconLabelTag)
    expect(getLabelIcon('happy')).toBe(IconLabelTag)

    // 6. art substring traps
    expect(getLabelIcon('smart')).toBe(IconLabelTag)
    expect(getLabelIcon('start')).toBe(IconLabelTag)
    expect(getLabelIcon('earth')).toBe(IconLabelTag)

    // 7. os substring traps
    expect(getLabelIcon('host')).toBe(IconLabelTag)
    expect(getLabelIcon('close')).toBe(IconLabelTag)

    // 8. pt substring traps
    expect(getLabelIcon('option')).toBe(IconLabelTag)
    expect(getLabelIcon('opt')).toBe(IconLabelTag)

    // 9. free substring traps
    expect(getLabelIcon('freeze')).toBe(IconLabelTag)
    expect(getLabelIcon('freedom')).toBe(IconLabelTag)

    // 10. ape / hd / steam / book / soft / game traps
    expect(getLabelIcon('grape')).toBe(IconLabelTag)
    expect(getLabelIcon('shadow')).toBe(IconLabelTag)
    expect(getLabelIcon('stream')).toBe(IconLabelTag)
    expect(getLabelIcon('booking')).toBe(IconLabelTag)
    expect(getLabelIcon('softball')).toBe(IconLabelTag)
    expect(getLabelIcon('gameplay')).toBe(IconLabelTag)
  })

  it('falls back to the catch-all IconLabelTag for unknown, empty, special characters, or invalid inputs', () => {
    expect(getLabelIcon('MyCustomLabel')).toBe(IconLabelTag)
    expect(getLabelIcon('Project-Alpha')).toBe(IconLabelTag)
    expect(getLabelIcon('2026')).toBe(IconLabelTag)
    expect(getLabelIcon('12345')).toBe(IconLabelTag)
    expect(getLabelIcon('未分类')).toBe(IconLabelTag)
    expect(getLabelIcon('待删')).toBe(IconLabelTag)

    // Empty and whitespace strings
    expect(getLabelIcon('')).toBe(IconLabelTag)
    expect(getLabelIcon('   ')).toBe(IconLabelTag)
    expect(getLabelIcon('\t\n\r')).toBe(IconLabelTag)

    // Punctuation and symbols
    expect(getLabelIcon('!@#$%')).toBe(IconLabelTag)
    expect(getLabelIcon('---')).toBe(IconLabelTag)
    expect(getLabelIcon('...')).toBe(IconLabelTag)

    // Defensive falsy / nullish values
    expect(getLabelIcon(undefined as unknown as string)).toBe(IconLabelTag)
    expect(getLabelIcon(null as unknown as string)).toBe(IconLabelTag)
  })

  it('renders valid SVG vnodes with correct viewBox and monochrome stroke for all icons', () => {
    const allIcons = [
      IconLabelMovie,
      IconLabelTv,
      IconLabelMusic,
      IconLabelSoftware,
      IconLabelGame,
      IconLabelAnime,
      IconLabelBook,
      IconLabelAudiobook,
      IconLabelDocumentary,
      IconLabelEducation,
      IconLabelSports,
      IconLabelPhoto,
      IconLabelSystem,
      IconLabelDisc,
      IconLabelArchive,
      IconLabelKeep,
      IconLabelPt,
      IconLabelTag,
    ]

    expect(allIcons).toHaveLength(18)

    for (const Icon of allIcons) {
      const vnode = Icon({}, { attrs: {}, slots: {}, emit: () => {} }) as {
        type?: string
        props?: Record<string, unknown>
      }
      expect(vnode).toBeTruthy()
      expect(vnode.type).toBe('svg')
      expect(vnode.props?.viewBox).toBe('0 0 24 24')
      expect(vnode.props?.fill).toBe('none')
      expect(vnode.props?.stroke).toBe('currentColor')
      expect(vnode.props?.['stroke-width']).toBe('2')
    }
  })

  it('wires getLabelIcon into SideNav.vue with monochrome currentColor inheritance', () => {
    expect(rawSideNav).toContain('getLabelIcon(name)')
    expect(rawSideNav).not.toContain('.dot')
    expect(rawSideNav).not.toContain(':style="{ color:')
    expect(rawSideNav).not.toContain(':style="{ backgroundColor:')
  })
})
