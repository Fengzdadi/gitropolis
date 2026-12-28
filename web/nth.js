// First, second, third, in English
export const nth = v => `${v.toLocaleString('en')}${v % 100 > 10 && v % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[v % 10] ?? 'th'}`;
