import { NavLink } from 'react-router-dom'
import { Activity, LayoutDashboard, Package, PackagePlus, ArrowLeftRight, Wrench, RadioTower, Network, X } from 'lucide-react'
const links = [
  {to:'/',label:'Dashboard',icon:LayoutDashboard},
  {to:'/inventory',label:'Equipment Inventory',icon:Package},
  {to:'/registration',label:'Equipment Registration',icon:PackagePlus},
  {to:'/borrowing',label:'Borrowing & Returns',icon:ArrowLeftRight},
  {to:'/maintenance',label:'Maintenance Management',icon:Wrench},
  {to:'/rfid',label:'RFID Monitoring',icon:RadioTower},
]
export default function Sidebar({open,onClose}:{open:boolean;onClose:()=>void}) {
  return <>
    {open && <button className="scrim" aria-label="Close navigation" onClick={onClose}/>}
    <aside className={`sidebar ${open?'sidebar-open':''}`}>
      <div className="brand"><div className="brand-mark"><Network size={22}/></div><div><strong>CN INVENTORY</strong><small>Faculty Portal</small></div><button className="icon-btn mobile-close" onClick={onClose}><X/></button></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav>{links.map(({to,label,icon:Icon})=><NavLink key={to} to={to} end={to==='/'} onClick={onClose} className={({isActive})=>`nav-link ${isActive?'active':''}`}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="online-dot"/> System interface <span className="version">v1.0</span></div>
    </aside>
  </>
}
