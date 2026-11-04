import { h, type FunctionalComponent } from 'vue'

/**
 * Minimalist 24x24 stroke SVG icons for torrent labels in the sidebar.
 * Visually aligned with StatusSvgIcons.ts (stroke="currentColor", stroke-width="2").
 */

function svg(children: ReturnType<typeof h>[]): ReturnType<typeof h> {
  return h(
    'svg',
    {
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    children,
  )
}

/** Movies / Film (Built-in preset: "Movies") */
export const IconLabelMovie: FunctionalComponent = () =>
  svg([
    h('rect', { width: '18', height: '18', x: '3', y: '3', rx: '2' }),
    h('path', { d: 'M7 3v18M17 3v18M3 7.5h4M17 7.5h4M3 12h18M3 16.5h4M17 16.5h4' }),
  ])

/** TV / Series / Drama (Built-in preset: "TV") */
export const IconLabelTv: FunctionalComponent = () =>
  svg([
    h('rect', { width: '20', height: '15', x: '2', y: '7', rx: '2', ry: '2' }),
    h('polyline', { points: '17 2 12 7 7 2' }),
  ])

/** Music / Audio (Built-in preset: "Music") */
export const IconLabelMusic: FunctionalComponent = () =>
  svg([
    h('path', { d: 'M9 18V5l12-2v13' }),
    h('circle', { cx: '6', cy: '18', r: '3' }),
    h('circle', { cx: '18', cy: '16', r: '3' }),
  ])

/** Software / Applications (Built-in preset: "Software") */
export const IconLabelSoftware: FunctionalComponent = () =>
  svg([
    h('rect', { x: '2', y: '4', width: '20', height: '16', rx: '2' }),
    h('path', { d: 'M2 8h20M6 6h.01M10 6h.01M8 12l3 2.5L8 17M13 17h3' }),
  ])

/** Games / Gaming (Built-in preset: "Games") */
export const IconLabelGame: FunctionalComponent = () =>
  svg([
    h('line', { x1: '6', x2: '10', y1: '12', y2: '12' }),
    h('line', { x1: '8', x2: '8', y1: '10', y2: '14' }),
    h('line', { x1: '15', x2: '15.01', y1: '13', y2: '13' }),
    h('line', { x1: '18', x2: '18.01', y1: '11', y2: '11' }),
    h('rect', { width: '20', height: '12', x: '2', y: '6', rx: '2' }),
  ])

/** Anime / Animation / ACG */
export const IconLabelAnime: FunctionalComponent = () =>
  svg([
    h('path', {
      d: 'm12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z',
    }),
    h('path', { d: 'M5 3v4M3 5h4M19 17v4M17 19h4' }),
  ])

/** Books / E-Books / Comics / Magazines */
export const IconLabelBook: FunctionalComponent = () =>
  svg([
    h('path', { d: 'M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z' }),
    h('path', { d: 'M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z' }),
  ])

/** Audiobooks / Podcasts / Radio */
export const IconLabelAudiobook: FunctionalComponent = () =>
  svg([
    h('path', {
      d: 'M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3',
    }),
  ])

/** Documentary / Nature / History */
export const IconLabelDocumentary: FunctionalComponent = () =>
  svg([
    h('circle', { cx: '12', cy: '12', r: '10' }),
    h('path', { d: 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20' }),
    h('path', { d: 'M2 12h20' }),
  ])

/** Education / Courses / Tutorials */
export const IconLabelEducation: FunctionalComponent = () =>
  svg([
    h('path', { d: 'M22 10v6M2 10l10-5 10 5-10 5z' }),
    h('path', { d: 'M6 12v5c3 3 9 3 12 0v-5' }),
  ])

/** Sports / Matches / Fitness */
export const IconLabelSports: FunctionalComponent = () =>
  svg([
    h('path', { d: 'M6 9H4.5a2.5 2.5 0 0 1 0-5H6' }),
    h('path', { d: 'M18 9h1.5a2.5 2.5 0 0 0 0-5H18' }),
    h('path', { d: 'M4 22h16' }),
    h('path', { d: 'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22' }),
    h('path', { d: 'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22' }),
    h('path', { d: 'M18 2H6v7a6 6 0 0 0 12 0V2Z' }),
  ])

/** Photos / Images / Wallpapers / Design */
export const IconLabelPhoto: FunctionalComponent = () =>
  svg([
    h('rect', { width: '18', height: '18', x: '3', y: '3', rx: '2', ry: '2' }),
    h('circle', { cx: '9', cy: '9', r: '2' }),
    h('path', { d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21' }),
  ])

/** OS / System / Linux / Hardware / Firmware */
export const IconLabelSystem: FunctionalComponent = () =>
  svg([
    h('rect', { width: '16', height: '16', x: '4', y: '4', rx: '2' }),
    h('rect', { width: '6', height: '6', x: '9', y: '9', rx: '1' }),
    h('path', { d: 'M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2' }),
  ])

/** Blu-ray / 4K / Remux / Optical Disc */
export const IconLabelDisc: FunctionalComponent = () =>
  svg([
    h('circle', { cx: '12', cy: '12', r: '10' }),
    h('circle', { cx: '12', cy: '12', r: '3' }),
    h('path', { d: 'M6.3 6.3a8 8 0 0 0-1.8 4.2M17.7 17.7a8 8 0 0 0 1.8-4.2' }),
  ])

/** Archive / Backup / Datasets */
export const IconLabelArchive: FunctionalComponent = () =>
  svg([
    h('rect', { width: '20', height: '5', x: '2', y: '3', rx: '1' }),
    h('path', { d: 'M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8' }),
    h('path', { d: 'M10 12h4' }),
  ])

/** Keep / Permanent Seeding / Favorites / Official */
export const IconLabelKeep: FunctionalComponent = () =>
  svg([
    h('polygon', {
      points:
        '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2',
    }),
  ])

/** PT / Free / Bonus / Traffic */
export const IconLabelPt: FunctionalComponent = () =>
  svg([
    h('path', { d: 'M6 3h12l4 6-10 13L2 9Z' }),
    h('path', { d: 'M11 3 8 9l4 13 4-13-3-6' }),
    h('path', { d: 'M2 9h20' }),
  ])

/** Catch-all default Tag icon for any unrecognized label */
export const IconLabelTag: FunctionalComponent = () =>
  svg([
    h('path', {
      d: 'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
    }),
    h('circle', { cx: '7.5', cy: '7.5', r: '1', fill: 'currentColor' }),
  ])

// ---------------------------------------------------------------------------
// Label-name -> Icon resolution
// ---------------------------------------------------------------------------

interface CategoryRule {
  icon: FunctionalComponent
  /** Lowercase exact or token matches (ASCII / English words) */
  tokens: readonly string[]
  /** Substring matches (primarily CJK terms that do not use word spaces) */
  substrings: readonly string[]
}

const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    icon: IconLabelMovie,
    tokens: ['movie', 'movies', 'film', 'films', 'cinema'],
    substrings: ['电影', '影片', '影视', '院线'],
  },
  {
    icon: IconLabelTv,
    tokens: [
      'tv',
      'tv show',
      'tv shows',
      'tv-show',
      'tv-shows',
      'series',
      'tv-series',
      'drama',
      'dramas',
      'show',
      'shows',
      'sitcom',
      'variety',
    ],
    substrings: [
      '电视剧',
      '剧集',
      '美剧',
      '日剧',
      '韩剧',
      '英剧',
      '国产剧',
      '港剧',
      '台剧',
      '泰剧',
      '综艺',
      '真人秀',
      '连续剧',
      '短剧',
    ],
  },
  {
    icon: IconLabelMusic,
    tokens: [
      'music',
      'audio',
      'song',
      'songs',
      'album',
      'albums',
      'ost',
      'soundtrack',
      'flac',
      'mp3',
      'wav',
      'ape',
      'm4a',
      'aac',
      'alac',
      'lossless',
      'hires',
      'hi-res',
      'dsd',
      'concert',
      'live',
      'mv',
    ],
    substrings: [
      '音乐',
      '歌曲',
      '无损',
      '专辑',
      '原声',
      '纯音乐',
      '古典',
      '流行',
      '摇滚',
      '说唱',
      '爵士',
      '演唱会',
      '音乐会',
      '黑胶',
    ],
  },
  {
    icon: IconLabelSoftware,
    tokens: [
      'software',
      'soft',
      'app',
      'apps',
      'application',
      'applications',
      'program',
      'programs',
      'tool',
      'tools',
      'utility',
      'utilities',
      'plugin',
      'plugins',
    ],
    substrings: ['软件', '应用', '程序', '工具', '插件', '办公', '开发'],
  },
  {
    icon: IconLabelGame,
    tokens: [
      'game',
      'games',
      'gaming',
      'videogame',
      'videogames',
      'pc game',
      'pc games',
      'rom',
      'roms',
      'switch',
      'nsw',
      'ps4',
      'ps5',
      'xbox',
      'steam',
      'galgame',
    ],
    substrings: ['游戏', '单机', '主机', '掌机', '网游', '手游', '模拟器'],
  },
  {
    icon: IconLabelAnime,
    tokens: ['anime', 'animation', 'cartoon', 'cartoons', 'acg', 'donghua', 'ova', 'oad'],
    substrings: ['动漫', '动画', '番剧', '新番', '完结番', '国漫', '日漫', '剧场版', '二次元'],
  },
  {
    icon: IconLabelAudiobook,
    tokens: ['audiobook', 'audiobooks', 'podcast', 'podcasts', 'radio', 'asmr'],
    substrings: [
      '有声书',
      '有声小说',
      '有声读物',
      '听书',
      '播客',
      '广播剧',
      '相声',
      '评书',
      '脱口秀',
    ],
  },
  {
    icon: IconLabelBook,
    tokens: [
      'book',
      'books',
      'ebook',
      'ebooks',
      'e-book',
      'e-books',
      'novel',
      'novels',
      'reading',
      'literature',
      'magazine',
      'magazines',
      'comic',
      'comics',
      'manga',
      'pdf',
      'epub',
      'mobi',
      'azw',
      'azw3',
      'cbr',
      'cbz',
      'calibre',
    ],
    substrings: [
      '书籍',
      '电子书',
      '图书',
      '小说',
      '文学',
      '读物',
      '杂志',
      '期刊',
      '漫画',
      '绘本',
      '轻小说',
      '网文',
      '文献',
      '论文',
    ],
  },
  {
    icon: IconLabelDocumentary,
    tokens: [
      'documentary',
      'documentaries',
      'docu',
      'bbc',
      'nhk',
      'discovery',
      'natgeo',
      'nature',
      'history',
    ],
    substrings: ['纪录片', '纪实', '科教', '人文', '自然', '历史', '探索', '地理'],
  },
  {
    icon: IconLabelEducation,
    tokens: [
      'education',
      'educational',
      'course',
      'courses',
      'tutorial',
      'tutorials',
      'lesson',
      'lessons',
      'lecture',
      'lectures',
      'study',
      'learning',
      'training',
      'mooc',
    ],
    substrings: [
      '教育',
      '课程',
      '教程',
      '学习',
      '公开课',
      '网课',
      '讲座',
      '培训',
      '考试',
      '考研',
      '考公',
      '外语',
      '英语',
    ],
  },
  {
    icon: IconLabelSports,
    tokens: [
      'sport',
      'sports',
      'fitness',
      'workout',
      'football',
      'soccer',
      'basketball',
      'nba',
      'fifa',
      'ufc',
      'f1',
      'olympics',
    ],
    substrings: [
      '体育',
      '运动',
      '赛事',
      '比赛',
      '足球',
      '篮球',
      '网球',
      '健身',
      '奥运',
      '世界杯',
      '欧冠',
    ],
  },
  {
    icon: IconLabelPhoto,
    tokens: [
      'photo',
      'photos',
      'photography',
      'picture',
      'pictures',
      'image',
      'images',
      'pic',
      'pics',
      'wallpaper',
      'wallpapers',
      'art',
      'design',
      'cg',
      'illustration',
      'raw',
    ],
    substrings: [
      '图片',
      '照片',
      '摄影',
      '壁纸',
      '图集',
      '相册',
      '画集',
      '插画',
      '设计',
      '素材',
      '写真',
    ],
  },
  {
    icon: IconLabelSystem,
    tokens: [
      'os',
      'system',
      'iso',
      'linux',
      'ubuntu',
      'debian',
      'arch',
      'fedora',
      'centos',
      'windows',
      'win10',
      'win11',
      'macos',
      'osx',
      'android',
      'ios',
      'firmware',
      'driver',
      'drivers',
      'vm',
      'docker',
      'nas',
      'openwrt',
      'pve',
      'proxmox',
      'esxi',
    ],
    substrings: ['系统', '镜像', '操作系统', '固件', '驱动', '装机', '虚拟机', '软路由'],
  },
  {
    icon: IconLabelDisc,
    tokens: [
      '4k',
      'uhd',
      '2160p',
      '1080p',
      '720p',
      '8k',
      'hd',
      'hdr',
      'dolby',
      'bluray',
      'blu-ray',
      'bd',
      'bdmv',
      'bdiso',
      'remux',
      'web-dl',
      'webdl',
      'webrip',
      'bdrip',
      'dvdrip',
      'hdtv',
      'dvd',
    ],
    substrings: ['原盘', '蓝光', '高清', '超高清', '高码', '杜比'],
  },
  {
    icon: IconLabelArchive,
    tokens: [
      'archive',
      'archives',
      'backup',
      'backups',
      'data',
      'dataset',
      'datasets',
      'database',
      'storage',
      'collection',
      'pack',
    ],
    substrings: ['归档', '备份', '数据包', '资料', '资料库', '数据集', '合集', '打包', '冷备'],
  },
  {
    icon: IconLabelKeep,
    tokens: [
      'keep',
      'permanent',
      'longterm',
      'long-term',
      'seed',
      'seeding',
      'favorite',
      'favorites',
      'fav',
      'star',
      'starred',
      'vip',
      'pinned',
      'important',
      'official',
      'no-delete',
      'nodelete',
    ],
    substrings: [
      '保种',
      '长期',
      '永久',
      '永不删',
      '禁止删除',
      '收藏',
      '星标',
      '重要',
      '官种',
      '官组',
      '禁转',
      '限转',
      '主力',
    ],
  },
  {
    icon: IconLabelPt,
    tokens: [
      'pt',
      'bt',
      'private',
      'free',
      'freeleech',
      'fl',
      '2xfree',
      'bonus',
      'brush',
      'ratio',
      'hr',
      'h&r',
      'seedbox',
    ],
    substrings: ['刷流', '免费', '大包', '魔力', '考核'],
  },
]

/** Fast O(1) lookup table for exact normalized label names. */
const EXACT_MAP = new Map<string, FunctionalComponent>()

for (const rule of CATEGORY_RULES) {
  for (const t of rule.tokens) {
    if (!EXACT_MAP.has(t)) EXACT_MAP.set(t, rule.icon)
  }
  for (const sub of rule.substrings) {
    if (!EXACT_MAP.has(sub)) EXACT_MAP.set(sub, rule.icon)
  }
}

/**
 * Resolve a sidebar icon component for a given label name:
 * 1. Built-in presets & exact common label names (case-insensitive)
 * 2. Word-token match (English) or keyword substring match (Chinese)
 * 3. Catch-all tag icon (`IconLabelTag`)
 */
export function getLabelIcon(name?: string | null): FunctionalComponent {
  if (!name || typeof name !== 'string') return IconLabelTag
  const norm = name.trim().toLowerCase()
  if (!norm) return IconLabelTag

  // 1. Exact match (handles built-in presets "Movies", "TV", "Music", "Software", "Games" and exact aliases)
  const exact = EXACT_MAP.get(norm)
  if (exact) return exact

  // 2. Separate CJK and ASCII alphanumeric words (e.g. "4K资源" -> "4k 资源", "PT种子" -> "pt 种子", "Remux版" -> "remux 版")
  const spaced = norm
    .replace(/([a-z0-9])([\u4e00-\u9fa5])/g, '$1 $2')
    .replace(/([\u4e00-\u9fa5])([a-z0-9])/g, '$1 $2')

  // 3. Tokenize by any non-alphanumeric, non-CJK characters (punctuation, symbols, whitespace)
  const parts = spaced.split(/[^a-z0-9\u4e00-\u9fa5]+/).filter(Boolean)

  // 4. Also generate adjacent 2-word combinations to handle terms like "blu ray" -> "bluray"
  const tokensToCheck = new Set(parts)
  for (let i = 0; i < parts.length - 1; i++) {
    tokensToCheck.add(parts[i] + parts[i + 1])
  }

  // 5. Evaluate CATEGORY_RULES in prioritized order (primary categories before qualifiers)
  for (const rule of CATEGORY_RULES) {
    for (const token of rule.tokens) {
      if (tokensToCheck.has(token)) return rule.icon
    }
    for (const sub of rule.substrings) {
      if (norm.includes(sub)) return rule.icon
    }
  }

  return IconLabelTag
}
