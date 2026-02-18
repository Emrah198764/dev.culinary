"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface ProductCardSkeletonProps {
    viewMode?: "grid" | "list";
}

export default function ProductCardSkeleton({ viewMode = "grid" }: ProductCardSkeletonProps) {
    const { t } = useLanguage();

    if (viewMode === "list") {
        return (
            <Card className="border-gray-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-gray-800 animate-pulse flex flex-col md:flex-row h-auto md:h-48 animate-shimmer">
                <div className="w-full md:w-48 h-48 bg-gray-200 dark:bg-gray-700 flex-shrink-0 flex items-center justify-center relative">
                    <Loader2 className="w-8 h-8 text-gray-400 dark:text-gray-500 animate-spin" />
                </div>
                <CardContent className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                        <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-2" />
                        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/4 mb-4" />
                        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3 mb-2" />
                        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
                    </div>
                    <div className="flex items-center justify-between mt-4">
                        <div className="flex items-baseline gap-2">
                            <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-16" />
                            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-12" />
                        </div>
                        <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded w-32" />
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="border-gray-200 dark:border-gray-700 overflow-hidden bg-white dark:bg-gray-800 animate-pulse animate-shimmer">
            <div className="relative h-52 bg-gray-200 dark:bg-gray-700 overflow-hidden flex items-center justify-center">
                {/* Spinner inside the image area */}
                <div className="flex flex-col items-center gap-2">
                    <Loader2 className="w-10 h-10 text-gray-400 dark:text-gray-500 animate-spin" />
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase tracking-widest">
                        {t("common.loading")?.replace("...", "") || "Loading"}
                    </span>
                </div>

                {/* Badge Placeholder */}
                <div className="absolute top-3 left-3 w-16 h-5 bg-gray-300 dark:bg-gray-600 rounded" />

                {/* Icon Action Placeholders */}
                <div className="absolute top-3 right-3 flex flex-col gap-2">
                    <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-600" />
                    <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-600" />
                    <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-600" />
                </div>
            </div>
            <CardContent className="p-4">
                {/* Title */}
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />
                {/* Brand */}
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-4" />

                {/* Price/Unit Row */}
                <div className="flex items-center gap-2 mb-4">
                    <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-20" />
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-24" />
                </div>

                {/* Action Row */}
                <div className="flex items-center gap-2">
                    <div className="flex-1 flex items-center border border-gray-200 dark:border-gray-700 rounded-lg h-9" />
                    <div className="h-9 bg-gray-200 dark:bg-gray-700 rounded w-24" />
                </div>
            </CardContent>
        </Card>
    );
}
