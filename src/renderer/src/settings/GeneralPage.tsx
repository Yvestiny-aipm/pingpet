import {
  Compass,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Power,
  RotateCcw,
  ShieldCheck
} from 'lucide-react'
import type { Snapshot } from '@shared/types'
import { Badge, Button, Callout, Card, PageHead, Row, SectionHead, Switch } from './ui'
import logoUrl from '../assets/logo.png'

export interface GeneralPageProps {
  snapshot: Snapshot
  onResetPosition: () => void
  onToggleVisible: () => void
  onReveal: () => void
  onQuit: () => void
}

export default function GeneralPage(props: GeneralPageProps): JSX.Element {
  const { snapshot } = props
  const { settings, appVersion } = snapshot

  return (
    <div className="pp-page">
      <PageHead title="通用设置" actions={<Badge tone="neutral">v{appVersion}</Badge>} />

      <section className="pp-section">
        <SectionHead title="桌面" />
        <Card padded={false} className="pp-settings-card">
          <Row
            title="显示桌宠"
            icon={settings.petVisible ? <Eye size={15} /> : <EyeOff size={15} />}
            control={
              <Switch
                label="显示桌宠"
                checked={settings.petVisible}
                onChange={props.onToggleVisible}
              />
            }
          />
          <Row
            title="桌宠位置"
            icon={<Compass size={15} />}
            control={
              <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={props.onResetPosition}>
                重置位置
              </Button>
            }
          />
          <Row
            title="导入目录"
            icon={<FolderOpen size={15} />}
            control={
              <Button variant="ghost" onClick={props.onReveal}>
                打开
              </Button>
            }
          />
        </Card>
      </section>

      <section className="pp-section">
        <SectionHead title="版本" />
        <Card padded={false} className="pp-settings-card">
          <Row
            title="当前版本"
            icon={<Download size={15} />}
            control={<span className="pp-version">v{appVersion}</span>}
          />
        </Card>
      </section>

      <Callout tone="neutral" icon={<ShieldCheck size={16} />}>
        <strong>隐私边界</strong>
        <span>
          PingPet 完全不联网，只读取你电脑上的本地记录。
        </span>
      </Callout>

      <section className="pp-section">
        <SectionHead title="关于 PingPet" />
        <div className="pp-about">
          <img src={logoUrl} alt="" className="pp-about__logo" />
          <div className="pp-about__copy">
            <h3>PingPet</h3>
            <div className="pp-about__meta">
              <span>v{appVersion}</span>
              <span>macOS · Apple Silicon</span>
              <span>本地优先</span>
            </div>
          </div>
          <Button variant="ghost" icon={<Power size={14} />} onClick={props.onQuit}>
            退出 PingPet
          </Button>
        </div>
      </section>
    </div>
  )
}
