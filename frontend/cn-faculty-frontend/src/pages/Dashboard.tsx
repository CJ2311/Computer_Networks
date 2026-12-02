import { Activity, AlertTriangle, ArrowUpRight, Boxes, CalendarClock, CheckCircle2, Package, RadioTower, Wrench } from 'lucide-react'
import StatCard from '../components/StatCard'
import StatusBadge from '../components/StatusBadge'
import { initialLoans, initialMaintenance, initialScans } from '../data/mockData'
export default function Dashboard() {
  return <div className="page">
    <div className="page-heading"><div><p className="eyebrow">OVERVIEW</p><h1>Dashboard</h1><p className="muted">Welcome back. Here's what's happening in your lab today.</p></div><div className="date-chip"><CalendarClock size={16}/> Friday, 20 November 2026</div></div>
    <section className="stats-grid">
      <StatCard title="Total equipment" value="248" note="Across all categories" icon={Boxes}/>
      <StatCard title="Available items" value="186" note="Ready for issue" icon={CheckCircle2} tone="green"/>
      <StatCard title="Currently borrowed" value="42" note="Items with students" icon={Package} tone="purple"/>
      <StatCard title="Needs attention" value="20" note="Maintenance / overdue" icon={AlertTriangle} tone="orange"/>
    </section>
    <section className="dashboard-grid">
      <article className="panel"><div className="panel-heading"><div><h3>Inventory overview</h3><p className="muted">Equipment status distribution</p></div><span className="subtle-tag">Current</span></div>
        <div className="inventory-visual"><div className="donut"><div><strong>248</strong><small>Total items</small></div></div><div className="legend"><p><i className="dot green-dot"/> Available <b>186 · 75%</b></p><p><i className="dot purple-dot"/> Borrowed <b>42 · 17%</b></p><p><i className="dot orange-dot"/> Maintenance <b>20 · 8%</b></p></div></div>
      </article>
      <article className="panel"><div className="panel-heading"><div><h3>Quick actions</h3><p className="muted">Common faculty operations</p></div></div><div className="quick-grid">
        <a href="/registration" className="quick-action"><PackagePlusIcon/><span><b>Register equipment</b><small>Add a new asset</small></span><ArrowUpRight size={16}/></a>
        <a href="/borrowing" className="quick-action"><Activity/><span><b>Issue / return</b><small>Manage transactions</small></span><ArrowUpRight size={16}/></a>
        <a href="/maintenance" className="quick-action"><Wrench/><span><b>Log maintenance</b><small>Track a repair</small></span><ArrowUpRight size={16}/></a>
        <a href="/rfid" className="quick-action"><RadioTower/><span><b>View scanner</b><small>Check scan activity</small></span><ArrowUpRight size={16}/></a>
      </div></article>
    </section>
    <section className="lower-grid">
      <article className="panel"><div className="panel-heading"><div><h3>Recent borrowing activity</h3><p className="muted">Latest equipment transactions</p></div><a className="text-link" href="/borrowing">View all</a></div><div className="table-wrap"><table><thead><tr><th>Equipment / Borrower</th><th>Due date</th><th>Status</th></tr></thead><tbody>{initialLoans.slice(0,3).map(x=><tr key={x.id}><td><b>{x.item}</b><small className="table-sub">{x.borrower} · {x.roll}</small></td><td>{x.due}</td><td><StatusBadge status={x.status}/></td></tr>)}</tbody></table></div></article>
      <article className="panel"><div className="panel-heading"><div><h3>Attention required</h3><p className="muted">Items that may need action</p></div><AlertTriangle size={18} className="warning-icon"/></div>{initialMaintenance.map(m=><div className="alert-row" key={m.id}><div className="alert-icon"><Wrench size={17}/></div><div><b>{m.item}</b><small>{m.issue}</small></div><StatusBadge status={m.status}/></div>)}<div className="scanner-mini"><div className="scanner-symbol"><RadioTower size={18}/></div><div><b>RFID scanner</b><small>Last activity 09:42:18</small></div><span className="live-pill"><i/> Online</span></div></article>
    </section>
  </div>
}
function PackagePlusIcon(){return <Package size={19}/>}
