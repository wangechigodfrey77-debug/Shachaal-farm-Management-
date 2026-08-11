export type UserRole = 'Farm Manager' | 'Executive' | 'Worker' | 'System Admin';

export interface UserProfile {
  uid: string;
  email: string;
  username?: string;
  password?: string;
  displayName: string;
  role: UserRole;
  isWhitelisted?: boolean;
  createdAt: string;
}

export interface CropCycle {
  id: string;
  cropType: string;
  variety: string;
  plantingDate: string;
  expectedHarvestDate?: string;
  landArea: number;
  status: 'planned' | 'growing' | 'harvested' | 'failed';
  fertilizerCost: number;
  labourCost: number;
  seedCost: number;
  plantingCost: number;
  harvestCost: number;
  totalProductionCost: number;
  managerUid: string;
}

export interface LivestockEntry {
  id: string;
  date: string;
  cowId: string;
  milkVolume: number;
  feedConsumed: number;
  recordedBy: string;
}

export interface Expense {
  id: string;
  date: string;
  category: 'wages' | 'feed' | 'maintenance' | 'veterinary' | 'other';
  amount: number;
  description: string;
  recordedBy: string;
}

export interface FarmSettings {
  milkPricePerLitre: number;
  eggPricePerUnit: number;
  waterPricePerUnit: number;
  availableCrops: string[];
  cropPrices?: Record<string, number>;
  updatedAt: string;
}

export interface PoultryEntry {
  id: string;
  date: string;
  eggCount: number;
  feedConsumed: number;
  recordedBy: string;
}

export interface Sale {
  id: string;
  date: string;
  productType: string;
  customer: string;
  customerPhone?: string;
  quantity: number;
  totalPrice: number;
  paymentStatus: 'paid' | 'outstanding';
  managerUid: string;
}

export interface Equipment {
  id: string;
  name: string;
  type: string;
  status: 'operational' | 'maintenance' | 'broken';
  lastService?: string;
  health?: number;
}

export interface ServiceRecord {
  id: string;
  equipmentId: string;
  serviceDate: string;
  performedBy: string;
  notes: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  assignedToUid: string;
  dueDate: string;
  status: 'to-do' | 'in-progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface Cow {
  id: string;
  name: string;
  tagNumber?: string;
  breed?: string;
  status: 'active' | 'sold' | 'deceased';
  soldDate?: string;
  notes?: string;
  // Breeding & Calving records
  lastServedDate?: string;
  dueServiceDate?: string;
  servedBy?: string;
  calfBornDate?: string;
  calfSex?: 'Male' | 'Female' | 'Unknown';
  createdAt: string;
}

export interface CowMilkRecord {
  id: string;
  cowId: string;
  date: string;
  volume: number;
  recordedBy: string;
  createdAt: string;
}

export interface CowFeedRecord {
  id: string;
  cowId: string;
  date: string;
  feedType: string;
  quantity: number;
  recordedBy: string;
  createdAt: string;
}

export interface InseminationRecord {
  id: string;
  cowId: string;
  dateInHeat: string;
  dateServed: string;
  breedServed: string;
  mode: 'bull' | 'AI';
  vetOfficer: string;
  remarksAfter21Days: string;
  createdAt: string;
}

export interface VetRecord {
  id: string;
  cowId: string;
  date: string;
  diagnosis: string;
  management: string;
  vetOfficer: string;
  createdAt: string;
}

export interface VaccinationRecord {
  id: string;
  cowId: string;
  date: string;
  vaccineType: string;
  vetOfficer: string;
  createdAt: string;
}

export interface CalfRecord {
  id: string;
  motherId: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Unknown';
  sire: string;
  birthWeight: number;
  status: 'Calf' | 'Weaned' | 'Transitioned' | 'Sold' | 'Deceased';
  weaningDate?: string;
  transitionDate?: string;
  notes?: string;
  createdAt: string;
}

export interface CalfMilkConsumptionRecord {
  id: string;
  calfId: string;
  date: string;
  volume: number; // in Litres
  recordedBy: string;
  createdAt: string;
}

export interface CCTVCamera {
  id: string;
  name: string;
  location: string;
  streamUrl: string;
  streamType: 'hls' | 'mjpeg' | 'embed' | 'mp4' | 'rtsp';
  status: 'online' | 'offline' | 'connecting';
  ipAddress?: string;
  port?: number;
  notes?: string;
  createdAt?: string;
}

export interface HeiferMilestoneRecord {
  id?: string;
  calfId: string;
  stageKey: string; // 'birth' | 'week2' | 'weaning' | 'month6' | 'month12' | 'month15'
  actualWeight?: number;
  actualDate?: string;
  completed?: boolean;
  notes?: string;
  updatedAt?: string;
}

export interface HeiferHeatLog {
  id: string;
  calfId: string;
  observedHeatDate: string;
  signsShown: string;
  inseminationDateSire: string;
  pregCheckDateResult: string;
  createdAt: string;
}


