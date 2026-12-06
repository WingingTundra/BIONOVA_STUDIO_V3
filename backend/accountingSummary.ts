export function accountingSummary(db:any){const rows=db.accountingEntries||[],active=rows.filter((r:any)=>!r.voidedAt),paid=(db.orders||[]).filter((o:any)=>['تأیید و پرداخت شد','تکمیل شده'].includes(o.status)),manualIncome=active.filter((r:any)=>r.kind==='income').reduce((n:number,r:any)=>n+Number(r.total||0),0),sales=paid.reduce((n:number,o:any)=>n+Number(o.amount||0)/10,0),printingCosts=paid.reduce((n:number,o:any)=>n+Number(o.fulfillmentCostToman||0),0),expenses=active.filter((r:any)=>r.kind==='expense').reduce((n:number,r:any)=>n+Number(r.total||0),0)+(db.operatingExpenses||[]).reduce((n:number,r:any)=>n+Number(r.amount||0),0)+printingCosts;return {rows,expenseRows:db.operatingExpenses||[],income:manualIncome+sales,manualIncome,sales,expenses,printingCosts,profit:manualIncome+sales-expenses}}

export function nextLedgerNumber(db:any,year=new Date().getFullYear()){
 const prefix=`BN-${year}-`,rows=[...(db.accountingEntries||[]),...(db.recycleBin||[]).filter((r:any)=>r.kind==='ledger').map((r:any)=>r.payload)]
 const largest=rows.reduce((n:number,r:any)=>{const value=String(r.number||'');return value.startsWith(prefix)?Math.max(n,Number(value.slice(prefix.length))||0):n},0)
 return prefix+String(largest+1).padStart(6,'0')
}
