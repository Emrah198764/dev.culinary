"use client";

import { useCompare } from "@/contexts/CompareContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, X, RefreshCw, Package, Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function ComparePage() {
    const { compareList, removeFromCompare, clearCompare } = useCompare();
    const { t } = useLanguage();
    const router = useRouter();

    if (compareList.length === 0) {
        return (
            <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col items-center justify-center p-4">
                <div className="text-center max-w-md">
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm mb-6 inline-flex">
                        <Package className="w-16 h-16 text-gray-300 dark:text-gray-600" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">{t("shop.compareEmptyTitle") || "No products to compare"}</h1>
                    <p className="text-gray-500 dark:text-gray-400 mb-8">{t("shop.compareEmptyDesc") || "Add products to the comparison list to see them side by side."}</p>
                    <Link href="/shop">
                        <Button className="bg-green-600 hover:bg-green-700 text-white px-8 py-6 rounded-xl text-lg shadow-lg hover:shadow-xl transition-all">
                            {t("shop.backToShop") || "Back to Shop"}
                        </Button>
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            {/* Header */}
            <header className="bg-green-700 dark:bg-gray-800 text-white py-12 px-6 mb-8">
                <div className="max-w-7xl mx-auto text-center">
                    <h1 className="text-3xl md:text-4xl font-bold mb-4">{t("shop.compareTitle") || "Compare Products"}</h1>
                    <div className="flex items-center justify-center gap-4 text-sm opacity-80">
                        <Link href="/" className="hover:underline">Home</Link>
                        <span>•</span>
                        <Link href="/shop" className="hover:underline">Shop</Link>
                        <span>•</span>
                        <span>Compare</span>
                    </div>
                </div>
            </header>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
                {/* Actions Bar */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
                    <Link href="/shop">
                        <Button variant="ghost" className="text-gray-600 dark:text-gray-300 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 gap-2">
                            <ArrowLeft className="w-4 h-4" />
                            {t("shop.backToShopping") || "Back to Shopping"}
                        </Button>
                    </Link>

                    <Button
                        variant="outline"
                        onClick={clearCompare}
                        className="text-red-500 border-red-200 hover:bg-red-50 dark:border-red-900/30 dark:hover:bg-red-900/20 gap-2"
                    >
                        <X className="w-4 h-4" />
                        {t("shop.clearAll") || "Clear All"}
                    </Button>
                </div>

                {/* Comparison Table */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm overflow-hidden overflow-x-auto">
                    <table className="w-full min-w-[800px]">
                        <thead>
                            <tr>
                                <th className="p-6 text-left w-48 bg-gray-50 dark:bg-gray-900/50">
                                    <span className="text-lg font-bold text-gray-900 dark:text-gray-100">{t("shop.product") || "Product"}</span>
                                </th>
                                {compareList.map((product) => (
                                    <th key={product.id} className="p-6 min-w-[250px] align-top relative group">
                                        <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => removeFromCompare(product.id)}
                                                className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/30 text-red-500 flex items-center justify-center hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <div className="w-full aspect-square bg-gray-100 dark:bg-gray-700 rounded-xl overflow-hidden mb-4">
                                            {product.image ? (
                                                <Image src={product.image} alt={product.name} fill className="object-cover" unoptimized />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-300">
                                                    <Package className="w-12 h-12" />
                                                </div>
                                            )}
                                        </div>
                                        <h3 className="font-bold text-gray-900 dark:text-gray-100 text-lg mb-1">{product.name}</h3>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                            {/* Price */}
                            <tr>
                                <td className="p-6 font-semibold text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900/50">{t("shop.price") || "Price"}</td>
                                {compareList.map((product) => (
                                    <td key={product.id} className="p-6 text-center">
                                        <span className="text-xl font-bold text-orange-500">{product.price.toFixed(2)}€</span>
                                    </td>
                                ))}
                            </tr>

                            {/* Availability */}
                            <tr>
                                <td className="p-6 font-semibold text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900/50">{t("shop.availability") || "Availability"}</td>
                                {compareList.map((product) => (
                                    <td key={product.id} className="p-6 text-center">
                                        <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                                            {t("shop.inStock") || "In Stock"}
                                        </span>
                                    </td>
                                ))}
                            </tr>

                            {/* Description */}
                            <tr>
                                <td className="p-6 font-semibold text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900/50">{t("shop.description") || "Description"}</td>
                                {compareList.map((product) => (
                                    <td key={product.id} className="p-6 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                                        {product.description ? product.description.replace(/<[^>]*>/g, '') : "-"}
                                    </td>
                                ))}
                            </tr>

                            {/* Ratings (Mock) */}
                            <tr>
                                <td className="p-6 font-semibold text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900/50">{t("shop.ratings") || "Ratings & Reviews"}</td>
                                {compareList.map((product) => (
                                    <td key={product.id} className="p-6">
                                        <div className="flex flex-col items-center gap-1">
                                            <div className="flex text-yellow-400">
                                                <Star className="w-4 h-4 fill-current" />
                                                <Star className="w-4 h-4 fill-current" />
                                                <Star className="w-4 h-4 fill-current" />
                                                <Star className="w-4 h-4 fill-current" />
                                                <Star className="w-4 h-4 text-gray-300" />
                                            </div>
                                            <span className="text-xs text-gray-400">4.8 (124 reviews)</span>
                                        </div>
                                    </td>
                                ))}
                            </tr>

                            {/* Dimensions (Mock) */}
                            <tr>
                                <td className="p-6 font-semibold text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900/50">{t("shop.dimensions") || "Dimensions"}</td>
                                {compareList.map((product) => (
                                    <td key={product.id} className="p-6 text-center text-gray-600 dark:text-gray-400">
                                        50cm * 50cm * 50cm
                                    </td>
                                ))}
                            </tr>

                            {/* SKU */}
                            <tr>
                                <td className="p-6 font-semibold text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-900/50">{t("shop.sku") || "Sku"}</td>
                                {compareList.map((product) => (
                                    <td key={product.id} className="p-6 text-center text-gray-600 dark:text-gray-400 font-mono text-sm">
                                        {product.id}
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
