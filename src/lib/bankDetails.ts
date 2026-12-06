export const bankDigits=(value:unknown)=>String(value??'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
export function normalizeBankDetails(data:any={}){
 const cardNumber=bankDigits(data.cardNumber??data.formattedCard??'').replace(/[^0-9]/g,'')
 const cardHolder=String(data.cardHolder??data.accountHolder??'').trim()
 const sheba=bankDigits(data.sheba??data.shaba??'').replace(/[^a-z0-9]/gi,'').toUpperCase()
 return {cardNumber,formattedCard:cardNumber.replace(/(.{4})(?=.)/g,group=>group+' '),cardHolder,accountHolder:cardHolder,bankName:String(data.bankName??'').trim(),sheba,shaba:sheba,accountNumber:bankDigits(data.accountNumber??'').replace(/\s/g,'')}
}
export const validBankCard=(data:any)=>/^\d{16}$/.test(normalizeBankDetails(data).cardNumber)
