export type Status = 'submitted' | 'assigned' | 'in_progress' | 'resolved'
export type Priority = 'urgent' | 'high' | 'medium' | 'low'

export type TimelineEvent = {
  label: string
  detail?: string
  at: string
  done: boolean
}

export type Complaint = {
  id: string
  title: string
  category: string
  location: string
  status: Status
  priority: Priority
  submittedBy: string
  owner: string
  department: string
  createdAt: string
  dueIn: string
  overdue?: boolean
  timeline: TimelineEvent[]
}

export const statusMeta: Record<Status, { label: string; className: string; dot: string }> = {
  submitted: { label: 'Submitted', className: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
  assigned: { label: 'Assigned', className: 'bg-info-soft text-info', dot: 'bg-info' },
  in_progress: { label: 'In progress', className: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  resolved: { label: 'Resolved', className: 'bg-success-soft text-success', dot: 'bg-success' },
}

export const priorityMeta: Record<Priority, { label: string; rank: number; className: string }> = {
  urgent: { label: 'Urgent', rank: 0, className: 'text-danger' },
  high: { label: 'High', rank: 1, className: 'text-warning' },
  medium: { label: 'Medium', rank: 2, className: 'text-foreground' },
  low: { label: 'Low', rank: 3, className: 'text-muted-foreground' },
}

export const categories = [
  'Facilities',
  'IT & Network',
  'Hostel',
  'Academics',
  'Library',
  'Transport',
  'Safety',
]

export const studentComplaints: Complaint[] = [
  {
    id: 'CAS-2481',
    title: 'Wi-Fi drops every evening in Library, 2nd floor',
    category: 'IT & Network',
    location: 'Central Library · Floor 2',
    status: 'in_progress',
    priority: 'high',
    submittedBy: 'Aanya Mehta',
    owner: 'Rahul Verma',
    department: 'IT Services',
    createdAt: 'Dec 7',
    dueIn: '1 day left',
    timeline: [
      { label: 'Submitted', detail: 'You reported the issue', at: 'Dec 7, 6:42 PM', done: true },
      { label: 'Assigned to Rahul Verma', detail: 'IT Services · Network team', at: 'Dec 8, 9:10 AM', done: true },
      { label: 'Work in progress', detail: 'Access point AP-L2-04 being replaced', at: 'Dec 9, 11:30 AM', done: true },
      { label: 'Resolved', at: 'Expected by Dec 11', done: false },
    ],
  },
  {
    id: 'CAS-2463',
    title: 'Broken ceiling fan in Room 214, Block C',
    category: 'Hostel',
    location: 'Hostel Block C · Room 214',
    status: 'assigned',
    priority: 'medium',
    submittedBy: 'Aanya Mehta',
    owner: 'Suresh Kumar',
    department: 'Estate Office',
    createdAt: 'Dec 5',
    dueIn: '3 days left',
    timeline: [
      { label: 'Submitted', detail: 'You reported the issue', at: 'Dec 5, 10:02 PM', done: true },
      { label: 'Assigned to Suresh Kumar', detail: 'Estate Office · Electrical', at: 'Dec 6, 8:45 AM', done: true },
      { label: 'Work in progress', at: 'Pending', done: false },
      { label: 'Resolved', at: 'Expected by Dec 13', done: false },
    ],
  },
  {
    id: 'CAS-2397',
    title: 'Projector not working in Lecture Hall 3',
    category: 'Facilities',
    location: 'Academic Block A · LH-3',
    status: 'resolved',
    priority: 'high',
    submittedBy: 'Aanya Mehta',
    owner: 'Priya Nair',
    department: 'AV Support',
    createdAt: 'Nov 28',
    dueIn: 'Closed in 2 days',
    timeline: [
      { label: 'Submitted', at: 'Nov 28, 9:15 AM', done: true },
      { label: 'Assigned to Priya Nair', at: 'Nov 28, 11:00 AM', done: true },
      { label: 'Work in progress', at: 'Nov 29, 2:20 PM', done: true },
      { label: 'Resolved', detail: 'Lamp replaced and tested', at: 'Nov 30, 10:05 AM', done: true },
    ],
  },
]

export const staffQueue: Complaint[] = [
  {
    id: 'CAS-2502',
    title: 'Water leakage near main electrical panel',
    category: 'Safety',
    location: 'Science Block · Ground floor',
    status: 'assigned',
    priority: 'urgent',
    submittedBy: 'Dev Patel',
    owner: 'You',
    department: 'Estate Office',
    createdAt: '2h ago',
    dueIn: 'Due in 4h',
    timeline: [],
  },
  {
    id: 'CAS-2498',
    title: 'Hostel D lift stuck between floors twice this week',
    category: 'Hostel',
    location: 'Hostel Block D',
    status: 'in_progress',
    priority: 'urgent',
    submittedBy: 'Meera Iyer',
    owner: 'You',
    department: 'Estate Office',
    createdAt: '5h ago',
    dueIn: 'Overdue by 1h',
    overdue: true,
    timeline: [],
  },
  {
    id: 'CAS-2463',
    title: 'Broken ceiling fan in Room 214, Block C',
    category: 'Hostel',
    location: 'Hostel Block C · Room 214',
    status: 'assigned',
    priority: 'medium',
    submittedBy: 'Aanya Mehta',
    owner: 'You',
    department: 'Estate Office',
    createdAt: 'Dec 5',
    dueIn: '3 days left',
    timeline: [],
  },
  {
    id: 'CAS-2471',
    title: 'Washroom tap leaking in Academic Block B',
    category: 'Facilities',
    location: 'Academic Block B · Floor 1',
    status: 'in_progress',
    priority: 'high',
    submittedBy: 'Kabir Singh',
    owner: 'You',
    department: 'Estate Office',
    createdAt: 'Dec 6',
    dueIn: '1 day left',
    timeline: [],
  },
  {
    id: 'CAS-2455',
    title: 'Corridor lights flickering outside Room 108',
    category: 'Facilities',
    location: 'Admin Block · Floor 1',
    status: 'assigned',
    priority: 'low',
    submittedBy: 'Nisha Rao',
    owner: 'You',
    department: 'Estate Office',
    createdAt: 'Dec 4',
    dueIn: '5 days left',
    timeline: [],
  },
  {
    id: 'CAS-2449',
    title: 'Loose railing on Hostel A staircase',
    category: 'Safety',
    location: 'Hostel Block A · Stairwell 2',
    status: 'assigned',
    priority: 'high',
    submittedBy: 'Arjun Das',
    owner: 'You',
    department: 'Estate Office',
    createdAt: 'Dec 3',
    dueIn: '2 days left',
    timeline: [],
  },
]

export const weeklyVolume = [
  { week: 'Oct 20', submitted: 142, resolved: 128 },
  { week: 'Oct 27', submitted: 158, resolved: 141 },
  { week: 'Nov 3', submitted: 171, resolved: 162 },
  { week: 'Nov 10', submitted: 149, resolved: 155 },
  { week: 'Nov 17', submitted: 186, resolved: 170 },
  { week: 'Nov 24', submitted: 164, resolved: 172 },
  { week: 'Dec 1', submitted: 177, resolved: 181 },
  { week: 'Dec 8', submitted: 152, resolved: 149 },
]

export const departmentPerformance = [
  { name: 'IT Services', open: 38, avgHours: 21, sla: 94 },
  { name: 'Estate Office', open: 64, avgHours: 46, sla: 81 },
  { name: 'Hostel Admin', open: 29, avgHours: 33, sla: 88 },
  { name: 'AV Support', open: 9, avgHours: 14, sla: 97 },
  { name: 'Transport', open: 17, avgHours: 52, sla: 72 },
  { name: 'Library', open: 6, avgHours: 18, sla: 96 },
]

export const categoryBreakdown = [
  { name: 'Facilities', value: 412 },
  { name: 'IT & Network', value: 298 },
  { name: 'Hostel', value: 254 },
  { name: 'Academics', value: 131 },
  { name: 'Other', value: 107 },
]

export const escalations = [
  { id: 'CAS-2498', title: 'Hostel D lift stuck between floors', department: 'Estate Office', age: '26h' },
  { id: 'CAS-2412', title: 'Bus Route 4 consistently 30 min late', department: 'Transport', age: '4d' },
  { id: 'CAS-2386', title: 'Lab 2 fume hood not extracting', department: 'Estate Office', age: '6d' },
]
