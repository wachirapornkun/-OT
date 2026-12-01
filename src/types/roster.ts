export type StaffCategory = 'RN' | 'PN' | 'NA';
export type EmploymentType = 'fulltime' | 'parttime';

export type MainShiftCode = '' | 'ช' | 'บ' | 'ช/บ' | '0' | 'ป่วย' | 'กิจ' | 'vac';
export type NightShiftCode = '' | 'ด';
export type WorkloadShiftCode =
  | ''
  | 'ช*'
  | 'บ*'
  | 'ด*'
  | 'ช*/บ*'
  | 'ช*/ด*'
  | 'บ*/ด*'
  | 'ช*/บ*/ด*';
export type StandbyShiftCode = '' | 'ด';
export type PublicHolidayShiftCode =
  | ''
  | 'ช'
  | 'บ'
  | 'ด'
  | 'ช/บ'
  | 'ช/ด'
  | 'บ/ด'
  | 'ช/บ/ด';
export type SmcShiftCode = '' | 'SMC';

export type ShiftRowKey =
  | 'mainShifts'
  | 'nightShifts'
  | 'workloadShifts'
  | 'standbyShifts'
  | 'publicHolidayShifts'
  | 'smcShifts';

export interface DepartmentSettings {
  hospitalName: string;
  departmentName: string;
  schedulerName: string;
  schedulerTitle: string;
  schedulerPosition: string;
  approverName: string;
  approverTitle: string;
  approverPosition: string;
  rnOtRate: number;
  rnWorkloadRate: number;
  rnStandbyRate: number;
  rnPublicHolidayOtRate: number;
  pnOtRate: number;
  pnWorkloadRate: number;
  pnStandbyRate: number;
  pnPublicHolidayOtRate: number;
  naOtRate: number;
  naWorkloadRate: number;
  naStandbyRate: number;
  naPublicHolidayOtRate: number;
  rnParttimeOtRate?: number;
  pnParttimeOtRate?: number;
  naParttimeOtRate?: number;
  publicHolidayRateLabel: string;
  visibility: 'department';
}

export interface StaffMember {
  staffId: string;
  orderIndex: number;
  fullName: string;
  category: StaffCategory;
  employmentType?: EmploymentType;
  positionLabel: string;
  positionSubLabel: string;
  ownerUid: string;
  active: boolean;
  visibility: 'department';
}

export function getStaffEmploymentType(
  staff: Pick<StaffMember, 'employmentType'> | null | undefined,
): EmploymentType {
  return staff?.employmentType === 'parttime' ? 'parttime' : 'fulltime';
}

export type ProductivityMode = 'asa' | 'cases' | 'directHours';
export type ProductivityStaffScope = 'RN' | 'ALL';

export interface AnesthesiaProductivityInput {
  mode: ProductivityMode;
  staffScope: ProductivityStaffScope;
  hoursPerShift: number;
  reliefFactor: number; // ตัวคูณเผื่อวันลา/อบรม/หยุดพักผ่อนตามสูตรกองการพยาบาล (1.0 / 1.2 / 1.4)
  includeWorkloadInOt: boolean;
  includeSmcInOt: boolean;
  includeStandbyInHours: boolean;
  // เกณฑ์กองการพยาบาล: จำแนกประเภทผู้ป่วยวิสัญญีตาม ASA Physical Status Class I–V
  asa1Cases: number;
  asa1HoursPerCase: number;
  asa2Cases: number;
  asa2HoursPerCase: number;
  asa3Cases: number;
  asa3HoursPerCase: number;
  asa4Cases: number;
  asa4HoursPerCase: number;
  asa5Cases: number;
  asa5HoursPerCase: number;
  // ทางเลือก: จำแนกตามเทคนิค/ประเภทบริการวิสัญญี
  gaCases: number;
  gaHoursPerCase: number;
  gaComplexCases: number;
  gaComplexHoursPerCase: number;
  regionalCases: number;
  regionalHoursPerCase: number;
  macCases: number;
  macHoursPerCase: number;
  clinicVisitCases: number;
  clinicVisitHoursPerCase: number;
  directRequiredHours: number;
}

export const DEFAULT_ANESTHESIA_PRODUCTIVITY: AnesthesiaProductivityInput = {
  mode: 'asa',
  staffScope: 'RN',
  hoursPerShift: 7,
  reliefFactor: 1.4,
  includeWorkloadInOt: true,
  includeSmcInOt: true,
  includeStandbyInHours: false,
  // ค่ามาตรฐานชั่วโมงการพยาบาลวิสัญญีต่อรายตามระดับ ASA (วิจัยภาระงานตามกรอบกองการพยาบาล)
  asa1Cases: 0,
  asa1HoursPerCase: 3.53,
  asa2Cases: 0,
  asa2HoursPerCase: 5.33,
  asa3Cases: 0,
  asa3HoursPerCase: 6.64,
  asa4Cases: 0,
  asa4HoursPerCase: 7.12,
  asa5Cases: 0,
  asa5HoursPerCase: 7.53,
  gaCases: 0,
  gaHoursPerCase: 3.5,
  gaComplexCases: 0,
  gaComplexHoursPerCase: 5.0,
  regionalCases: 0,
  regionalHoursPerCase: 2.5,
  macCases: 0,
  macHoursPerCase: 1.5,
  clinicVisitCases: 0,
  clinicVisitHoursPerCase: 0.5,
  directRequiredHours: 0,
};

export interface RosterMonth {
  monthId: string; // YYYY-MM (AD)
  yearAD: number;
  monthNumber: number; // 1..12
  holidays: number[]; // 1..31 (วันหยุดราชการ + เสาร์-อาทิตย์)
  publicHolidays?: number[]; // 1..31 (วันหยุดนักขัตฤกษ์ที่ใช้อัตราค่าเวรนักขัตฤกษ์)
  payDateLabel: string; // e.g., พ.ย.-69
  headerNote?: string; // ข้อความมุมขวาบนตาราง OT Full-time (16pt, default 'OT')
  parttimeHeaderNote?: string; // ข้อความมุมขวาบนตาราง OT Part-time (16pt, default 'OT Part-time')
  workloadHeaderNote?: string; // ข้อความมุมขวาบนตาราง Workload (16pt, default 'Workload')
  smcHeaderNote?: string; // ข้อความมุมขวาบนตาราง SMC (16pt, default 'SMC')
  productivity?: AnesthesiaProductivityInput; // ข้อมูลภาระงานวิสัญญีสำหรับคิด Productivity ประจำเดือน
  status: 'open' | 'locked';
  visibility: 'department';
}

export interface MonthlyShiftEntry {
  monthId: string;
  staffId: string;
  ownerUid: string;
  mainShifts: Record<string, MainShiftCode>;
  nightShifts: Record<string, NightShiftCode>;
  workloadShifts: Record<string, WorkloadShiftCode>;
  standbyShifts: Record<string, StandbyShiftCode>;
  publicHolidayShifts?: Record<string, PublicHolidayShiftCode>;
  smcShifts?: Record<string, SmcShiftCode>;
  visibility: 'department';
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  linkedStaffId: string;
  role: 'staff' | 'admin';
}

export interface PersonMonthlySummary {
  staff: StaffMember;
  entry: MonthlyShiftEntry | null;
  // Roster summary columns (หมายเหตุ)
  workingDaysCount: number; // เช้า (วันทำการ + ป่วย + กิจ + vac)
  afternoonNightRegularCount: number; // บ/ด ทำการ (ปกติ 0)
  mainRowOtCount: number; // OT ช + OT บ ในแถวที่ 1
  offCount: number; // off (0)
  nightOtCount: number; // แถวที่ 2 เวรดึก OT
  workloadCount: number; // แถวที่ 3 Work load (ช*, บ*, ด*)
  standbyCount: number; // แถวที่ 4 เวรดึก Standby

  // Day arrays for official reimbursement form (all OT days)
  otMorningDays: number[];
  otAfternoonDays: number[];
  otNightDays: number[];
  standbyDays: number[];

  // Split regular vs public-holiday OT days (used when publicHolidayOtRate !== otRate)
  regularOtMorningDays: number[];
  regularOtAfternoonDays: number[];
  regularOtNightDays: number[];
  publicHolidayOtMorningDays: number[];
  publicHolidayOtAfternoonDays: number[];
  publicHolidayOtNightDays: number[];
  publicHolidayOtCount: number;
  hasDistinctPublicHolidayRate: boolean;

  // Explicit 4th-box / 5th-row special public-holiday shifts (ช, บ, ด - Fuchsia)
  explicitPublicHolidayMorningDays: number[];
  explicitPublicHolidayAfternoonDays: number[];
  explicitPublicHolidayNightDays: number[];
  explicitPublicHolidayCount: number;

  workloadMorningDays: number[];
  workloadAfternoonDays: number[];
  workloadNightDays: number[];

  // SMC shifts (SMC — Purple, separate table)
  smcDays: number[];
  smcCount: number;

  // Applicable rates
  otRate: number;
  publicHolidayOtRate: number;
  workloadRate: number;
  standbyRate: number;

  // Monetary totals (Baht)
  otMorningAmount: number;
  otAfternoonAmount: number;
  otNightAmount: number;
  publicHolidayOtAmount: number;
  standbyAmount: number;
  regularOtTotal: number;

  workloadMorningAmount: number;
  workloadAfternoonAmount: number;
  workloadNightAmount: number;
  workloadTotal: number;

  grandTotal: number;
}

export const DEFAULT_DEPARTMENT_SETTINGS: DepartmentSettings = {
  hospitalName: 'โรงพยาบาลบางพลี จังหวัดสมุทรปราการ',
  departmentName: 'กลุ่มงานการพยาบาลวิสัญญี',
  schedulerName: 'นางสาววชิราภรณ์ กุลสันติธรรม',
  schedulerTitle: 'พยาบาลวิชาชีพชำนาญการพิเศษ (ด้านการพยาบาลวิสัญญี)',
  schedulerPosition: 'หัวหน้ากลุ่มงานการพยาบาลวิสัญญี',
  approverName: 'นางสาวจริยา จันทร์เรื่อง',
  approverTitle: 'พยาบาลวิชาชีพชำนาญการพิเศษ ปฏิบัติหน้าที่',
  approverPosition: 'รองผู้อำนวยการฝ่ายการพยาบาล',
  rnOtRate: 720,
  rnWorkloadRate: 720,
  rnStandbyRate: 360,
  rnPublicHolidayOtRate: 720,
  pnOtRate: 440,
  pnWorkloadRate: 440,
  pnStandbyRate: 220,
  pnPublicHolidayOtRate: 440,
  naOtRate: 400,
  naWorkloadRate: 400,
  naStandbyRate: 200,
  naPublicHolidayOtRate: 400,
  rnParttimeOtRate: 720,
  pnParttimeOtRate: 440,
  naParttimeOtRate: 400,
  publicHolidayRateLabel: 'ค่าเวรวันหยุดนักขัตฤกษ์',
  visibility: 'department',
};

export const CATEGORY_LABELS: Record<StaffCategory, string> = {
  RN: 'พยาบาลวิชาชีพ',
  PN: 'ผู้ช่วยพยาบาล',
  NA: 'พนักงานช่วยเหลือคนไข้',
};

export const CATEGORY_SHORT_LABELS: Record<StaffCategory, string> = {
  RN: 'พยาบาล (RN)',
  PN: 'ผู้ช่วยพยาบาล (PN)',
  NA: 'ช่วยเหลือคนไข้ (NA)',
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  fulltime: 'Full-time (พนักงานประจำ)',
  parttime: 'Part-time (OT Part-time)',
};

export const EMPLOYMENT_TYPE_SHORT_LABELS: Record<EmploymentType, string> = {
  fulltime: 'Full-time',
  parttime: 'Part-time',
};
