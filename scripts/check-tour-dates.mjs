import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context=vm.createContext({window:{},document:{getElementById:()=>null,querySelectorAll:()=>[]},Date,Intl});
vm.runInContext(fs.readFileSync(new URL('../app-core.js',import.meta.url),'utf8').split('function tourCard')[0],context);
const next=(text,y,m,d)=>{context.caseText=text;context.caseToday=new Date(y,m-1,d);return vm.runInContext('nextRecurringDate(caseText,caseToday)',context)?.date};
const day=d=>d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:undefined;
assert.equal(day(next('2026 yılı Ekim ve Kasım ayı boyunca her Salı, Cumartesi ve Pazar',2026,10,7)),'2026-10-10');
assert.equal(day(next('2026 yılı Ekim ve Kasım ayı boyunca her Çarşamba, Cumartesi ve Pazar',2026,10,7)),'2026-10-07');
assert.equal(day(next('2026 yılı Ekim–Kasım boyunca her Salı',2026,11,28)),undefined);
assert.equal(day(next('2026 yılı Ekim ve Kasım ayı boyunca her Cumartesi',2026,12,1)),undefined);
assert.equal(day(next('2026 yılı Ekim ve Kasım ayı boyunca her Cumartesi',2027,10,1)),undefined);
assert.equal(day(next('2026 yılı Haziran–Eylül ayı boyunca her Salı',2026,7,1)),'2026-07-07');
assert.equal(day(next('2026 yılı Aralık–Şubat ayı boyunca her Cumartesi',2027,1,1)),'2027-01-02');
assert.equal(day(next('2026 yılı Aralık–Şubat ayı boyunca her Cumartesi',2027,12,1)),undefined);
assert.equal(day(next('Ekim–Kasım boyunca her Cumartesi',2027,10,1)),undefined);
console.log('Tour date checks: weekday, month ranges, fixed years and cross-year seasons passed.');

const explicit=(text,y,m,d,scheduleYear)=>{context.caseText=text;context.caseToday=new Date(y,m-1,d);context.scheduleYear=scheduleYear;return vm.runInContext('parseExplicitPiece(caseText,caseToday,scheduleYear)',context)?.date;};
assert.equal(day(explicit('15–20 Aralık',2026,10,12)),undefined);
assert.equal(day(explicit('5–10 Ocak 2027',2026,10,12)),'2027-01-05');
assert.equal(day(explicit('16–19 Ekim',2027,10,1,2026)),'2026-10-16');
assert.equal(day(explicit('30 Ekim–02 Kasım',2026,10,12,2026)),'2026-10-30');
console.log('Yearless dates are never assigned an invented year; dated schedules never roll forward.');

// Exercise the published winter record, especially its December/January boundary.
vm.runInContext(fs.readFileSync(new URL('../tours.js',import.meta.url),'utf8'),context);
context.winterTour=context.window.TOURS.find(t=>t.id==='dogu-ekspresi-erzurum-kars-agri-van');
const winterDepartures=['2026-12-15','2026-12-29','2027-01-05','2027-01-12','2027-01-24','2027-01-26','2027-02-01','2027-02-16','2027-03-05','2027-03-09','2027-03-10'];
assert.deepEqual(context.winterTour.dates.split('•').map(piece=>day(explicit(piece,2026,10,19))),winterDepartures);
vm.runInContext('trToday=()=>caseToday',context);
for(const [today,expected] of [
 ['2026-10-19','2026-12-15'],['2026-12-15','2026-12-15'],
 ['2026-12-16','2026-12-29'],['2026-12-29','2026-12-29'],
 ['2026-12-30','2027-01-05'],['2027-01-01','2027-01-05'],
 ['2027-03-10','2027-03-10'],['2027-03-11',undefined],
 ['2027-10-19',undefined]
]){
 const [y,m,d]=today.split('-').map(Number);context.caseToday=new Date(y,m-1,d);
 assert.equal(day(vm.runInContext('nearestTourDate(winterTour)',context)?.date),expected,`Winter nearest date on ${today}`);
}
console.log('Published winter dates: all 11 departures, today inclusion, new year and season expiry passed.');

// The browser must not reinsert an expired tour after replacing the static HTML.
const appCore=fs.readFileSync(new URL('../app-core.js',import.meta.url),'utf8');
vm.runInContext(appCore.slice(appCore.indexOf('function hasUpcomingDeparture'),appCore.indexOf('filterButtons.forEach')),context);
context.caseToday=new Date(2026,10,15);
assert.equal(vm.runInContext('hasUpcomingDeparture(winterTour)',context),true);
context.caseToday=new Date(2027,3,1);
assert.equal(vm.runInContext('hasUpcomingDeparture(winterTour)',context),false);
context.yearlessTour={dates:'15–20 Aralık'};
assert.equal(vm.runInContext('hasUpcomingDeparture(yearlessTour)',context),false);
console.log('Browser listing: current, expired and unconfirmed-year tour visibility passed.');

// Both Erciyes products retain independent and current 2027 dates, hotels and prices.
vm.runInContext(fs.readFileSync(new URL('../tours-extra.js',import.meta.url),'utf8'),context);
for(const [id,price,hotel,hotelPrice,dates] of [
 ['erciyes-kayak-turu-1-gece-2-gun','4.999 TL','Büpa Hotel Kayseri',4999,['2027-01-02','2027-01-09','2027-01-16','2027-01-23','2027-01-27','2027-01-30','2027-02-03','2027-02-06']],
 ['kayak-egitimi-dahil-erciyes-turu','9.499 TL','Dedeman Otel Kayseri',9499,['2026-12-30','2027-01-01','2027-01-08','2027-01-15','2027-01-22','2027-01-26','2027-01-29','2027-02-02','2027-02-05','2027-02-12','2027-02-19']]
]){
 const t=context.window.TOURS.find(t=>t.id===id);
 assert.ok(t);
 assert.equal(t.price,price);
 assert.equal(t.deposit,2000);
 assert.equal(t.balanceDaysBefore,2);
 assert.equal(t.minAge,7);
 assert.equal(t.type,'Konaklamalı');
 assert.equal(t.hotels.length,1);
 assert.equal(t.hotels[0].name,hotel);
 assert.equal(t.hotels[0].price,hotelPrice);
 assert.deepEqual(Array.from(t.dates.split('•'),piece=>day(explicit(piece,2026,12,17))),dates);
}
console.log('Erciyes: 8 one-night and 11 two-night departures, hotels, payment and price verified.');

// Altay Kazak Köyü & Ketençimen: published 2026–2027 day-tour schedule.
context.altayTour=context.window.TOURS.find(t=>t.id==='altay-kazak-koyu-ketencimen-kar-turu');
assert.ok(context.altayTour);
assert.equal(context.altayTour.price,'1.750₺');
assert.equal(context.altayTour.deposit,750);
assert.deepEqual(Array.from(context.altayTour.dates.split('•'),piece=>day(explicit(piece,2026,12,13))),["2026-12-20","2026-12-27","2026-12-31","2027-01-01","2027-01-03"]);
context.caseToday=new Date(2026,11,13);
assert.equal(day(vm.runInContext('nearestTourDate(altayTour)',context)?.date),'2026-12-20');
context.caseToday=new Date(2027,0,4);
assert.equal(vm.runInContext('hasUpcomingDeparture(altayTour)',context),false);
console.log('Altay/Ketençimen: five dates, price, deposit, next departure and expiration verified.');

// Withdrawn Altay/Ketençimen tour must never be inserted in the active browser list.
const activeCatalogue=vm.createContext({window:{}});
for(const f of ['tours.js','tours-extra.js','tour-images.js'])vm.runInContext(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),activeCatalogue);
vm.runInContext(fs.readFileSync(new URL('../app.js',import.meta.url),'utf8').split('const core=')[0],activeCatalogue);
assert.ok(!activeCatalogue.window.TOURS.some(t=>t.id==='altay-kazak-koyu-ketencimen-kar-turu'));
console.log('Altay/Ketençimen: withdrawn from the active catalogue.');
