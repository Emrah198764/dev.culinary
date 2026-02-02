/**
 * Mock transaction data for Transaction History page.
 * ERP'de henüz veri olmadığı için geçici kullanım içindir.
 */

export type TransactionStatus = "Completed" | "Pending" | "Failed";
export type ServiceType = "Catering" | "Refund" | "Consulting" | "Delivery" | "Subscription" | "Other";

export interface MockTransaction {
  id: string;
  transactionId: string;
  dateTime: string;
  service: ServiceType;
  description: string;
  amount: string;
  amountValue: number;
  status: TransactionStatus;
}

const services: ServiceType[] = ["Catering", "Refund", "Consulting", "Delivery", "Subscription", "Other"];
const statuses: TransactionStatus[] = ["Completed", "Pending", "Failed"];
const descriptions = [
  "Premium Catering Package - Monthly Fee",
  "Refund for cancelled order #ORD-2024-089",
  "Consulting - Menu optimization",
  "Delivery fee - Zone A",
  "Premium Subscription - Annual",
  "Ingredient supply - Weekly order",
  "Equipment rental - January",
  "Training session - Staff onboarding",
];

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(lastDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() - Math.floor(Math.random() * lastDays));
  const month = d.toLocaleString("en-US", { month: "short" });
  const day = d.getDate();
  const year = d.getFullYear();
  const hour = 8 + Math.floor(Math.random() * 10);
  const min = Math.floor(Math.random() * 60);
  return `${month} ${day}, ${year} ${hour.toString().padStart(2, "0")}:${min.toString().padStart(2, "0")}`;
}

export function getMockTransactions(count: number = 24): MockTransaction[] {
  const list: MockTransaction[] = [];
  for (let i = 1; i <= count; i++) {
    const amountValue = Math.round((Math.random() * 3000 + 200) * 100) / 100;
    const amountStr = new Intl.NumberFormat("de-DE", {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amountValue);
    list.push({
      id: `txn-${i}`,
      transactionId: `#TXN-2025-${String(i).padStart(3, "0")}`,
      dateTime: randomDate(90),
      service: randomItem(services),
      description: randomItem(descriptions),
      amount: amountStr,
      amountValue,
      status: randomItem(statuses),
    });
  }
  return list.sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
}

export const MOCK_TRANSACTIONS = getMockTransactions(24);
