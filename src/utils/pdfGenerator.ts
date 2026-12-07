import { jsPDF } from 'jspdf';
import type { Appointment, MedicalRecord, Prescription } from '../types/mediconnect';

function drawHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 210, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('MediConnect', 16, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Auvexa Technologies · Connecting Care. Simplifying Healthcare.', 16, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 194, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(subtitle, 194, 22, { align: 'right' });

  doc.setTextColor(15, 23, 42);
}

function drawFooter(doc: jsPDF) {
  doc.setDrawColor(226, 232, 240);
  doc.line(16, 274, 194, 274);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Generated electronically by MediConnect (Auvexa Technologies). Confidential Clinical Document.',
    16,
    281
  );
  doc.text(`Issued: ${new Date().toLocaleDateString()}`, 194, 281, { align: 'right' });
}

export function downloadPrescriptionPdf(rx: Prescription) {
  const doc = new jsPDF();
  drawHeader(doc, 'DIGITAL PRESCRIPTION', `Rx ID: ${rx.id}`);

  let y = 46;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Patient & Prescriber Information', 16, y);
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Patient Name: ${rx.patientName}`, 16, y);
  doc.text(`Issued Date: ${rx.issuedDate}`, 120, y);
  y += 6;
  doc.text(`Prescribing Physician: ${rx.doctorName}`, 16, y);
  doc.text(`Specialty: ${rx.specialization || 'General Medicine'}`, 120, y);
  y += 10;

  doc.setDrawColor(226, 232, 240);
  doc.line(16, y, 194, y);
  y += 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Primary Diagnosis', 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(rx.diagnosis, 16, y);
  y += 12;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Prescribed Medications', 16, y);
  y += 8;

  doc.setFillColor(248, 250, 252);
  doc.rect(16, y - 4, 178, 18, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(rx.medicationName, 20, y + 2);
  doc.setFont('helvetica', 'normal');
  doc.text(`Dosage: ${rx.dosage} · Frequency: ${rx.frequency} · Duration: ${rx.duration}`, 20, y + 9);
  y += 22;

  if (rx.medications && rx.medications.length > 0) {
    rx.medications.forEach((item, index) => {
      doc.text(`${index + 1}. ${item}`, 20, y);
      y += 6;
    });
    y += 4;
  }

  if (rx.instructions) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Clinical Instructions', 16, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const wrapped = doc.splitTextToSize(rx.instructions, 178);
    doc.text(wrapped, 16, y);
  }

  drawFooter(doc);
  doc.save(`MediConnect_Prescription_${rx.id}.pdf`);
}

export function downloadAppointmentPdf(appt: Appointment) {
  const doc = new jsPDF();
  drawHeader(doc, 'APPOINTMENT CONFIRMATION', `Booking: ${appt.bookingCode}`);

  let y = 48;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Booking Reference: ${appt.bookingCode}`, 16, y);
  y += 10;

  const rows: Array<[string, string]> = [
    ['Patient Name', appt.patientName],
    ['Consulting Physician', appt.doctorName],
    ['Specialization', appt.specialization],
    ['Hospital Facility', appt.hospital],
    ['Appointment Date', appt.date],
    ['Time Slot', appt.timeSlot],
    ['Consultation Type', appt.type],
    ['Current Status', appt.status],
    ['Consultation Fee', `$${appt.fee.toFixed(2)}`],
    ['Reason for Visit', appt.reason],
  ];

  doc.setFontSize(10);
  rows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(label, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(value, 120);
    doc.text(wrapped, 72, y);
    y += Math.max(8, wrapped.length * 6);
  });

  if (appt.notes) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.text('Physician Notes:', 16, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(appt.notes, 176), 16, y);
  }

  drawFooter(doc);
  doc.save(`MediConnect_Appointment_${appt.bookingCode}.pdf`);
}

export function downloadMedicalRecordPdf(record: MedicalRecord) {
  const doc = new jsPDF();
  drawHeader(doc, 'CLINICAL VISIT SUMMARY', `Record: ${record.id}`);

  let y = 48;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Patient: ${record.patientName}`, 16, y);
  doc.text(`Date: ${record.recordDate}`, 130, y);
  y += 7;
  doc.text(`Attending Physician: ${record.doctorName}`, 16, y);
  y += 12;

  const sections: Array<[string, string]> = [
    ['Diagnosis', record.diagnosis],
    ['Vitals Summary', record.vitalsSummary || 'Recorded in clinic chart'],
    ['Known Allergies', record.allergies || 'None reported'],
    ['Existing Conditions', record.conditions || 'None reported'],
    ['Clinical Notes', record.clinicalNotes || 'No additional remarks.'],
  ];

  sections.forEach(([heading, body]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(heading, 16, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(body, 176);
    doc.text(lines, 16, y);
    y += lines.length * 5.5 + 6;
  });

  drawFooter(doc);
  doc.save(`MediConnect_MedicalRecord_${record.id}.pdf`);
}

export function downloadAnalyticsPdf(summary: {
  hospitalName: string;
  totalPatients: number;
  totalDoctors: number;
  totalAppointments: number;
  completedAppointments: number;
  pendingAppointments: number;
  estimatedRevenue: number;
  departmentStats: Array<{ name: string; count: number; revenue: number }>;
}) {
  const doc = new jsPDF();
  drawHeader(doc, 'OPERATIONS REPORT', summary.hospitalName);

  let y = 48;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Hospital Executive Metrics', 16, y);
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Total Registered Patients: ${summary.totalPatients}`, 16, y);
  doc.text(`Active Specialists: ${summary.totalDoctors}`, 110, y);
  y += 7;
  doc.text(`Total Appointments: ${summary.totalAppointments}`, 16, y);
  doc.text(`Completed Consultations: ${summary.completedAppointments}`, 110, y);
  y += 7;
  doc.text(`Pending Approvals: ${summary.pendingAppointments}`, 16, y);
  doc.text(`Consultation Revenue: $${summary.estimatedRevenue.toLocaleString()}`, 110, y);
  y += 14;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Department Utilization', 16, y);
  y += 8;

  doc.setFontSize(10);
  summary.departmentStats.forEach((dept) => {
    doc.setFont('helvetica', 'bold');
    doc.text(dept.name, 16, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`${dept.count} appointments · $${dept.revenue.toLocaleString()}`, 110, y);
    y += 7;
  });

  drawFooter(doc);
  doc.save(`MediConnect_Analytics_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportCsvReport(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
