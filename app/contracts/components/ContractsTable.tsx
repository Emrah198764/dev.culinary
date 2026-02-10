"use client";

import { useMemo } from "react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import { ColDef } from "ag-grid-community";
import { useTheme } from "@/contexts/ThemeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import type { MockContract } from "@/lib/mock-contracts";
import ContractActionsCellRenderer from "./ContractActionsCellRenderer";

import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";

ModuleRegistry.registerModules([AllCommunityModule]);

interface ContractsTableProps {
    rowData: MockContract[];
    totalCount: number;
}

function DateTimeCellRenderer({ value }: { value?: string }) {
    if (!value) return <span>—</span>;
    const parts = value.split("\n");
    return (
        <div className="flex flex-col justify-center h-full leading-tight">
            <span className="text-sm text-gray-900 dark:text-gray-100">{parts[0]}</span>
            {parts[1] && (
                <span className="text-xs text-gray-400 dark:text-gray-500">{parts[1]}</span>
            )}
        </div>
    );
}

export default function ContractsTable({ rowData, totalCount }: ContractsTableProps) {
    const { theme } = useTheme();
    const { t } = useLanguage();

    const columnDefs = useMemo<ColDef<MockContract>[]>(
        () => [
            {
                field: "brand",
                headerName: t("contractsPage.brand"),
                flex: 1.2,
                minWidth: 180,
            },
            {
                field: "dateTime",
                headerName: t("contractsPage.dateAndTime"),
                flex: 1,
                minWidth: 140,
                cellRenderer: DateTimeCellRenderer,
            },
            {
                field: "contractType",
                headerName: t("contractsPage.contractTypeColumn"),
                flex: 1.5,
                minWidth: 200,
            },
            {
                headerName: t("contractsPage.actions"),
                flex: 0.8,
                minWidth: 120,
                cellRenderer: ContractActionsCellRenderer,
                sortable: false,
                filter: false,
            },
        ],
        [t]
    );

    const defaultColDef = useMemo(
        () => ({
            sortable: true,
            filter: true,
            resizable: true,
        }),
        []
    );

    return (
        <>
            <div
                className={
                    theme === "dark"
                        ? "ag-theme-quartz-dark contracts-grid w-full"
                        : "ag-theme-quartz contracts-grid w-full"
                }
                style={{ height: 480 }}
            >
                <AgGridReact<MockContract>
                    rowData={rowData}
                    columnDefs={columnDefs}
                    defaultColDef={defaultColDef}
                    rowHeight={50}
                    pagination={true}
                    paginationPageSize={8}
                    paginationPageSizeSelector={[8, 16, 24]}
                    domLayout="normal"
                    suppressCellFocus={true}
                />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                    {t("contractsPage.showing")
                        .replace("{count}", String(rowData.length))
                        .replace("{total}", String(totalCount))}{" "}
                    {t("contractsPage.transactions")}
                </p>
            </div>
        </>
    );
}
