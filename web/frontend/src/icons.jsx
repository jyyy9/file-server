// 单色线性图标：统一 stroke=currentColor，跟随文字颜色
const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

function Svg({ size = 16, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...base} style={{ flexShrink: 0 }}>
      {children}
    </svg>
  )
}

export function HomeIcon(p) {
  return <Svg {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></Svg>
}
export function ImageIcon(p) {
  return <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-4.5-4.5L7 21" /></Svg>
}
export function VideoIcon(p) {
  return <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9 5 3-5 3z" /></Svg>
}
export function DocIcon(p) {
  return <Svg {...p}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M8 13h8M8 17h5" /></Svg>
}
export function BoxIcon(p) {
  return <Svg {...p}><path d="m21 8-9-5-9 5 9 5 9-5Z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></Svg>
}
export function TrashIcon(p) {
  return <Svg {...p}><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /><path d="M10 11v6M14 11v6" /></Svg>
}
export function ArchiveIcon(p) {
  return <Svg {...p}><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" /><path d="M10 13h4" /></Svg>
}
// 站点标识：地球 + 树（与 favicon 一致）
export function LogoMark({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0 }}>
      <defs>
        <radialGradient id="lm-g" cx="36%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#DFF3FF" />
          <stop offset="100%" stopColor="#B8E0F9" />
        </radialGradient>
        <linearGradient id="lm-t" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2F7AB1" />
          <stop offset="100%" stopColor="#163A5F" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="26" r="15" fill="#DFF3FF" stroke="#163A5F" strokeWidth="3" />
      <circle cx="42" cy="21" r="4" fill="#FFFFFF" opacity="0.9" />
      <rect x="46.5" y="30" width="7" height="16" rx="2.5" fill="url(#lm-t)" />
      <circle cx="50" cy="63" r="29" fill="url(#lm-g)" stroke="#163A5F" strokeWidth="3" />
      <ellipse cx="50" cy="63" rx="29" ry="10.5" fill="none" stroke="#B8E0F9" strokeWidth="2" />
      <ellipse cx="50" cy="63" rx="17" ry="29" fill="none" stroke="#B8E0F9" strokeWidth="2" />
      <line x1="21" y1="63" x2="79" y2="63" stroke="#DFF3FF" strokeWidth="2" />
    </svg>
  )
}

export function CloudIcon(p) {
  return <Svg {...p}><path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.2 9.5 4 4 0 0 0 7 19Z" /></Svg>
}
