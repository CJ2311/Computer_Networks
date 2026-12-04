export type Equipment = {
  id: string; name: string; category: string; rfid: string; location: string;
  status: 'Available' | 'Borrowed' | 'Maintenance'; quantity: number
}
export const initialEquipment: Equipment[] = [
  { id:'EQ-001', name:'ESP32 Development Board', category:'Microcontroller', rfid:'A3:B2:91:10', location:'Rack A / Shelf 1', status:'Available', quantity:12 },
  { id:'EQ-002', name:'Arduino Uno R3', category:'Microcontroller', rfid:'C4:12:AB:09', location:'Rack A / Shelf 2', status:'Borrowed', quantity:8 },
  { id:'EQ-003', name:'RFID RC522 Module', category:'Sensors', rfid:'D1:44:90:2F', location:'Rack B / Shelf 1', status:'Available', quantity:15 },
  { id:'EQ-004', name:'Digital Multimeter', category:'Test Equipment', rfid:'F2:31:AA:72', location:'Test Bench', status:'Maintenance', quantity:3 },
  { id:'EQ-005', name:'OLED Display 0.96 inch', category:'Displays', rfid:'B8:70:CC:11', location:'Rack B / Shelf 3', status:'Available', quantity:10 },
]
export const initialLoans = [
  { id:'TX-1042', item:'Arduino Uno R3', borrower:'Rahul Sharma', roll:'22CS041', issued:'20 Nov 2026', due:'22 Nov 2026', status:'Issued' },
  { id:'TX-1041', item:'Digital Multimeter', borrower:'Priya Nair', roll:'22CS018', issued:'18 Nov 2026', due:'19 Nov 2026', status:'Overdue' },
  { id:'TX-1038', item:'ESP32 Development Board', borrower:'Arjun Kumar', roll:'22CS056', issued:'17 Nov 2026', due:'21 Nov 2026', status:'Issued' },
]
export const initialMaintenance = [
  { id:'M-201', item:'Digital Multimeter', issue:'Display is flickering', reported:'19 Nov 2026', priority:'High', status:'In Progress' },
  { id:'M-202', item:'Arduino Uno R3', issue:'Damaged USB connector', reported:'18 Nov 2026', priority:'Medium', status:'Pending' },
]
export const initialScans = [
  { uid:'A3:B2:91:10', item:'ESP32 Development Board', result:'Recognized', time:'09:42:18' },
  { uid:'D1:44:90:2F', item:'RFID RC522 Module', result:'Recognized', time:'09:38:02' },
  { uid:'FF:10:AB:32', item:'Unknown tag', result:'Unregistered', time:'09:31:44' },
]
