import { useMemo, useState } from 'react'
import { Download, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { initialEquipment } from '../data/mockData'
export default function EquipmentInventory(){
 const [q,setQ]=useState(''); const [status,setStatus]=useState('All')
 const rows=useMemo(()=>initialEquipment.filter(x=>(x.name+x.id+x.category+x.rfid).toLowerCase().includes(q.toLowerCase())&&(status==='All'||x.status===status)),[q,status])
 return <div className="page"><div className="page-heading"><div><p className="eyebrow">ASSET MANAGEMENT</p><h1>Equipment Inventory</h1><p className="muted">View and manage equipment registered in the laboratory.</p></div><Link className="primary-btn" to="/registration"><Plus size={17}/> Add equipment</Link></div>
 <div className="panel"><div className="toolbar"><label className="search-box"><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by name, ID, category or RFID..."/></label><select value={status} onChange={e=>setStatus(e.target.value)}><option>All</option><option>Available</option><option>Borrowed</option><option>Maintenance</option></select><button className="secondary-btn" onClick={()=>window.alert('Connect export to the backend when the reports API is ready.')}><Download size={16}/> Export</button></div>
 <div className="table-wrap"><table><thead><tr><th>Asset ID</th><th>Equipment</th><th>Category</th><th>RFID UID</th><th>Location</th><th>Quantity</th><th>Status</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td className="code">{x.id}</td><td><b>{x.name}</b></td><td>{x.category}</td><td className="code">{x.rfid}</td><td>{x.location}</td><td>{x.quantity}</td><td><StatusBadge status={x.status}/></td></tr>)}</tbody></table>{rows.length===0&&<div className="empty-state">No equipment matches your search.</div>}</div><div className="table-foot">Showing {rows.length} of {initialEquipment.length} sample records</div></div></div>
}
