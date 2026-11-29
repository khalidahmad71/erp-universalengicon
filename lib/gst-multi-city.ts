export interface BranchConfig {
  branch_code: string;
  branch_name: string;
  city: string;
  state_name: string;
  state_code: string;
  gstin: string;
  address: string;
  is_hq: boolean;
}

export const DEFAULT_BRANCHES: BranchConfig[] = [
  {
    branch_code: 'PAT-HQ',
    branch_name: 'Patna Corporate Head Office',
    city: 'Patna',
    state_name: 'Bihar',
    state_code: '10',
    gstin: '10AAACU9876K1Z5',
    address: 'Boring Road, Patna, Bihar - 800001',
    is_hq: true,
  },
  {
    branch_code: 'LKO-BR',
    branch_name: 'Lucknow Regional Office',
    city: 'Lucknow',
    state_name: 'Uttar Pradesh',
    state_code: '09',
    gstin: '09AAACU9876K1Z8',
    address: 'Gomti Nagar, Lucknow, Uttar Pradesh - 226010',
    is_hq: false,
  },
  {
    branch_code: 'KOL-BR',
    branch_name: 'Kolkata Regional Office',
    city: 'Kolkata',
    state_name: 'West Bengal',
    state_code: '19',
    gstin: '19AAACU9876K1Z2',
    address: 'Salt Lake Sector V, Kolkata, West Bengal - 700091',
    is_hq: false,
  },
  {
    branch_code: 'DEL-BR',
    branch_name: 'New Delhi Corporate Office',
    city: 'New Delhi',
    state_name: 'Delhi',
    state_code: '07',
    gstin: '07AAACU9876K1Z4',
    address: 'Connaught Place, New Delhi - 110001',
    is_hq: false,
  },
];

export interface MultiCityTaxBreakdown {
  supplyType: 'INTRA_STATE' | 'INTER_STATE';
  taxableAmount: number;
  gstRate: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  grandTotal: number;
  ewayBillRequired: boolean;
}

export function calculateMultiCityGst(
  taxableAmount: number,
  gstRatePercent: number,
  branchGstin: string,
  vendorGstin?: string
): MultiCityTaxBreakdown {
  const cleanTaxable = Math.max(0, Number(taxableAmount) || 0);
  const cleanRate = Math.max(0, Number(gstRatePercent) || 0);

  const branchState = (branchGstin || '10').trim().slice(0, 2);
  const vendorState = (vendorGstin || branchState).trim().slice(0, 2);
  const isIntra = branchState === vendorState;

  const totalGst = Number(((cleanTaxable * cleanRate) / 100).toFixed(2));
  const cgstAmount = isIntra ? Number((totalGst / 2).toFixed(2)) : 0;
  const sgstAmount = isIntra ? Number((totalGst - cgstAmount).toFixed(2)) : 0;
  const igstAmount = isIntra ? 0 : totalGst;
  const grandTotal = Number((cleanTaxable + totalGst).toFixed(2));

  // E-Way Bill mandatory for inter-state movement > ₹50,000
  const ewayBillRequired = !isIntra && grandTotal > 50000;

  return {
    supplyType: isIntra ? 'INTRA_STATE' : 'INTER_STATE',
    taxableAmount: cleanTaxable,
    gstRate: cleanRate,
    cgstRate: isIntra ? cleanRate / 2 : 0,
    sgstRate: isIntra ? cleanRate / 2 : 0,
    igstRate: isIntra ? 0 : cleanRate,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    grandTotal,
    ewayBillRequired,
  };
}

export function formatBranchDocNumber(
  branchCode: string,
  docPrefix: 'PO' | 'GRN' | 'RA' | 'REC' | 'STN',
  sequenceNumber: number
): string {
  const cityCode = branchCode.split('-')[0] || 'PAT';
  const seq = String(sequenceNumber).padStart(4, '0');
  return `UE/${cityCode}/${docPrefix}/26-27/${seq}`;
}