import { useState } from 'react'
import { CheckCircle2, PackagePlus, RotateCcw } from 'lucide-react'
export default function EquipmentRegistration(){
 const [form,setForm]=useState({name:'',category:'Microcontroller',rfid:'',location:'',quantity:'1',description:''})
 const [saved,setSaved]=useState(false)
 const change=(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>{setForm({...form,[e.target.name]:e.target.value});setSaved(false)}
 const submit=(e:React.FormEvent)=>{e.preventDefault();setSaved(true);console.log('Prototype registration payload:',form)}
 return <div className="page"><div className="page-heading"><div><p className="eyebrow">ASSET MANAGEMENT</p><h1>Equipment Registration</h1><p className="muted">Register a new piece of laboratory equipment.</p></div></div>
 <div className="form-layout"><form className="panel form-panel" onSubmit={submit}><div className="panel-heading"><div><h3><PackagePlus size={19}/> Equipment information</h3><p className="muted">Fields marked * are required.</p></div></div>
 <div className="form-grid"><label className="field full">Equipment name *<input required name="name" value={form.name} onChange={change} placeholder="e.g. ESP32 Development Board"/></label>
 <label className="field">Category *<select name="category" value={form.category} onChange={change}><option>Microcontroller</option><option>Sensors</option><option>Test Equipment</option><option>Displays</option><option>Accessories</option><option>Other</option></select></label>
 <label className="field">RFID UID *<input required name="rfid" value={form.rfid} onChange={change} placeholder="e.g. A3:B2:91:10"/></label>
 <label className="field">Storage location *<input required name="location" value={form.location} onChange={change} placeholder="e.g. Rack A / Shelf 1"/></label>
 <label className="field">Quantity *<input required min="1" type="number" name="quantity" value={form.quantity} onChange={change}/></label>
 <label className="field full">Description / notes<textarea name="description" rows={4} value={form.description} onChange={change} placeholder="Enter specifications or additional notes..."/></label></div>
 {saved&&<div className="success-message"><CheckCircle2 size={18}/> Form validated. This prototype has not saved data to the backend.</div>}
 <div className="form-actions"><button type="button" className="secondary-btn" onClick={()=>{setForm({name:'',category:'Microcontroller',rfid:'',location:'',quantity:'1',description:''});setSaved(false)}}><RotateCcw size={16}/> Reset</button><button className="primary-btn" type="submit"><PackagePlus size={17}/> Validate registration</button></div>
 </form><aside className="panel tip-panel"><h3>Before registering</h3><ul><li>Confirm the equipment name and category.</li><li>Scan or enter the correct RFID tag UID.</li><li>Ensure the UID is not already assigned.</li><li>Choose a clear physical storage location.</li><li>For bulk stock, confirm the backend's tag-to-quantity rules first.</li></ul><p className="muted">The current form is a frontend prototype. The create-equipment API must be connected before it can persist records.</p></aside></div></div>
}
