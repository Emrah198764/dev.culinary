"use client";

import { Search } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface ContractsFiltersProps {
    dateRange: string;
    onDateRangeChange: (value: string) => void;
    contractTypeFilter: string;
    onContractTypeChange: (value: string) => void;
    searchQuery: string;
    onSearchChange: (value: string) => void;
}

export default function ContractsFilters({
    dateRange,
    onDateRangeChange,
    contractTypeFilter,
    onContractTypeChange,
    searchQuery,
    onSearchChange,
}: ContractsFiltersProps) {
    const { t } = useLanguage();

    return (
        <div className="flex flex-wrap items-end gap-6 mb-4">
            <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("contractsPage.dateRange")}
                </label>
                <select
                    value={dateRange}
                    onChange={(e) => onDateRangeChange(e.target.value)}
                    className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm min-w-[140px]"
                >
                    <option value="last7">{t("contractsPage.last7Days")}</option>
                    <option value="last30">{t("contractsPage.last30Days")}</option>
                    <option value="last90">{t("contractsPage.last90Days")}</option>
                </select>
            </div>

            <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("contractsPage.contractType")}
                </label>
                <select
                    value={contractTypeFilter}
                    onChange={(e) => onContractTypeChange(e.target.value)}
                    className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm min-w-[160px]"
                >
                    <option value="all">{t("contractsPage.allContracts")}</option>
                    <option value="Trademark Usage Agreement">Trademark Usage Agreement</option>
                    <option value="Lieferando registration form">Lieferando registration form</option>
                    <option value="Lieferando contracts">Lieferando contracts</option>
                    <option value="Wolt contracts">Wolt contracts</option>
                    <option value="Uber Eats contracts">Uber Eats contracts</option>
                </select>
            </div>

            <div className="flex flex-col gap-1 flex-1 min-w-[200px] max-w-sm">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 sr-only">
                    {t("contractsPage.searchContracts")}
                </label>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input
                        type="text"
                        placeholder={t("contractsPage.searchContracts")}
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 pl-9 pr-3 py-2 text-sm"
                    />
                </div>
            </div>
        </div>
    );
}
