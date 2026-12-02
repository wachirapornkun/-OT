import * as XLSX from 'xlsx';
import {
  CATEGORY_LABELS,
  DEFAULT_DEPARTMENT_SETTINGS,
  DepartmentSettings,
  getStaffEmploymentType,
  PersonMonthlySummary,
  RosterMonth,
} from '../types/roster';
import { formatDayList } from './rosterCalculations';
import {
  getDaysInMonth,
  getThaiMonthYearLabel,
  numberToThaiBahtText,
} from './thaiUtils';

function buildOtReimbursementSheetRows(params: {
  title: string;
  month: RosterMonth;
  settings: DepartmentSettings;
  list: PersonMonthlySummary[];
  monthLabel: string;
  specialRateLabel: string;
}): (string | number)[][] {
  const { title, month, settings, list, monthLabel, specialRateLabel } = params;
  const rows: (string | number)[][] = [
    [title],
    [`ชื่อส่วนราชการ ${settings.hospitalName} ประจำเดือน ${monthLabel}`],
    [],
    [
      'ลำดับ',
      'ชื่อ - สกุล',
      'ตำแหน่ง',
      'อัตราเงินตอบแทน',
      'เวร',
      'วันที่ที่ปฏิบัติงานนอกเวลาราชการ',
      'รวมเวลาปฏิบัติงาน',
      'จำนวนเงิน',
      'หักภาษีที่รับเงิน',
      'คงรับจริง',
      'วัน เดือน ปี ผู้รับเงิน',
      'ลายมือชื่อ',
      'หมายเหตุ (รวมรายบุคคล)',
    ],
  ];

  const eligibleOt = list.filter((s) => s.regularOtTotal > 0);
  let grandTotal = 0;

  eligibleOt.forEach((s, idx) => {
    grandTotal += s.regularOtTotal;
    const roleLabel = CATEGORY_LABELS[s.staff.category];

    const morningDays = s.hasDistinctPublicHolidayRate ? s.regularOtMorningDays : s.otMorningDays;
    const afternoonDays = s.hasDistinctPublicHolidayRate
      ? s.regularOtAfternoonDays
      : s.otAfternoonDays;
    const nightDays = s.hasDistinctPublicHolidayRate ? s.regularOtNightDays : s.otNightDays;

    rows.push([
      idx + 1,
      s.staff.fullName,
      roleLabel,
      s.otRate,
      'ช',
      formatDayList(morningDays),
      morningDays.length,
      s.otMorningAmount,
      '-',
      s.otMorningAmount,
      month.payDateLabel,
      '',
      '',
    ]);
    rows.push([
      '',
      '',
      '',
      s.otRate,
      'บ',
      formatDayList(afternoonDays),
      afternoonDays.length,
      s.otAfternoonAmount,
      '-',
      s.otAfternoonAmount,
      '"',
      '',
      '',
    ]);
    rows.push([
      '',
      '',
      '',
      s.otRate,
      'ด',
      formatDayList(nightDays),
      nightDays.length,
      s.otNightAmount,
      '-',
      s.otNightAmount,
      '"',
      '',
      '',
    ]);
    const pubShiftRows = [
      { code: 'ช', days: s.publicHolidayOtMorningDays },
      { code: 'บ', days: s.publicHolidayOtAfternoonDays },
      { code: 'ด', days: s.publicHolidayOtNightDays },
    ].filter((item) => item.days.length > 0);
    const hasPubRows = pubShiftRows.length > 0;

    rows.push([
      '',
      '',
      'เวรดึก Standby',
      s.standbyRate,
      'ด',
      formatDayList(s.standbyDays),
      s.standbyDays.length,
      s.standbyAmount,
      '-',
      s.standbyAmount,
      '"',
      '',
      hasPubRows ? '' : s.regularOtTotal,
    ]);

    pubShiftRows.forEach((item, pIdx) => {
      const isLastPubRow = pIdx === pubShiftRows.length - 1;
      const rowAmount = item.days.length * s.publicHolidayOtRate;
      rows.push([
        '',
        '',
        pIdx === 0 ? specialRateLabel : '',
        s.publicHolidayOtRate,
        item.code,
        formatDayList(item.days),
        item.days.length,
        rowAmount,
        '-',
        rowAmount,
        '"',
        '',
        isLastPubRow ? s.regularOtTotal : '',
      ]);
    });
  });

  rows.push([
    '',
    'รวมทั้งสิ้น (ตัวอักษร)',
    numberToThaiBahtText(grandTotal),
    '',
    '',
    '',
    '',
    grandTotal,
    '-',
    grandTotal,
    '',
    '',
    grandTotal,
  ]);

  return rows;
}

export function exportRosterAndReimbursementExcel(params: {
  month: RosterMonth;
  settings: DepartmentSettings;
  summaries: PersonMonthlySummary[];
}): void {
  const { month, settings, summaries } = params;
  const daysCount = getDaysInMonth(month.yearAD, month.monthNumber);
  const monthLabel = getThaiMonthYearLabel(month.yearAD, month.monthNumber);
  const workingDaysTotal = daysCount - month.holidays.length;

  const wb = XLSX.utils.book_new();
  const dayHeaders = Array.from({ length: daysCount }, (_, i) => String(i + 1));
  const specialRateLabel =
    settings.publicHolidayRateLabel?.trim() || DEFAULT_DEPARTMENT_SETTINGS.publicHolidayRateLabel;

  const fulltimeSummaries = summaries.filter(
    (s) => getStaffEmploymentType(s.staff) === 'fulltime',
  );
  const parttimeSummaries = summaries.filter(
    (s) => getStaffEmploymentType(s.staff) === 'parttime',
  );

  // =========================================================================
  // Sheet 1: ตารางปฏิบัติงาน Full-time
  // =========================================================================
  if (fulltimeSummaries.length > 0 || parttimeSummaries.length === 0) {
    const rosterRows: (string | number)[][] = [
      [`ตารางปฏิบัติงานประจำเดือน ${monthLabel} (Full-time)`],
      [`ชื่อหน่วยงาน ${settings.departmentName} — ${settings.hospitalName}`],
      [
        `วันทำการ ${workingDaysTotal} วัน | วันหยุด ${month.holidays.length} วัน | ${
          month.headerNote?.trim() || 'OT'
        }`,
      ],
      [],
      ['ลำดับ', 'ชื่อ - สกุล', 'ตำแหน่ง / ประเภทเวร', ...dayHeaders, 'เช้า', 'บ/ด', 'OT/จำนวนเวร', 'off'],
    ];

    fulltimeSummaries.forEach((s, idx) => {
      const mainCells = dayHeaders.map((d) => s.entry?.mainShifts?.[d] || '');
      const nightCells = dayHeaders.map((d) => s.entry?.nightShifts?.[d] || '');
      const sbCells = dayHeaders.map((d) => s.entry?.standbyShifts?.[d] || '');
      const pubCells = dayHeaders.map((d) => s.entry?.publicHolidayShifts?.[d] || '');

      rosterRows.push([
        idx + 1,
        s.staff.fullName,
        s.staff.positionLabel,
        ...mainCells,
        s.workingDaysCount,
        s.afternoonNightRegularCount,
        s.mainRowOtCount,
        s.offCount,
      ]);
      rosterRows.push([
        '',
        s.staff.positionSubLabel,
        'เวรดึก (OT)',
        ...nightCells,
        '',
        '',
        s.nightOtCount,
        '',
      ]);
      rosterRows.push([
        '',
        '',
        'เวรดึก Standby',
        ...sbCells,
        '',
        '',
        s.standbyCount,
        '',
      ]);
      if (s.explicitPublicHolidayCount > 0) {
        rosterRows.push([
          '',
          '',
          specialRateLabel,
          ...pubCells,
          '',
          '',
          s.explicitPublicHolidayCount,
          '',
        ]);
      }
    });

    const wsRoster = XLSX.utils.aoa_to_sheet(rosterRows);
    XLSX.utils.book_append_sheet(wb, wsRoster, 'ตาราง_OT_Fulltime');
  }

  // =========================================================================
  // Sheet 2: ตารางปฏิบัติงาน OT Part-time (แยกตาราง)
  // =========================================================================
  if (parttimeSummaries.length > 0) {
    const ptRosterRows: (string | number)[][] = [
      [`ตารางปฏิบัติงาน OT (Part-time) ประจำเดือน ${monthLabel}`],
      [`ชื่อหน่วยงาน ${settings.departmentName} — ${settings.hospitalName}`],
      [
        `วันทำการ ${workingDaysTotal} วัน | วันหยุด ${month.holidays.length} วัน | ${
          month.parttimeHeaderNote?.trim() || 'OT Part-time'
        }`,
      ],
      [],
      ['ลำดับ', 'ชื่อ - สกุล', 'ตำแหน่ง / ประเภทเวร', ...dayHeaders, 'ช (OT)', 'บ (OT)', 'รวม OT', 'off'],
    ];

    parttimeSummaries.forEach((s, idx) => {
      const mainCells = dayHeaders.map((d) => s.entry?.mainShifts?.[d] || '');
      const nightCells = dayHeaders.map((d) => s.entry?.nightShifts?.[d] || '');
      const sbCells = dayHeaders.map((d) => s.entry?.standbyShifts?.[d] || '');
      const pubCells = dayHeaders.map((d) => s.entry?.publicHolidayShifts?.[d] || '');

      ptRosterRows.push([
        idx + 1,
        s.staff.fullName,
        s.staff.positionLabel,
        ...mainCells,
        s.otMorningDays.length,
        s.otAfternoonDays.length,
        s.mainRowOtCount,
        s.offCount,
      ]);
      ptRosterRows.push([
        '',
        s.staff.positionSubLabel,
        'เวรดึก (OT)',
        ...nightCells,
        '',
        '',
        s.nightOtCount,
        '',
      ]);
      ptRosterRows.push([
        '',
        '',
        'เวรดึก Standby',
        ...sbCells,
        '',
        '',
        s.standbyCount,
        '',
      ]);
      if (s.explicitPublicHolidayCount > 0) {
        ptRosterRows.push([
          '',
          '',
          specialRateLabel,
          ...pubCells,
          '',
          '',
          s.explicitPublicHolidayCount,
          '',
        ]);
      }
    });

    const wsPtRoster = XLSX.utils.aoa_to_sheet(ptRosterRows);
    XLSX.utils.book_append_sheet(wb, wsPtRoster, 'ตาราง_OT_Parttime');
  }

  // =========================================================================
  // Sheet 3: ตารางปฏิบัติงานเวร Workload (แยกตารางเฉพาะ ช*, บ*, ด*)
  // =========================================================================
  const wlRosterRows: (string | number)[][] = [
    [`ตารางปฏิบัติงานเวร Workload ประจำเดือน ${monthLabel}`],
    [`ชื่อหน่วยงาน ${settings.departmentName} — ${settings.hospitalName}`],
    [
      `วันทำการ ${workingDaysTotal} วัน | วันหยุด ${month.holidays.length} วัน | ${
        month.workloadHeaderNote?.trim() || 'Workload'
      }`,
    ],
    [],
    ['ลำดับ', 'ชื่อ - สกุล', 'ตำแหน่ง', ...dayHeaders, 'ช*', 'บ*', 'ด*', 'รวม'],
  ];

  let wlTotalM = 0;
  let wlTotalA = 0;
  let wlTotalN = 0;
  let wlGrandTotal = 0;

  fulltimeSummaries.forEach((s, idx) => {
    const wlCells = dayHeaders.map((d) => s.entry?.workloadShifts?.[d] || '');
    wlTotalM += s.workloadMorningDays.length;
    wlTotalA += s.workloadAfternoonDays.length;
    wlTotalN += s.workloadNightDays.length;
    wlGrandTotal += s.workloadCount;

    wlRosterRows.push([
      idx + 1,
      s.staff.fullName,
      s.staff.positionLabel,
      ...wlCells,
      s.workloadMorningDays.length || '',
      s.workloadAfternoonDays.length || '',
      s.workloadNightDays.length || '',
      s.workloadCount || '',
    ]);
  });

  wlRosterRows.push([
    '',
    `รวมจำนวนเวร Workload ทั้งสิ้น (${fulltimeSummaries.length} คน)`,
    '',
    ...dayHeaders.map(() => ''),
    wlTotalM,
    wlTotalA,
    wlTotalN,
    wlGrandTotal,
  ]);

  const wsWlRoster = XLSX.utils.aoa_to_sheet(wlRosterRows);
  XLSX.utils.book_append_sheet(wb, wsWlRoster, 'ตารางเวร_Workload');

  // =========================================================================
  // Sheet 4: ตารางปฏิบัติงานเวร SMC (แยกตารางเฉพาะ SMC)
  // =========================================================================
  const smcRosterRows: (string | number)[][] = [
    [`ตารางปฏิบัติงานเวร SMC ประจำเดือน ${monthLabel}`],
    [`ชื่อหน่วยงาน ${settings.departmentName} — ${settings.hospitalName}`],
    [
      `วันทำการ ${workingDaysTotal} วัน | วันหยุด ${month.holidays.length} วัน | ${
        month.smcHeaderNote?.trim() || 'SMC'
      }`,
    ],
    [],
    ['ลำดับ', 'ชื่อ - สกุล', 'ตำแหน่ง', ...dayHeaders, 'รวม'],
  ];

  let smcGrandTotal = 0;

  fulltimeSummaries.forEach((s, idx) => {
    const smcCells = dayHeaders.map((d) => (s.entry?.smcShifts?.[d] ? 'SMC' : ''));
    smcGrandTotal += s.smcCount;

    smcRosterRows.push([
      idx + 1,
      s.staff.fullName,
      s.staff.positionLabel,
      ...smcCells,
      s.smcCount || '',
    ]);
  });

  smcRosterRows.push([
    '',
    `รวมจำนวนเวร SMC ทั้งสิ้น (${fulltimeSummaries.length} คน)`,
    '',
    ...dayHeaders.map(() => ''),
    smcGrandTotal,
  ]);

  const wsSmcRoster = XLSX.utils.aoa_to_sheet(smcRosterRows);
  XLSX.utils.book_append_sheet(wb, wsSmcRoster, 'ตารางเวร_SMC');

  // =========================================================================
  // Sheet 5: หลักฐานการจ่ายเงินตอบแทน OT (Full-time)
  // =========================================================================
  if (fulltimeSummaries.length > 0 || parttimeSummaries.length === 0) {
    const ftOtRows = buildOtReimbursementSheetRows({
      title: 'หลักฐานการจ่ายเงินตอบแทนการปฏิบัติงานนอกเวลาราชการ (Full-time)',
      month,
      settings,
      list: fulltimeSummaries,
      monthLabel,
      specialRateLabel,
    });
    const wsOt = XLSX.utils.aoa_to_sheet(ftOtRows);
    XLSX.utils.book_append_sheet(wb, wsOt, 'เบิกจ่าย_OT_Fulltime');
  }

  // =========================================================================
  // Sheet 6: หลักฐานการจ่ายเงินตอบแทน OT (Part-time)
  // =========================================================================
  if (parttimeSummaries.length > 0) {
    const ptOtRows = buildOtReimbursementSheetRows({
      title: 'หลักฐานการจ่ายเงินตอบแทนการปฏิบัติงานนอกเวลาราชการ (Part-time)',
      month,
      settings,
      list: parttimeSummaries,
      monthLabel,
      specialRateLabel,
    });
    const wsPtOt = XLSX.utils.aoa_to_sheet(ptOtRows);
    XLSX.utils.book_append_sheet(wb, wsPtOt, 'เบิกจ่าย_OT_Parttime');
  }

  // =========================================================================
  // Sheet 7: สรุปวันปฏิบัติงาน Workload (ช*, บ*, ด* — ไม่คิดเงิน เบิกแยกตาราง)
  // =========================================================================
  const wlRows: (string | number)[][] = [
    ['สรุปวันที่ปฏิบัติงานเวร Workload (ช*, บ*, ด*) — ไม่คิดเงินในตาราง OT'],
    [`ชื่อส่วนราชการ ${settings.hospitalName} ประจำเดือน ${monthLabel}`],
    [],
    [
      'ลำดับ',
      'ชื่อ - สกุล',
      'ตำแหน่ง',
      'เวร Workload',
      'วันที่ที่ปฏิบัติงาน',
      'จำนวนเวร',
      'รวมเวรรายบุคคล',
      'หมายเหตุ',
    ],
  ];

  const eligibleWl = fulltimeSummaries.filter((s) => s.workloadCount > 0);
  let totalWlShifts = 0;

  eligibleWl.forEach((s, idx) => {
    totalWlShifts += s.workloadCount;
    const roleLabel = CATEGORY_LABELS[s.staff.category];

    wlRows.push([
      idx + 1,
      s.staff.fullName,
      roleLabel,
      'ช*',
      formatDayList(s.workloadMorningDays),
      s.workloadMorningDays.length,
      '',
      'เบิกแยกตาราง',
    ]);
    wlRows.push([
      '',
      '',
      '',
      'บ*',
      formatDayList(s.workloadAfternoonDays),
      s.workloadAfternoonDays.length,
      '',
      '',
    ]);
    wlRows.push([
      '',
      '',
      '',
      'ด*',
      formatDayList(s.workloadNightDays),
      s.workloadNightDays.length,
      s.workloadCount,
      'ไม่รวมคิดเงิน OT',
    ]);
  });

  wlRows.push([
    '',
    'รวมจำนวนเวร Workload ทั้งสิ้น',
    '',
    '',
    '',
    totalWlShifts,
    totalWlShifts,
    'ไม่คิดเงิน (เบิกแยกตาราง)',
  ]);

  const wsWl = XLSX.utils.aoa_to_sheet(wlRows);
  XLSX.utils.book_append_sheet(wb, wsWl, 'สรุปวัน_Workload');

  XLSX.writeFile(wb, `ตารางเวรและเบิกจ่าย_OT_${month.monthId}.xlsx`);
}
