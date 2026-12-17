import type { Expense, Investment, Invoice } from "./types";

export interface CompanyFinanceSummary {
  totalInvestments: number;
  totalCapital: number;
  totalExternalInvestment: number;
  totalLoans: number;
  totalInvoiced: number;
  totalCollected: number;
  totalReceivable: number;
  approvedExpenses: number;
  pendingExpenses: number;
  companyPaidExpenses: number;
  personalApprovedExpenses: number;
  reimbursedPersonalExpenses: number;
  unreimbursedPersonalExpenses: number;
  /** Cash currently left in the company: Investments + Collected Income - Company Paid Expenses - Reimbursed Personal Expenses */
  companyBalance: number;
  /** Cash left after ALSO setting aside unpaid reimbursements owed to team members */
  freeCashAfterReimbursements: number;
  /** Operating profit (excludes capital injections/investments): Collected Income - Total Approved Expenses */
  operatingProfit: number;
}

export function computeCompanyFinance(
  investments: Investment[] = [],
  invoices: Invoice[] = [],
  expenses: Expense[] = []
): CompanyFinanceSummary {
  const totalCapital = investments
    .filter((i) => i.type === "capital")
    .reduce((s, i) => s + i.amount, 0);
  const totalExternalInvestment = investments
    .filter((i) => i.type === "investment")
    .reduce((s, i) => s + i.amount, 0);
  const totalLoans = investments
    .filter((i) => i.type === "loan")
    .reduce((s, i) => s + i.amount, 0);
  const totalInvestments = totalCapital + totalExternalInvestment + totalLoans;

  const totalInvoiced = invoices
    .filter((i) => i.status !== "draft")
    .reduce((s, i) => s + i.total, 0);
  const totalCollected = invoices.reduce((s, i) => s + i.amountPaid, 0);
  const totalReceivable = Math.max(0, totalInvoiced - totalCollected);

  const approved = expenses.filter((e) => e.status === "approved");
  const pendingExpenses = expenses
    .filter((e) => e.status === "pending")
    .reduce((s, e) => s + e.amount, 0);
  const companyPaidExpenses = approved
    .filter((e) => (e.paymentSource ?? "company") === "company")
    .reduce((s, e) => s + e.amount, 0);
  const personalApproved = approved.filter((e) => e.paymentSource === "personal");
  const personalApprovedExpenses = personalApproved.reduce((s, e) => s + e.amount, 0);
  const reimbursedPersonalExpenses = personalApproved
    .filter((e) => e.reimbursed)
    .reduce((s, e) => s + e.amount, 0);
  const unreimbursedPersonalExpenses = personalApproved
    .filter((e) => !e.reimbursed)
    .reduce((s, e) => s + e.amount, 0);
  const approvedExpenses = companyPaidExpenses + personalApprovedExpenses;

  const companyBalance =
    totalInvestments + totalCollected - companyPaidExpenses - reimbursedPersonalExpenses;
  const freeCashAfterReimbursements = companyBalance - unreimbursedPersonalExpenses;
  const operatingProfit = totalCollected - approvedExpenses;

  return {
    totalInvestments,
    totalCapital,
    totalExternalInvestment,
    totalLoans,
    totalInvoiced,
    totalCollected,
    totalReceivable,
    approvedExpenses,
    pendingExpenses,
    companyPaidExpenses,
    personalApprovedExpenses,
    reimbursedPersonalExpenses,
    unreimbursedPersonalExpenses,
    companyBalance,
    freeCashAfterReimbursements,
    operatingProfit,
  };
}
