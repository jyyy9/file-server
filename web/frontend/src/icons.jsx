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
// 站点标识：地球（与 favicon 一致）
export function LogoMark({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ flexShrink: 0 }}>
      <defs>
        <radialGradient id="lm-g" cx="35%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#DFF3FF" />
          <stop offset="100%" stopColor="#B8E0F9" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="41" fill="url(#lm-g)" stroke="#163A5F" strokeWidth="4" />
      <ellipse cx="50" cy="50" rx="41" ry="15.5" fill="none" stroke="#2F7AB1" strokeWidth="2.2" opacity="0.75" />
      <ellipse cx="50" cy="50" rx="16" ry="41" fill="none" stroke="#2F7AB1" strokeWidth="2.2" opacity="0.75" />
      <line x1="9" y1="50" x2="91" y2="50" stroke="#2F7AB1" strokeWidth="2.2" opacity="0.75" />
      <path d="M26 24a32 32 0 0 1 14-8" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
    </svg>
  )
}

export function CloudIcon(p) {
  return <Svg {...p}><path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.2 9.5 4 4 0 0 0 7 19Z" /></Svg>
}
