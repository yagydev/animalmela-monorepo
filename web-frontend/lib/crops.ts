export const calendarSource = 'https://nccd.gov.in/uploads/Agricultural_Statisitcs_at_a_Glance_2024_25_11da3cd37d.pdf';
export const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const states = {
  UP: 'Uttar Pradesh', HR: 'Haryana', MP: 'Madhya Pradesh', PB: 'Punjab', RJ: 'Rajasthan'
};
export const crops = {
  wheat: ['Wheat','गेहूँ','Wheat','Grain'],
  rice: ['Rice','धान','Paddy(Dhan)(Common)','Grain'],
  maize: ['Maize','मक्का','Maize','Grain'],
  mustard: ['Mustard','सरसों','Mustard','Oilseed'],
  soybean: ['Soybean','सोयाबीन','Soyabean','Oilseed'],
  gram: ['Chickpea (gram)','चना','Bengal Gram(Gram)(Whole)','Pulse'],
  lentil: ['Lentil (masur)','मसूर','Lentil (Masur)(Whole)','Pulse'],
  cotton: ['Cotton','कपास','Cotton','Fibre'],
  sugarcane: ['Sugarcane','गन्ना','Sugarcane','Sugar crop'],
  potato: ['Potato','आलू','Potato','Vegetable']
} as const;
export type Crop = keyof typeof crops;
export type Region = keyof typeof states;
export const cropKeys = Object.keys(crops) as Crop[];
export const regions = Object.keys(states) as Region[];
export type Span = [number, number];
export type Season = { crop: Crop; state: Region; season: string; sow: Span | null; harvest: Span; page: number };

// Agriculture ministry, Agricultural Statistics at a Glance 2024–25, appendices V and VII.
// Values are inclusive month numbers. Preserve source gaps instead of inferring planting dates.
function rows(crop: Crop, season: string, values: [Region, Span | null, Span, number][]): Season[] {
  return values.map(([state, sow, harvest, page]) => ({ crop, season, state, sow, harvest, page }));
}
export const seasons: Season[] = [
  ...rows('wheat','Rabi',[
    ['UP',[11,1],[3,4],444], ['HR',[10,1],[4,5],443], ['MP',[11,12],[2,3],444],
    ['PB',[10,12],[4,5],444], ['RJ',[10,12],[3,4],444]
  ]),
  ...rows('rice','Kharif',[
    ['UP',[6,7],[9,11],444], ['HR',[6,7],[9,11],443], ['MP',[6,7],[10,11],444],
    ['PB',[5,7],[10,11],444], ['RJ',[6,7],[10,11],444]
  ]),
  ...rows('rice','Rabi',[['UP',[11,12],[4,5],444]]),
  ...rows('mustard','Mustard',[
    ['UP',[10,10],[2,3],461], ['HR',[10,11],[2,3],460], ['MP',[10,10],[2,3],460],
    ['PB',[10,11],[3,4],460], ['RJ',[9,10],[2,3],461]
  ]),
  ...rows('maize','Kharif',[
    ['UP',[6,7],[9,10],463], ['HR',[7,7],[10,10],462], ['MP',[6,7],[9,11],462],
    ['PB',[5,6],[9,10],463], ['RJ',[6,7],[10,11],463]
  ]),
  ...rows('maize','Rabi',[
    ['UP',[10,11],[3,5],463], ['MP',[10,12],[3,5],462], ['RJ',[10,12],[3,5],463]
  ]),
  ...rows('maize','Spring',[
    ['UP',[2,3],[5,5],463], ['PB',[2,3],[4,5],463], ['HR',[2,3],[5,6],462]
  ]),
  ...rows('cotton','Kharif',[
    ['UP',[4,6],[9,11],463], ['HR',[4,5],[10,11],462], ['MP',[6,7],[10,11],462],
    ['PB',[4,5],[10,11],463], ['RJ',[4,5],[11,12],463]
  ]),
  ...rows('soybean','Kharif',[
    ['UP',[6,7],[9,10],450], ['MP',[6,7],[9,10],450], ['RJ',[6,7],[9,10],450]
  ]),
  ...rows('gram','Rabi',[
    ['UP',[10,11],[3,4],452], ['HR',[10,11],[3,4],451], ['MP',[10,11],[2,3],452],
    ['PB',[10,11],[3,4],452], ['RJ',[10,11],[3,4],451]
  ]),
  ...rows('lentil','Rabi',[
    ['UP',[10,11],[3,4],452], ['HR',[10,11],[3,4],451], ['MP',[10,11],[3,4],452],
    ['PB',[10,11],[3,4],452], ['RJ',[10,11],[3,4],451]
  ]),
  ...rows('sugarcane','Autumn',[
    ['UP',[10,11],[10,12],464], ['MP',[10,4],[10,3],464]
  ]),
  ...rows('sugarcane','Spring',[
    ['UP',[2,4],[12,3],464], ['HR',[2,3],[12,3],464], ['PB',[2,3],[11,2],464],
    ['RJ',[3,4],[12,3],464]
  ]),
  ...rows('potato','Harvest only',[
    ['UP',null,[3,4],467], ['HR',null,[2,3],467], ['MP',null,[2,3],467],
    ['PB',null,[12,1],467], ['RJ',null,[1,2],467]
  ])
];

export function includesMonth(span: Span | null, month: number) {
  if (!span || !Number.isInteger(month) || month < 1 || month > 12) return false;
  const [start, end] = span;
  return start <= end ? month >= start && month <= end : month >= start || month <= end;
}
export function describe(span: Span | null) {
  if (!span) return 'Not reported';
  return months[span[0]-1] + (span[0] === span[1] ? '' : '–' + months[span[1]-1]);
}
export function matches(row: Season, month: number, activity: string) {
  const sow = row.sow && (!month || includesMonth(row.sow, month));
  const harvest = !month || includesMonth(row.harvest, month);
  return activity === 'sow' ? !!sow : activity === 'harvest' ? harvest : !!sow || harvest;
}

export const topics = {
  climate: 'Climate and soil',
  varieties: 'Seed and variety selection',
  sowing: 'Planting and sowing',
  water: 'Irrigation and nutrition',
  health: 'Disease symptoms and when to seek advice',
  harvest: 'Harvest and storage',
  economics: 'Costs, markets and relevant schemes'
};

// Printed page numbers in the ICAR 2026 directory. The PDF has eight pages of front matter.
export const instituteDirectory = 'https://www.icar.gov.in/sites/default/files/2026-04/ICAR-Telephone-Directory-2026-1.pdf';
export const research: Record<Crop, [string, number]> = {
  wheat: ['Wheat and barley · Karnal', 69],
  rice: ['Rice · Hyderabad', 69],
  mustard: ['Rapeseed and mustard · Bharatpur', 69],
  maize: ['Maize · Ludhiana', 67],
  sugarcane: ['Sugarcane · Lucknow', 70],
  cotton: ['Cotton · Nagpur', 61],
  gram: ['Pulses · Kanpur', 68],
  lentil: ['Pulses · Kanpur', 68],
  potato: ['Potato · Shimla', 83],
  soybean: ['Soybean · Indore', 74],
};
