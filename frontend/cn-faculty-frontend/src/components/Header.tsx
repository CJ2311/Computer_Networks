import { Bell, Menu, Search } from 'lucide-react'
export default function Header({onMenu}:{onMenu:()=>void}) {
  return <header className="topbar"><button className="icon-btn menu-btn" onClick={onMenu} aria-label="Open navigation"><Menu/></button><div className="crumb">Faculty Portal <span>/</span> <b>Inventory Management</b></div><div className="top-actions"><label className="top-search"><Search size={16}/><input placeholder="Search inventory..." aria-label="Search inventory"/></label><button className="icon-btn notification" aria-label="Notifications"><Bell size={19}/><i/></button><div className="profile"><div className="avatar">FA</div><div><b>Faculty Admin</b><small>Administrator</small></div></div></div></header>
}
