import type { LucideIcon } from 'lucide-react'
type Props = { title:string; value:string | number; note:string; icon:LucideIcon; tone?:string }
export default function StatCard({title,value,note,icon:Icon,tone='blue'}:Props) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20}/></div><div><p className="muted">{title}</p><h2>{value}</h2><small className="muted">{note}</small></div></article>
}
