import { createI18n } from 'vue-i18n'
import zhCN from './locales/zh-CN'
import en from './locales/en'

/** Message schema derived from the zh-CN locale (keep en in sync). */
export type MessageSchema = typeof zhCN

declare module 'vue-i18n' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DefineLocaleMessage extends MessageSchema {}
}

export const SUPPORT_LOCALES = ['zh-CN', 'en'] as const
export type SupportLocale = (typeof SUPPORT_LOCALES)[number]

export const DEFAULT_LOCALE: SupportLocale = 'zh-CN'

export const i18n = createI18n<[MessageSchema], SupportLocale>({
  legacy: false,
  locale: DEFAULT_LOCALE,
  fallbackLocale: 'en',
  messages: {
    'zh-CN': zhCN,
    en,
  },
})
