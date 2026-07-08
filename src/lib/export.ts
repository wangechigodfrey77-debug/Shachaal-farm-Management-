import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Cow, CowMilkRecord, CowFeedRecord, InseminationRecord, VetRecord, VaccinationRecord, CalfRecord } from '../types';
import { differenceInWeeks, differenceInDays, differenceInMonths, subDays, isAfter } from 'date-fns';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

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

export const exportCowProfileToPDF = async (
  cow: Cow,
  milkRecords: CowMilkRecord[],
  feedRecords: CowFeedRecord[],
  inseminationRecords: InseminationRecord[],
  vetRecords: VetRecord[],
  vaccinationRecords: VaccinationRecord[],
  calfRecords: CalfRecord[] = []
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

  // --- Add Calf Pages ---
  if (calfRecords.length > 0) {
    for (const calf of calfRecords) {
      doc.addPage();
      doc.setFillColor(r, g, b);
      doc.rect(0, 0, 210, 30, 'F');
      doc.setFontSize(22);
      doc.setTextColor(255, 255, 255);
      doc.text(`Calf Profile: ${calf.id.substring(0,6).toUpperCase()}`, 14, 18);
      
      doc.setFontSize(16);
      doc.setTextColor(50, 50, 50);
      doc.text("Calf Details", 14, 45);

      // Calc Age
      const dob = new Date(calf.dateOfBirth);
      const today = new Date();
      let calfAge = '';
      const days = differenceInDays(today, dob);
      if (days < 14) calfAge = `${days} days`;
      else if (days < 56) calfAge = `${differenceInWeeks(today, dob)} weeks`;
      else calfAge = `${differenceInMonths(today, dob)} months`;

      doc.setFontSize(12);
      doc.text(`Status: ${calf.status}`, 14, 55);
      doc.text(`Gender: ${calf.gender}`, 14, 62);
      doc.text(`Age: ${calfAge}`, 14, 69);
      doc.text(`Birth Weight: ${calf.birthWeight} kg`, 14, 76);
      doc.text(`Date of Birth: ${new Date(calf.dateOfBirth).toLocaleDateString()}`, 110, 55);
      doc.text(`Sire: ${calf.sire}`, 110, 62);

      // Fetch Calf Data
      const qMilk = query(collection(db, 'calf_milk_records'), where('calfId', '==', calf.id));
      const qVet = query(collection(db, 'vet_records'), where('cowId', '==', calf.id));
      const qVaccine = query(collection(db, 'vaccination_records'), where('cowId', '==', calf.id));

      const [milkSnap, vetSnap, vacSnap] = await Promise.all([
        getDocs(qMilk),
        getDocs(qVet),
        getDocs(qVaccine)
      ]);

      // Filter milk to last 7 days
      const sevenDaysAgo = subDays(new Date(), 7);
      const calfMilk = milkSnap.docs
        .map(d => d.data())
        .filter(m => isAfter(new Date(m.date), sevenDaysAgo))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        
      const calfVet = vetSnap.docs.map(d => d.data()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const calfVac = vacSnap.docs.map(d => d.data()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      let currentY = 85;

      doc.setFontSize(14);
      doc.text("Milk Consumption (Last 7 Days)", 14, currentY);
      const milkTableBody = calfMilk.map(m => [
        new Date(m.date).toLocaleDateString(),
        `${m.volume} L`
      ]);
      autoTable(doc, {
        head: [['Date', 'Volume']],
        body: milkTableBody.length > 0 ? milkTableBody : [['No records', '-']],
        startY: currentY + 5,
        margin: { left: 14 },
        tableWidth: 90,
        headStyles: { fillColor: primaryColor as [number, number, number] },
      });
      
      currentY = (doc as any).lastAutoTable.finalY + 15;

      doc.text("Medical & Treatment Records", 14, currentY);
      const vetTableBody = calfVet.map(v => [
        new Date(v.date).toLocaleDateString(),
        v.condition,
        v.treatment
      ]);
      autoTable(doc, {
        head: [['Date', 'Condition', 'Treatment']],
        body: vetTableBody.length > 0 ? vetTableBody : [['No records', '-', '-']],
        startY: currentY + 5,
        margin: { left: 14 },
        tableWidth: 180,
        headStyles: { fillColor: primaryColor as [number, number, number] },
      });

      currentY = (doc as any).lastAutoTable.finalY + 15;

      doc.text("Vaccination Records", 14, currentY);
      const vacTableBody = calfVac.map(v => [
        new Date(v.date).toLocaleDateString(),
        v.vaccineType
      ]);
      autoTable(doc, {
        head: [['Date', 'Vaccine Type']],
        body: vacTableBody.length > 0 ? vacTableBody : [['No records', '-']],
        startY: currentY + 5,
        margin: { left: 14 },
        tableWidth: 90,
        headStyles: { fillColor: primaryColor as [number, number, number] },
      });
    }
  }

  doc.save(`${cow.name}_Profile.pdf`);
};
