import { DownloadIcon } from './Icons'

interface InstallBarProps {
  mode: 'native' | 'ios'
  onInstall: () => void
}

export function InstallBar({ mode, onInstall }: InstallBarProps) {
  return (
    <div className="install-bar">
      <DownloadIcon style={{ width: 22, height: 22, flexShrink: 0, color: 'var(--lime)' }} />
      <div className="ib-main">
        <b>Install Party DJ</b>
        <span>{mode === 'native' ? 'Add it to your home screen. Works like an app.' : 'Share → Add to Home Screen. Works like an app.'}</span>
      </div>
      <button onClick={onInstall}>{mode === 'native' ? 'Install' : 'How'}</button>
    </div>
  )
}
