import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Cow, CowMilkRecord, CowFeedRecord, InseminationRecord, VetRecord, VaccinationRecord } from '../types';
import { differenceInWeeks } from 'date-fns';

export const exportCompleteLivestockReportToPDF = (
  cows: Cow[],
  livestockRecords: any[],
  farmManagerName: string,
  dateString: string
) => {
  const doc = new jsPDF();
  const primaryColor = [10, 160, 50];
  const [r, g, b] = primaryColor;

  // Header
  doc.setFillColor(r, g, b);
  doc.rect(0, 0, 210, 35, 'F');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text("Shachaal Farm", 14, 18);
  
  doc.setFontSize(12);
  doc.text(`Complete Livestock Report`, 14, 28);

  doc.setTextColor(50, 50, 50);
  doc.setFontSize(11);
  doc.text(`Farm Manager / Recorded By: ${farmManagerName}`, 14, 45);
  doc.text(`Date: ${dateString}`, 14, 52);
  
  doc.setLineWidth(0.5);
  doc.setDrawColor(r, g, b);
  doc.line(14, 55, 196, 55);

  let startY = 65;

  let totalMilk = 0;
  let totalFeed = 0;

  const tableData = cows.map(cow => {
    // For this specific date/period, calculate milk and feed.
    // We assume livestockRecords are already filtered for the intended period.
    const cowRecords = livestockRecords.filter(l => l.cowId === cow.id);
    const cowMilk = cowRecords.reduce((acc, curr) => acc + (curr.milkVolume || 0), 0);
    const cowFeed = cowRecords.reduce((acc, curr) => acc + (curr.feedConsumed || 0), 0);
    
    totalMilk += cowMilk;
    totalFeed += cowFeed;

    return [
      cow.name || 'Unknown',
      cow.tagNumber || 'N/A',
      `${cowMilk.toFixed(1)} L`,
      `${cowFeed.toFixed(1)} Kg`
    ];
  });

  autoTable(doc, {
    head: [['Cow Name', 'Tag Number', 'Total Milk Yield', 'Total Feed Consumed']],
    body: tableData,
    startY: startY,
    headStyles: { fillColor: primaryColor as [number, number, number] },
    foot: [['TOTAL', '', `${totalMilk.toFixed(1)} L`, `${totalFeed.toFixed(1)} Kg`]],
    footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' }
  });

  doc.save(`Complete_Livestock_Report_${dateString.replace(/\//g, '-')}.pdf`);
};
export const exportToCSV = (data: any[], filename: string) => {
  const headers = Object.keys(data[0]).join(',');
  const rows = data.map(obj => Object.values(obj).join(',')).join('\n');
  const csvContent = `${headers}\n${rows}`;
  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
};

export const exportToPDF = (data: any[], title: string, filename: string) => {
  const doc = new jsPDF();
  
  // Header
  doc.setFontSize(18);
  doc.setTextColor(40, 40, 40);
  doc.text("Shachaal Farm Management Data", 14, 15);
  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  doc.text(title, 14, 22);
  doc.setLineWidth(0.5);
  doc.line(14, 25, 196, 25);
  
  if (data.length > 0) {
    const headers = Object.keys(data[0]);
    const rows = data.map(obj => Object.values(obj));
    
    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: 30,
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229] },
    });
  } else {
    doc.text("No data available for the selected period.", 14, 35);
  }
  
  doc.save(`${filename}.pdf`);
};

export const exportCowProfileToPDF = (
  cow: Cow,
  milkRecords: CowMilkRecord[],
  feedRecords: CowFeedRecord[],
  inseminationRecords: InseminationRecord[],
  vetRecords: VetRecord[],
  vaccinationRecords: VaccinationRecord[]
) => {
  const doc = new jsPDF();
  const primaryColor = [10, 160, 50];

  const [r, g, b] = primaryColor;
  // Header
  doc.setFillColor(r, g, b);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text("Shachaal Farm Management Data", 14, 18);
  
  doc.setFontSize(16);
  doc.setTextColor(50, 50, 50);
  doc.text(`Cow Profile: ${cow.name} (${cow.tagNumber})`, 14, 40);
  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  doc.text(`Breed: ${cow.breed || 'N/A'} | Status: ${cow.status}`, 14, 47);
  doc.setLineWidth(0.5);
  doc.setDrawColor(r, g, b);
  doc.line(14, 50, 196, 50);

  let startY = 60;

  // Last 7 days yield and feed
  doc.setFontSize(14);
  doc.setTextColor(r, g, b);
  doc.text("Last 7 Days - Yield & Consumption", 14, startY);
  startY += 5;

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toLocaleDateString();
  }).reverse();

  const yieldTableData = last7Days.map(date => {
    const milk = milkRecords.find(m => new Date(m.date).toLocaleDateString() === date)?.volume || 0;
    const feed = feedRecords.find(f => new Date(f.date).toLocaleDateString() === date)?.quantity || 0;
    return [date, `${milk} L`, `${feed} Kg`];
  });

  autoTable(doc, {
    head: [['Date', 'Milk Yield', 'Feed Consumption']],
    body: yieldTableData,
    startY: startY,
    headStyles: { fillColor: primaryColor as [number, number, number] },
  });

  startY = (doc as any).lastAutoTable.finalY + 10;
  
  // Simple Bar Chart
  doc.text("Production vs Consumption Chart (Last 7 Days)", 14, startY);
  startY += 10;
  last7Days.forEach((date, i) => {
    const milk = milkRecords.find(m => new Date(m.date).toLocaleDateString() === date)?.volume || 0;
    const feed = feedRecords.find(f => new Date(f.date).toLocaleDateString() === date)?.quantity || 0;
    const x = 20 + i * 25;
    
    // Milk Bar
    doc.setFillColor(0, 100, 255);
    doc.rect(x, startY + 40 - milk * 2, 8, milk * 2, 'F');
    // Feed Bar
    doc.setFillColor(255, 165, 0);
    doc.rect(x + 10, startY + 40 - feed * 2, 8, feed * 2, 'F');
  });
  startY += 50;

  doc.addPage();
  startY = 20;

  // Insemination & Service Status
  doc.setFontSize(14);
  doc.setTextColor(r, g, b);
  doc.text("Insemination & Breeding", 14, startY);
  startY += 5;
  const lastInsem = inseminationRecords[0];
  if (lastInsem) {
    const weeks = differenceInWeeks(new Date(), new Date(lastInsem.dateServed));
    const statusData = [
      ['Date In Heat', new Date(lastInsem.dateInHeat).toLocaleDateString()],
      ['Date Served', new Date(lastInsem.dateServed).toLocaleDateString()],
      ['Service Mode', lastInsem.mode],
      ['Vet Officer', lastInsem.vetOfficer],
      ['Gestation Progress', lastInsem.dateServed ? `${weeks} weeks` : 'N/A']
    ];
    autoTable(doc, {
      body: statusData,
      startY: startY,
      theme: 'plain',
    });
  } else {
    doc.text("No insemination record found.", 14, startY + 5);
  }

  startY = (doc as any).lastAutoTable.finalY + 15;

  // Vet & Vaccination
  doc.text("Vet Services & Vaccinations", 14, startY);
  startY += 5;
  const vetData = vetRecords.map(v => [new Date(v.date).toLocaleDateString(), v.diagnosis, v.management]);
  const vacData = vaccinationRecords.map(v => [new Date(v.date).toLocaleDateString(), v.vaccineType]);

  autoTable(doc, {
    head: [['Date', 'Diagnosis', 'Management']],
    body: vetData,
    startY: startY,
    tableWidth: 90,
    headStyles: { fillColor: primaryColor as [number, number, number] },
  });
  
  autoTable(doc, {
    head: [['Date', 'Vaccine Type']],
    body: vacData,
    startY: startY,
    margin: { left: 110 },
    tableWidth: 90,
    headStyles: { fillColor: primaryColor as [number, number, number] },
  });

  doc.save(`${cow.name}_Profile.pdf`);
};
