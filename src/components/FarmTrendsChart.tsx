import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { LivestockEntry, PoultryEntry, CropCycle } from '../types';

interface Props {
  livestock: LivestockEntry[];
  poultry: PoultryEntry[];
  crops: CropCycle[];
}

export default function FarmTrendsChart({ livestock, poultry, crops }: Props) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!ref.current) return;

    // Aggregate data by month for the last 12 months
    const now = new Date();
    const lastYear = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    
    const months = d3.timeMonth.range(lastYear, new Date(now.getFullYear(), now.getMonth() + 1, 1));
    
    const aggregatedData = months.map(month => {
      const start = month;
      const end = d3.timeMonth.offset(month, 1);
      
      const livestockTotal = (livestock || [])
        .filter(l => { const d = new Date(l.date); return d >= start && d < end; })
        .reduce((sum, l) => sum + (l.milkVolume || 0), 0);
        
      const poultryTotal = (poultry || [])
        .filter(p => { const d = new Date(p.date); return d >= start && d < end; })
        .reduce((sum, p) => sum + (p.eggCount || 0), 0);
        
      const cropsTotal = (crops || [])
        .filter(c => { const d = new Date(c.plantingDate); return d >= start && d < end; })
        .reduce((sum, c) => sum + (c.totalProductionCost || 0), 0);
        
      return { month, livestock: livestockTotal, poultry: poultryTotal, crops: cropsTotal };
    });

    // D3 chart drawing
    const margin = { top: 20, right: 30, bottom: 30, left: 50 };
    const width = 800 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3.select(ref.current);
    svg.selectAll('*').remove();
    
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3.scaleTime().domain(d3.extent(months) as [Date, Date]).range([0, width]);
    const y = d3.scaleLinear().domain([0, d3.max(aggregatedData, d => Math.max(d.livestock, d.poultry, d.crops)) || 1]).range([height, 0]);

    g.append('g').attr('transform', `translate(0,${height})`).call(d3.axisBottom(x).ticks(d3.timeMonth.every(1)).tickFormat(d3.timeFormat('%b %y')));
    g.append('g').call(d3.axisLeft(y).ticks(5));

    const line = (key: 'livestock' | 'poultry' | 'crops', color: string) => d3.line<{month: Date, livestock: number, poultry: number, crops: number}>()
      .x(d => x(d.month))
      .y(d => y(d[key]));

    g.append('path').datum(aggregatedData).attr('fill', 'none').attr('stroke', '#10b981').attr('stroke-width', 2).attr('d', line('livestock', '#10b981'));
    g.append('path').datum(aggregatedData).attr('fill', 'none').attr('stroke', '#3b82f6').attr('stroke-width', 2).attr('d', line('poultry', '#3b82f6'));
    g.append('path').datum(aggregatedData).attr('fill', 'none').attr('stroke', '#f59e0b').attr('stroke-width', 2).attr('d', line('crops', '#f59e0b'));

  }, [livestock, poultry, crops]);

  return <svg ref={ref} width="100%" height="350" viewBox="0 0 800 350" preserveAspectRatio="xMidYMid meet" />;
}
