import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Pencil, Printer, Search, UserPlus, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  CATEGORY_SHORT_LABELS,
  DEFAULT_DEPARTMENT_SETTINGS,
  DepartmentSettings,
  MainShiftCode,
  PersonMonthlySummary,
  PublicHolidayShiftCode,
  RosterMonth,
  ShiftRowKey,
  StaffCategory,
} from '../types/roster';
import {
  createStaffMember,
  saveShiftEntry,
  updateRosterMonthAdmin,
} from '../services/rosterService';
import { exportRosterAndReimbursementExcel } from '../utils/excelExport';
import { getDayOfWeek, getDaysInMonth, getThaiMonthYearLabel } from '../utils/thaiUtils';
import { ShiftCellDisplay } from './ShiftCellDisplay';

interface ParttimeRosterViewProps {
  month: RosterMonth;
  settings: DepartmentSettings;
  summaries: PersonMonthlySummary[];
  allSummaries?: PersonMonthlySummary[];
  totalStaffCount?: number;
  highlightStaffId?: string;
  onEditStaffShifts?: (staffId: string) => void;
  onOpenFulltimeRoster?: () => void;
  onOpenStaffDirectory?: () => void;
  onPrintA4?: (title?: string) => void;
}

interface EditingCellState {
  staffId: string;
  staffName: string;
  ownerUid: string;
  rowKey: ShiftRowKey;
  day: number;
  currentValue: string;
}

export const ParttimeRosterView: React.FC<ParttimeRosterViewProps> = ({
  month,
  settings,
  summaries,
  allSummaries,
  totalStaffCount = 0,
  highlightStaffId,
  onEditStaffShifts,
  onOpenFulltimeRoster,
  onOpenStaffDirectory,
  onPrintA4,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | StaffCategory>('ALL');
  const [searchText, setSearchText] = useState('');
  const [editingCell, setEditingCell] = useState<EditingCellState | null>(null);
  const [savingCell, setSavingCell] = useState(false);
  const highlightedRowRef = useRef<HTMLTableRowElement | null>(null);

  // Quick add Part-time staff modal
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<StaffCategory>('RN');
  const [newPosLabel, setNewPosLabel] = useState('วิสัญญีพยาบาล (Part-time)');
  const [newPosSub, setNewPosSub] = useState('ปฏิบัติงานนอกเวลา (Part-time)');
  const [addingStaff, setAddingStaff] = useState(false);

  // Editable 16pt note under "วันหยุด" at top-right of the Part-time OT roster header
  const resolvedHeaderNote = month.parttimeHeaderNote?.trim()
    ? month.parttimeHeaderNote
    : 'OT Part-time';
  const [headerNoteDraft, setHeaderNoteDraft] = useState<string>(resolvedHeaderNote);
  const headerNoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestNoteRef = useRef<string>(resolvedHeaderNote);
  const lastSavedNoteRef = useRef<string>(resolvedHeaderNote);
  const activeMonthIdRef = useRef<string>(month.monthId);

  useEffect(() => {
    const isMonthChanged = activeMonthIdRef.current !== month.monthId;
    const incomingNote = month.parttimeHeaderNote?.trim()
      ? month.parttimeHeaderNote
      : 'OT Part-time';
    if (isMonthChanged) {
      if (headerNoteTimerRef.current) {
        clearTimeout(headerNoteTimerRef.current);
        headerNoteTimerRef.current = null;
        if (latestNoteRef.current !== lastSavedNoteRef.current) {
          void updateRosterMonthAdmin(activeMonthIdRef.current, {
            parttimeHeaderNote: latestNoteRef.current,
          });
        }
      }
      activeMonthIdRef.current = month.monthId;
      setHeaderNoteDraft(incomingNote);
      latestNoteRef.current = incomingNote;
      lastSavedNoteRef.current = incomingNote;
    } else if (!headerNoteTimerRef.current && latestNoteRef.current === lastSavedNoteRef.current) {
      setHeaderNoteDraft(incomingNote);
      latestNoteRef.current = incomingNote;
      lastSavedNoteRef.current = incomingNote;
    }
  }, [month.monthId, month.parttimeHeaderNote]);

  useEffect(() => {
    return () => {
      if (headerNoteTimerRef.current) {
        clearTimeout(headerNoteTimerRef.current);
        headerNoteTimerRef.current = null;
        if (latestNoteRef.current !== lastSavedNoteRef.current) {
          void updateRosterMonthAdmin(activeMonthIdRef.current, {
            parttimeHeaderNote: latestNoteRef.current,
          });
        }
      }
    };
  }, []);

  const persistHeaderNote = async (value: string) => {
    const trimmedVal = value.slice(0, 120);
    if (trimmedVal === lastSavedNoteRef.current) return;
    lastSavedNoteRef.current = trimmedVal;
    await updateRosterMonthAdmin(month.monthId, { parttimeHeaderNote: trimmedVal });
  };

  const handleHeaderNoteChange = (val: string) => {
    const bounded = val.slice(0, 120);
    setHeaderNoteDraft(bounded);
    latestNoteRef.current = bounded;
    if (headerNoteTimerRef.current) {
      clearTimeout(headerNoteTimerRef.current);
    }
    headerNoteTimerRef.current = setTimeout(() => {
      headerNoteTimerRef.current = null;
      void persistHeaderNote(latestNoteRef.current);
    }, 500);
  };

  const handleHeaderNoteBlur = () => {
    if (headerNoteTimerRef.current) {
      clearTimeout(headerNoteTimerRef.current);
      headerNoteTimerRef.current = null;
    }
    void persistHeaderNote(latestNoteRef.current);
  };

  useEffect(() => {
    if (highlightStaffId && highlightedRowRef.current) {
      highlightedRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightStaffId]);

  const daysInMonth = getDaysInMonth(month.yearAD, month.monthNumber);
  const holidaySet = useMemo(() => new Set(month.holidays), [month.holidays]);
  const daysArray = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth],
  );
  const workingDaysTotal = daysInMonth - month.holidays.length;
  const monthLabel = getThaiMonthYearLabel(month.yearAD, month.monthNumber);
  const specialRateLabel =
    settings.publicHolidayRateLabel?.trim() || DEFAULT_DEPARTMENT_SETTINGS.publicHolidayRateLabel;

  const filteredSummaries = useMemo(() => {
    return summaries.filter((s) => {
      if (categoryFilter !== 'ALL' && s.staff.category !== categoryFilter) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        return (
          s.staff.fullName.toLowerCase().includes(q) ||
          s.staff.positionLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [summaries, categoryFilter, searchText]);

  const totals = useMemo(() => {
    return filteredSummaries.reduce(
      (acc, s) => {
        acc.otMorning += s.otMorningDays.length;
        acc.otAfternoon += s.otAfternoonDays.length;
        acc.otNight += s.nightOtCount;
        acc.standby += s.standbyCount;
        acc.publicHoliday += s.explicitPublicHolidayCount;
        acc.totalShifts +=
          s.mainRowOtCount +
          s.nightOtCount +
          s.standbyCount +
          s.explicitPublicHolidayCount;
        return acc;
      },
      {
        otMorning: 0,
        otAfternoon: 0,
        otNight: 0,
        standby: 0,
        publicHoliday: 0,
        totalShifts: 0,
      },
    );
  }, [filteredSummaries]);

  const editable = month.status === 'open';

  const handleToggleHoliday = async (day: number) => {
    const nextHolidays = holidaySet.has(day)
      ? month.holidays.filter((d) => d !== day)
      : [...month.holidays, day].sort((a, b) => a - b);
    await updateRosterMonthAdmin(month.monthId, { holidays: nextHolidays });
  };

  const handleApplyCellEdit = async (newValue: string) => {
    if (!editingCell || !editable) return;
    const targetSummary = summaries.find((s) => s.staff.staffId === editingCell.staffId);
    if (!targetSummary) return;

    setSavingCell(true);
    try {
      const base = targetSummary.entry || {
        monthId: month.monthId,
        staffId: editingCell.staffId,
        ownerUid: editingCell.ownerUid || '',
        mainShifts: {},
        nightShifts: {},
        workloadShifts: {},
        standbyShifts: {},
        publicHolidayShifts: {},
        visibility: 'department' as const,
      };

      const nextMain = { ...base.mainShifts };
      const nextNight = { ...base.nightShifts };
      const nextWorkload = { ...base.workloadShifts };
      const nextStandby = { ...base.standbyShifts };
      const nextPublicHoliday = { ...(base.publicHolidayShifts || {}) };
      const dKey = String(editingCell.day);

      if (editingCell.rowKey === 'mainShifts') {
        if (newValue) nextMain[dKey] = newValue as MainShiftCode;
        else delete nextMain[dKey];
      } else if (editingCell.rowKey === 'nightShifts') {
        if (newValue) nextNight[dKey] = 'ด';
        else delete nextNight[dKey];
      } else if (editingCell.rowKey === 'standbyShifts') {
        if (newValue) nextStandby[dKey] = 'ด';
        else delete nextStandby[dKey];
      } else if (editingCell.rowKey === 'publicHolidayShifts') {
        if (newValue) nextPublicHoliday[dKey] = newValue as PublicHolidayShiftCode;
        else delete nextPublicHoliday[dKey];
      }

      await saveShiftEntry({
        monthId: month.monthId,
        staffId: editingCell.staffId,
        ownerUid: editingCell.ownerUid || '',
        mainShifts: nextMain,
        nightShifts: nextNight,
        workloadShifts: nextWorkload,
        standbyShifts: nextStandby,
        publicHolidayShifts: nextPublicHoliday,
        smcShifts: { ...(base.smcShifts || {}) },
      });
      setEditingCell(null);
    } finally {
      setSavingCell(false);
    }
  };

  const handleCategoryPreset = (cat: StaffCategory) => {
    setNewCategory(cat);
    if (cat === 'RN') {
      setNewPosLabel('วิสัญญีพยาบาล (Part-time)');
      setNewPosSub('ปฏิบัติงานนอกเวลา (Part-time)');
    } else if (cat === 'PN') {
      setNewPosLabel('ผู้ช่วยพยาบาล (Part-time)');
      setNewPosSub('ปฏิบัติงานนอกเวลา (Part-time)');
    } else {
      setNewPosLabel('พนักงานช่วยเหลือคนไข้ (Part-time)');
      setNewPosSub('ปฏิบัติงานนอกเวลา (Part-time)');
    }
  };

  const handleAddParttimeStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAddingStaff(true);
    try {
      const nextOrder = Math.max(totalStaffCount, summaries.length) + 1;
      await createStaffMember({
        fullName: newName.trim(),
        category: newCategory,
        employmentType: 'parttime',
        positionLabel: newPosLabel.trim() || `${CATEGORY_LABELS[newCategory]} (Part-time)`,
        positionSubLabel: newPosSub.trim(),
        orderIndex: nextOrder,
        ownerUid: '',
      });
      setNewName('');
      setShowQuickAdd(false);
    } finally {
      setAddingStaff(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Screen-only Filter & Action Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'RN', 'PN', 'NA'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'ALL' ? 'ทั้งหมด' : CATEGORY_SHORT_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ค้นหาชื่อบุคลากร Part-time..."
              className="pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 w-56"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowQuickAdd((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            เพิ่มชื่อ Part-time
          </button>
          <button
            type="button"
            onClick={() =>
              exportRosterAndReimbursementExcel({
                month,
                settings,
                summaries: allSummaries || filteredSummaries,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก Excel
          </button>
          <button
            type="button"
            onClick={() =>
              onPrintA4
                ? onPrintA4(`ตารางปฏิบัติงาน OT (Part-time) ประจำเดือน ${monthLabel}`)
                : window.print()
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์ตารางเวร (A4)
          </button>
        </div>
      </div>

      {/* Quick Inline Add Part-time Staff Form */}
      {showQuickAdd && (
        <form
          onSubmit={handleAddParttimeStaff}
          className="no-print bg-white border border-teal-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              เพิ่มรายชื่อบุคลากรกลุ่ม OT Part-time
            </h3>
            <button
              type="button"
              onClick={() => setShowQuickAdd(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ชื่อ - สกุล</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="เช่น น.ส.สมหญิง ใจดี"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">กลุ่มตำแหน่ง</label>
              <select
                value={newCategory}
                onChange={(e) => handleCategoryPreset(e.target.value as StaffCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="RN">พยาบาลวิชาชีพ (RN)</option>
                <option value="PN">ผู้ช่วยพยาบาล (PN)</option>
                <option value="NA">พนักงานช่วยเหลือคนไข้ (NA)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ตำแหน่งที่แสดงในตาราง
              </label>
              <input
                type="text"
                required
                value={newPosLabel}
                onChange={(e) => setNewPosLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={addingStaff || !newName.trim()}
                className="w-full px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {addingStaff ? 'กำลังบันทึก...' : 'บันทึกรายชื่อ Part-time'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Color Legend Strip (Screen Only) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            <strong className="text-red-600">สีแดง</strong> = เวร OT Part-time ทุกวัน (ช, บ, ด)
          </span>
          <span>
            <strong className="text-sky-600">สีฟ้า</strong> = เวรดึก Standby (ด)
          </span>
          <span>
            <strong className="text-fuchsia-600">สีชมพูบานเย็น</strong> = {specialRateLabel} (ช, บ, ด)
          </span>
          {onOpenFulltimeRoster && (
            <button
              type="button"
              onClick={onOpenFulltimeRoster}
              className="text-teal-700 hover:text-teal-800 font-semibold underline underline-offset-2 cursor-pointer"
            >
              ตาราง OT (Full-time) →
            </button>
          )}
        </div>
        <span className="text-slate-500">
          {editable
            ? 'คลิกเลขวันที่หัวตารางเพื่อสลับวันหยุด · คลิกที่ช่องใดก็ได้เพื่อแก้ไขเวรโดยตรง'
            : 'เดือนนี้ถูกล็อกแล้ว (ปลดล็อกได้ในเมนูตั้งค่าหากต้องการแก้ไข)'}
        </span>
      </div>

      {/* Official Part-time OT Roster Sheet */}
      <div className="print-full-width thai-sarabun-doc bg-white border border-slate-300 rounded-xl p-5 lg:p-6 overflow-hidden">
        {/* Official Header */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-start gap-3 mb-4">
          <div className="hidden sm:block" />
          <div className="text-center space-y-0.5">
            <h2 className="doc-title text-base lg:text-lg leading-snug font-bold text-slate-950">
              ตารางปฏิบัติงาน OT (Part-time) ประจำเดือน {monthLabel}
            </h2>
            <p className="doc-subtitle text-sm font-semibold text-slate-900">
              ชื่อหน่วยงาน {settings.departmentName}
            </p>
            <p className="doc-subtitle text-xs text-slate-600">{settings.hospitalName}</p>
          </div>
          <div className="doc-meta flex flex-col items-end text-right text-xs font-semibold text-slate-900 tabular-nums space-y-0.5">
            <div>วันทำการ {workingDaysTotal} วัน</div>
            <div>วันหยุด {month.holidays.length} วัน</div>
            <div className="pt-1 w-full max-w-[260px]">
              <input
                type="text"
                maxLength={120}
                value={headerNoteDraft}
                onChange={(e) => handleHeaderNoteChange(e.target.value)}
                onBlur={handleHeaderNoteBlur}
                placeholder="ใส่ข้อความ (ขนาด 16 pt)..."
                aria-label="ข้อความมุมขวาบนใต้จำนวนวันหยุด"
                className="doc-corner-note w-full text-right text-base leading-tight font-bold text-slate-950 bg-slate-50/80 hover:bg-slate-100/80 focus:bg-white border border-dashed border-slate-300 focus:border-teal-600 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-teal-600/30 placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 print:border-transparent print:bg-transparent print:px-0 print:placeholder:text-transparent"
              />
            </div>
          </div>
        </div>

        {/* Empty State or Roster Grid */}
        {summaries.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3 border border-dashed border-slate-300 rounded-xl bg-slate-50/50">
            <div className="text-sm font-semibold text-slate-800">
              ยังไม่มีรายชื่อบุคลากรกลุ่ม Part-time ในระบบ
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              เพิ่มรายชื่อบุคลากร Part-time ใหม่ หรือเปลี่ยนประเภทบุคลากรเดิมจากหน้าจัดการบุคลากรให้เป็น Part-time เพื่อแยกตารางเวรและหลักฐานเบิก OT ออกจากกลุ่ม Full-time
            </p>
            <div className="no-print flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowQuickAdd(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                เพิ่มรายชื่อ Part-time คนแรก
              </button>
              {onOpenStaffDirectory && (
                <button
                  type="button"
                  onClick={onOpenStaffDirectory}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                >
                  ไปหน้าจัดการบุคลากร
                </button>
              )}
            </div>
          </div>
        ) : filteredSummaries.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-300 rounded-lg">
            ไม่พบรายชื่อบุคลากร Part-time ตามเงื่อนไขที่เลือก
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="doc-table w-full border-collapse border border-slate-800 text-center text-[12px] leading-tight">
              <thead>
                <tr className="bg-slate-50">
                  <th
                    rowSpan={2}
                    className="border border-slate-700 px-1.5 py-1 font-semibold text-slate-900 w-9"
                  >
                    ลำดับ
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-700 px-2 py-1 font-semibold text-slate-900 text-left min-w-[155px]"
                  >
                    ชื่อ - สกุล
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-700 px-2 py-1 font-semibold text-slate-900 min-w-[100px]"
                  >
                    ตำแหน่ง
                  </th>
                  <th
                    colSpan={daysInMonth}
                    className="border border-slate-700 py-0.5 font-semibold text-slate-900"
                  >
                    วันที่
                  </th>
                  <th
                    colSpan={4}
                    className="border border-slate-700 py-0.5 font-semibold text-slate-900"
                  >
                    หมายเหตุ
                  </th>
                </tr>
                <tr>
                  {daysArray.map((d) => {
                    const isHol = holidaySet.has(d);
                    return (
                      <th
                        key={d}
                        onClick={() => handleToggleHoliday(d)}
                        title={`คลิกเพื่อสลับวันที่ ${d} เป็นวันหยุด / วันทำการ`}
                        className={`border border-slate-700 px-0.5 py-1 font-bold tabular-nums min-w-[24px] cursor-pointer hover:opacity-85 ${
                          isHol ? 'bg-red-800 text-white' : 'bg-white text-slate-900'
                        }`}
                      >
                        {d}
                      </th>
                    );
                  })}
                  <th className="border border-slate-700 px-1 py-1 bg-slate-50 font-semibold whitespace-nowrap">
                    ช (OT)
                  </th>
                  <th className="border border-slate-700 px-1 py-1 bg-slate-50 font-semibold whitespace-nowrap">
                    บ (OT)
                  </th>
                  <th className="border border-slate-700 px-1 py-1 bg-slate-50 font-semibold whitespace-nowrap">
                    รวม OT
                  </th>
                  <th className="border border-slate-700 px-1 py-1 bg-slate-50 font-semibold whitespace-nowrap">
                    off
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredSummaries.map((s, idx) => {
                  const isHighlighted = Boolean(highlightStaffId && s.staff.staffId === highlightStaffId);
                  const hasPublicHolidayRow = s.explicitPublicHolidayCount > 0;
                  return (
                    <React.Fragment key={s.staff.staffId}>
                      {/* Row 1: Main Part-time OT Morning/Afternoon Shifts */}
                      <tr
                        ref={isHighlighted ? highlightedRowRef : undefined}
                        data-person-group={idx}
                        className={`${isHighlighted ? 'bg-teal-50/40 print:bg-white' : 'bg-white'}${
                          idx > 0 && idx % 8 === 0 ? ' print-page-break-before' : ''
                        }`}
                      >
                        <td className="border border-slate-600 px-1 py-1 tabular-nums font-semibold">
                          {idx + 1}
                        </td>
                        <td
                          className={`border border-slate-600 px-2 py-1 text-left font-semibold text-slate-950 whitespace-nowrap ${
                            isHighlighted ? 'bg-teal-50 print:bg-white' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span>{s.staff.fullName}</span>
                            {onEditStaffShifts && (
                              <button
                                type="button"
                                onClick={() => onEditStaffShifts(s.staff.staffId)}
                                title="กลับไปแก้ไขเวรของบุคคลนี้"
                                className="no-print inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-100 rounded transition-colors cursor-pointer"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                                ลงเวร
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="border border-slate-600 px-1.5 py-1 font-medium text-slate-900 whitespace-nowrap">
                          {s.staff.positionLabel}
                        </td>
                        {daysArray.map((d) => {
                          const isHol = holidaySet.has(d);
                          const dowIdx = getDayOfWeek(month.yearAD, month.monthNumber, d);
                          const isWeekend = dowIdx === 0 || dowIdx === 6;
                          const val = s.entry?.mainShifts?.[String(d)];
                          return (
                            <td
                              key={d}
                              onClick={() =>
                                editable &&
                                setEditingCell({
                                  staffId: s.staff.staffId,
                                  staffName: s.staff.fullName,
                                  ownerUid: s.staff.ownerUid,
                                  rowKey: 'mainShifts',
                                  day: d,
                                  currentValue: val || '',
                                })
                              }
                              className={`border border-slate-500 px-0.5 py-1 ${
                                isHol ? 'bg-slate-100/70' : ''
                              } ${editable ? 'cursor-pointer hover:bg-teal-50' : ''}`}
                            >
                              <ShiftCellDisplay
                                rowKey="mainShifts"
                                value={val}
                                isHoliday={isHol}
                                isWeekend={isWeekend}
                                isParttime
                                docMode
                              />
                            </td>
                          );
                        })}
                        <td className="border border-slate-600 px-1 py-1 tabular-nums text-red-700">
                          {s.otMorningDays.length}
                        </td>
                        <td className="border border-slate-600 px-1 py-1 tabular-nums text-red-700">
                          {s.otAfternoonDays.length}
                        </td>
                        <td className="border border-slate-600 px-1 py-1 tabular-nums font-semibold text-red-700">
                          {s.mainRowOtCount}
                        </td>
                        <td className="border border-slate-600 px-1 py-1 tabular-nums">
                          {s.offCount}
                        </td>
                      </tr>

                      {/* Row 2: Night OT */}
                      <tr data-person-group={idx} className="bg-white">
                        <td className="border border-slate-600 px-1 py-0.5" />
                        <td className="border border-slate-600 px-2 py-0.5 text-left text-[11px] text-slate-700 whitespace-nowrap">
                          {s.staff.positionSubLabel || 'Part-time'}
                        </td>
                        <td className="border border-slate-600 px-1.5 py-0.5 font-medium text-red-600 whitespace-nowrap">
                          เวรดึก
                        </td>
                        {daysArray.map((d) => {
                          const isHol = holidaySet.has(d);
                          const val = s.entry?.nightShifts?.[String(d)];
                          return (
                            <td
                              key={d}
                              onClick={() =>
                                editable &&
                                setEditingCell({
                                  staffId: s.staff.staffId,
                                  staffName: s.staff.fullName,
                                  ownerUid: s.staff.ownerUid,
                                  rowKey: 'nightShifts',
                                  day: d,
                                  currentValue: val || '',
                                })
                              }
                              className={`border border-slate-500 px-0.5 py-0.5 ${
                                isHol ? 'bg-slate-100/70' : ''
                              } ${editable ? 'cursor-pointer hover:bg-red-50' : ''}`}
                            >
                              <ShiftCellDisplay
                                rowKey="nightShifts"
                                value={val}
                                isHoliday={isHol}
                                isParttime
                                docMode
                              />
                            </td>
                          );
                        })}
                        <td className="border border-slate-600" />
                        <td className="border border-slate-600" />
                        <td className="border border-slate-600 px-1 py-0.5 tabular-nums text-red-700">
                          {s.nightOtCount > 0 ? s.nightOtCount : ''}
                        </td>
                        <td className="border border-slate-600" />
                      </tr>

                      {/* Row 3: Standby Night */}
                      <tr
                        data-person-group={idx}
                        className={`bg-white ${
                          hasPublicHolidayRow ? '' : 'border-b-2 border-slate-800'
                        }`}
                      >
                        <td className="border border-slate-600 px-1 py-0.5" />
                        <td className="border border-slate-600 px-2 py-0.5" />
                        <td className="border border-slate-600 px-1.5 py-0.5 font-medium text-sky-600 whitespace-nowrap">
                          เวรดึก Standby
                        </td>
                        {daysArray.map((d) => {
                          const isHol = holidaySet.has(d);
                          const val = s.entry?.standbyShifts?.[String(d)];
                          return (
                            <td
                              key={d}
                              onClick={() =>
                                editable &&
                                setEditingCell({
                                  staffId: s.staff.staffId,
                                  staffName: s.staff.fullName,
                                  ownerUid: s.staff.ownerUid,
                                  rowKey: 'standbyShifts',
                                  day: d,
                                  currentValue: val || '',
                                })
                              }
                              className={`border border-slate-500 px-0.5 py-0.5 ${
                                isHol ? 'bg-slate-100/70' : ''
                              } ${editable ? 'cursor-pointer hover:bg-sky-50' : ''}`}
                            >
                              <ShiftCellDisplay
                                rowKey="standbyShifts"
                                value={val}
                                isHoliday={isHol}
                                docMode
                              />
                            </td>
                          );
                        })}
                        <td className="border border-slate-600" />
                        <td className="border border-slate-600" />
                        <td className="border border-slate-600 px-1 py-0.5 tabular-nums text-sky-700">
                          {s.standbyCount > 0 ? s.standbyCount : ''}
                        </td>
                        <td className="border border-slate-600" />
                      </tr>

                      {/* Row 4 (Conditional): Public Holiday / Special Shifts */}
                      {hasPublicHolidayRow && (
                        <tr
                          data-person-group={idx}
                          className="bg-white border-b-2 border-slate-800"
                        >
                          <td className="border border-slate-600 px-1 py-0.5" />
                          <td className="border border-slate-600 px-2 py-0.5" />
                          <td className="border border-slate-600 px-1.5 py-0.5 font-medium text-fuchsia-600 whitespace-nowrap">
                            {specialRateLabel}
                          </td>
                          {daysArray.map((d) => {
                            const isHol = holidaySet.has(d);
                            const val = s.entry?.publicHolidayShifts?.[String(d)];
                            return (
                              <td
                                key={d}
                                onClick={() =>
                                  editable &&
                                  setEditingCell({
                                    staffId: s.staff.staffId,
                                    staffName: s.staff.fullName,
                                    ownerUid: s.staff.ownerUid,
                                    rowKey: 'publicHolidayShifts',
                                    day: d,
                                    currentValue: val || '',
                                  })
                                }
                                className={`border border-slate-500 px-0.5 py-0.5 ${
                                  isHol ? 'bg-slate-100/70' : ''
                                } ${editable ? 'cursor-pointer hover:bg-fuchsia-50' : ''}`}
                              >
                                <ShiftCellDisplay
                                  rowKey="publicHolidayShifts"
                                  value={val}
                                  isHoliday={isHol}
                                  docMode
                                />
                              </td>
                            );
                          })}
                          <td className="border border-slate-600" />
                          <td className="border border-slate-600" />
                          <td className="border border-slate-600 px-1 py-0.5 tabular-nums font-semibold text-fuchsia-700">
                            {s.explicitPublicHolidayCount}
                          </td>
                          <td className="border border-slate-600" />
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}

                {/* Summary Total Row */}
                <tr data-print-total-row="true" className="bg-slate-100 font-bold text-slate-950">
                  <td colSpan={3 + daysInMonth} className="border border-slate-700 px-3 py-1.5 text-right">
                    รวมเวร OT Part-time ({filteredSummaries.length} คน
                    {totals.otNight > 0 ? ` · เวรดึก ${totals.otNight}` : ''}
                    {totals.standby > 0 ? ` · Standby ${totals.standby}` : ''}
                    {totals.publicHoliday > 0 ? ` · ${specialRateLabel} ${totals.publicHoliday}` : ''})
                  </td>
                  <td className="border border-slate-700 px-1 py-1.5 tabular-nums text-red-700">
                    {totals.otMorning}
                  </td>
                  <td className="border border-slate-700 px-1 py-1.5 tabular-nums text-red-700">
                    {totals.otAfternoon}
                  </td>
                  <td className="border border-slate-700 px-1 py-1.5 tabular-nums text-teal-800">
                    {totals.totalShifts}
                  </td>
                  <td className="border border-slate-700 px-1 py-1.5" />
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Official Two-Column Signature Block */}
        <div
          data-print-footer="true"
          className="doc-signature print-avoid-break mt-8 grid grid-cols-2 gap-8 text-[13px] text-slate-900 px-4"
        >
          <div className="text-center space-y-1">
            <div>ลงชื่อ...................................................ผู้จัดตารางปฏิบัติงาน</div>
            <div className="font-semibold">( {settings.schedulerName} )</div>
            <div>{settings.schedulerTitle}</div>
            <div>{settings.schedulerPosition}</div>
          </div>
          <div className="text-center space-y-1">
            <div>ลงชื่อ...................................................</div>
            <div className="font-semibold">( {settings.approverName} )</div>
            <div>{settings.approverTitle}</div>
            <div>{settings.approverPosition}</div>
          </div>
        </div>
      </div>

      {/* Inline Cell Edit Modal */}
      {editingCell && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 space-y-4 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{editingCell.staffName}</h3>
                <p className="text-xs text-slate-500">
                  วันที่ {editingCell.day} {monthLabel} ·{' '}
                  {editingCell.rowKey === 'mainShifts'
                    ? 'เวร OT Part-time ช-บ (สีแดง)'
                    : editingCell.rowKey === 'nightShifts'
                    ? 'เวรดึก OT Part-time (สีแดง)'
                    : editingCell.rowKey === 'standbyShifts'
                    ? 'เวรดึก Standby (สีฟ้า)'
                    : `${specialRateLabel} (สีชมพูบานเย็น)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {editingCell.rowKey === 'mainShifts' &&
                (['ช', 'ช/บ', 'บ', '0'] as MainShiftCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    disabled={savingCell}
                    onClick={() => handleApplyCellEdit(code)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      editingCell.currentValue === code
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                    }`}
                  >
                    {code}
                  </button>
                ))}

              {editingCell.rowKey === 'nightShifts' && (
                <button
                  type="button"
                  disabled={savingCell}
                  onClick={() => handleApplyCellEdit('ด')}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    editingCell.currentValue === 'ด'
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white text-red-600 border-red-300 hover:bg-red-50'
                  }`}
                >
                  ด (เวรดึก OT สีแดง)
                </button>
              )}

              {editingCell.rowKey === 'standbyShifts' && (
                <button
                  type="button"
                  disabled={savingCell}
                  onClick={() => handleApplyCellEdit('ด')}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    editingCell.currentValue === 'ด'
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-sky-600 border-sky-300 hover:bg-sky-50'
                  }`}
                >
                  ด (เวรดึก Standby สีฟ้า)
                </button>
              )}

              {editingCell.rowKey === 'publicHolidayShifts' &&
                (['ช', 'บ', 'ด', 'ช/บ', 'ช/ด', 'บ/ด', 'ช/บ/ด'] as PublicHolidayShiftCode[]).map(
                  (code) => (
                    <button
                      key={code}
                      type="button"
                      disabled={savingCell}
                      onClick={() => handleApplyCellEdit(code)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                        editingCell.currentValue === code
                          ? 'bg-fuchsia-600 text-white border-fuchsia-600'
                          : 'bg-white text-fuchsia-600 border-fuchsia-300 hover:bg-fuchsia-50'
                      }`}
                    >
                      {code}
                    </button>
                  ),
                )}

              <button
                type="button"
                disabled={savingCell}
                onClick={() => handleApplyCellEdit('')}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                ล้างช่องว่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
