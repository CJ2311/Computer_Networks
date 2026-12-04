import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
export default function Layout() {
  const [open,setOpen]=useState(false)
  return <div className="app-shell"><Sidebar open={open} onClose={()=>setOpen(false)}/><div className="main-area"><Header onMenu={()=>setOpen(true)}/><main className="page-container"><Outlet/></main><footer className="footer">Computer Networks Inventory Management System <span>Faculty Portal · Development preview</span></footer></div></div>
}
