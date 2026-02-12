"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { useLanguage } from "@/contexts/LanguageContext";

export interface Product {
    id: string;
    name: string;
    itemGroup: string;
    image: string | null;
    price: number;
    uom: string;
    description: string;
    brand: string;
    // Add other fields needed for comparison
    [key: string]: any;
}

interface CompareContextType {
    compareList: Product[];
    addToCompare: (product: Product) => void;
    removeFromCompare: (productId: string) => void;
    clearCompare: () => void;
    isInCompare: (productId: string) => boolean;
}

const CompareContext = createContext<CompareContextType | undefined>(undefined);

export function CompareProvider({ children }: { children: React.ReactNode }) {
    const [compareList, setCompareList] = useState<Product[]>([]);
    const [isHydrated, setIsHydrated] = useState(false);
    const { t } = useLanguage();

    useEffect(() => {
        if (typeof window !== "undefined") {
            const stored = localStorage.getItem("compareList");
            if (stored) {
                try {
                    setCompareList(JSON.parse(stored));
                } catch (e) {
                    console.error("Failed to parse compare list", e);
                }
            }
            setIsHydrated(true);
        }
    }, []);

    useEffect(() => {
        if (isHydrated) {
            localStorage.setItem("compareList", JSON.stringify(compareList));
        }
    }, [compareList, isHydrated]);

    const addToCompare = useCallback((product: Product) => {
        setCompareList((prev) => {
            if (prev.find((p) => p.id === product.id)) {
                toast.info(t("shop.alreadyInCompare") || "Already in compare list");
                return prev;
            }
            if (prev.length >= 4) {
                toast.warning(t("shop.compareLimitReached") || "You can only compare up to 4 products");
                return prev;
            }
            toast.success(t("shop.addedToCompare") || "Added to compare list");
            return [...prev, product];
        });
    }, [t]);

    const removeFromCompare = useCallback((productId: string) => {
        setCompareList((prev) => prev.filter((p) => p.id !== productId));
    }, []);

    const clearCompare = useCallback(() => {
        setCompareList([]);
    }, []);

    const isInCompare = useCallback((productId: string) => {
        return compareList.some((p) => p.id === productId);
    }, [compareList]);

    if (!isHydrated) {
        return null;
    }

    return (
        <CompareContext.Provider value={{ compareList, addToCompare, removeFromCompare, clearCompare, isInCompare }}>
            {children}
        </CompareContext.Provider>
    );
}

export function useCompare() {
    const context = useContext(CompareContext);
    if (context === undefined) {
        throw new Error("useCompare must be used within a CompareProvider");
    }
    return context;
}
