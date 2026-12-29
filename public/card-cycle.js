// Shared by the server and both launch forms. A purchase on the closing
// date belongs to the next statement, even in months with a clipped cutoff.
export const shiftCardMonth=(period,offset)=>new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7))-1+offset,1)).toISOString().slice(0,7);
export const cardCycleDay=(period,day)=>period+'-'+String(Math.min(day,new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7)),0)).getUTCDate())).padStart(2,'0');
export function cardCycleSuggestion(c,date){
 let period=date.slice(0,7);
 if(date>=cardCycleDay(period,c.cutoff))period=shiftCardMonth(period,1);
 if(c.cutoff>c.due)period=shiftCardMonth(period,1);
 return {period,due:cardCycleDay(period,c.due)};
}
