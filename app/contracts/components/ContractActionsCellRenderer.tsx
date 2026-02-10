"use client";

import { Eye, Download, Ban } from "lucide-react";

export default function ContractActionsCellRenderer() {
    return (
        <div className="flex items-center gap-1 h-full">
            <button
                type="button"
                className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                title="View"
                aria-label="View"
            >
                <Eye className="w-4 h-4 text-amber-500" />
            </button>
            <button
                type="button"
                className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                title="Download"
                aria-label="Download"
            >
                <Download className="w-4 h-4 text-amber-500" />
            </button>
            <button
                type="button"
                className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                title="Cancel"
                aria-label="Cancel"
            >
                <Ban className="w-4 h-4 text-red-500" />
            </button>
        </div>
    );
}
