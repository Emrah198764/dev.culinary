/**
 * Mock contract data for Contracts Management page.
 * ERP'de henüz contract verisi olmadığı için geçici kullanım içindir.
 */

export type ContractType =
    | "Trademark Usage Agreement"
    | "Lieferando registration form"
    | "Lieferando contracts"
    | "Wolt contracts"
    | "Uber Eats contracts";

export interface MockContract {
    id: string;
    brand: string;
    dateTime: string;
    contractType: ContractType;
}

const brands = [
    "Burger Boost",
    "Chickenico",
    "Döner Kapsalon",
    "Doner menu",
    "Edel Weiss",
    "Monkey Donuts & Bubble Tea",
];

const contractTypes: ContractType[] = [
    "Trademark Usage Agreement",
    "Lieferando registration form",
    "Lieferando contracts",
    "Wolt contracts",
    "Uber Eats contracts",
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
    return `${month} ${day}, ${year}\n${hour.toString().padStart(2, "0")}:${min.toString().padStart(2, "0")}`;
}

export function getMockContracts(count: number = 24): MockContract[] {
    const list: MockContract[] = [];
    for (let i = 1; i <= count; i++) {
        list.push({
            id: `contract-${i}`,
            brand: randomItem(brands),
            dateTime: randomDate(90),
            contractType: randomItem(contractTypes),
        });
    }
    return list.sort(
        (a, b) =>
            new Date(b.dateTime.replace("\n", " ")).getTime() -
            new Date(a.dateTime.replace("\n", " ")).getTime()
    );
}

export const MOCK_CONTRACTS = getMockContracts(24);
