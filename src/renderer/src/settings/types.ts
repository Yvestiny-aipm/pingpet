export type PageKey = 'pet' | 'bubble' | 'agent' | 'general'

export interface ToastState {
  id: number
  message: string
  tone: 'default' | 'error'
}
