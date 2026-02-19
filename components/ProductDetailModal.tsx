"use client";

import { useEffect, useState, useCallback } from "react";
import { X, Minus, Plus, Star, ShoppingCart, Truck, Calendar, ShieldCheck, ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWishlist } from "@/contexts/WishlistContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

interface Product {
    id: string;
    name: string;
    itemGroup: string;
    image: string | null;
    price: number;
    uom: string;
    description: string;
    brand: string;
}

interface ProductDetailModalProps {
    product: Product;
    onClose: () => void;
    initialQuantity?: number;
    onQuantityChange?: (productId: string, quantity: number) => void;
}

export default function ProductDetailModal({ product, onClose, initialQuantity = 1, onQuantityChange }: ProductDetailModalProps) {
    const router = useRouter();
    const { t } = useLanguage();
    const { toggleWishlist, isInWishlist } = useWishlist();
    const [quantity, setQuantity] = useState(initialQuantity);
    const [selectedUnit, setSelectedUnit] = useState(product.uom || "Kg");
    const [selectedImageIndex, setSelectedImageIndex] = useState(0);

    // Mock data for specs (ERPNext doesn't provide these yet)
    const mockSpecs = {
        origin: "Germany",
        variety: "Standard",
        grade: "Premium A",
        organic: false,
        caseSize: `25 ${product.uom || "kg"}`,
        count: "~80-100 Pieces",
        shelfLife: "7-10 days",
        storage: "Cool & Dry",
    };

    const mockRating = 4.8;
    const mockReviews = 124;
    const mockOldPrice = product.price > 0 ? +(product.price * 1.17).toFixed(2) : 0;
    const mockDiscount = mockOldPrice > 0 ? Math.round(((mockOldPrice - product.price) / mockOldPrice) * 100) : 0;

    // Create image array (just the one image repeated for thumbnails)
    const images = product.image ? [product.image, product.image, product.image] : [];

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = "";
        };
    }, [handleKeyDown]);

    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) onClose();
    };

    const updateQuantity = (delta: number) => {
        const newVal = Math.max(1, quantity + delta);
        setQuantity(newVal);
        onQuantityChange?.(product.id, newVal);
    };

    // Stars
    const renderStars = (rating: number) => {
        const stars = [];
        for (let i = 1; i <= 5; i++) {
            stars.push(
                <Star
                    key={i}
                    className={`w-4 h-4 ${i <= Math.floor(rating) ? "text-yellow-400 fill-yellow-400" : i - 0.5 <= rating ? "text-yellow-400 fill-yellow-400" : "text-gray-300"}`}
                />
            );
        }
        return stars;
    };

    const cleanDescription = product.description
        ? product.description.replace(/<[^>]*>/g, "").substring(0, 120)
        : "";

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={handleBackdropClick}
        >
            <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
                {/* Close button */}
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-4 right-4 z-10 w-9 h-9 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                >
                    <X className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>

                <div className="flex flex-col md:flex-row">
                    {/* LEFT: Images */}
                    <div className="md:w-[45%] p-6">
                        {/* Main Image */}
                        <div className="w-full h-64 sm:h-80 md:h-96 bg-gray-50 dark:bg-gray-700 rounded-xl overflow-hidden mb-4 flex-shrink-0 flex items-center justify-center border border-gray-100 dark:border-gray-600 p-4">
                            {product.image ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={product.image}
                                    alt={product.name}
                                    className="w-full h-full object-contain"
                                />
                            ) : (
                                <div className="text-gray-300 dark:text-gray-500 text-6xl">📦</div>
                            )}
                        </div>

                        {/* Thumbnail Gallery */}
                        {images.length > 0 && (
                            <div className="flex gap-2">
                                {images.map((img, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => setSelectedImageIndex(idx)}
                                        className={`w-20 h-20 rounded-lg overflow-hidden border-2 transition-all flex-shrink-0 ${selectedImageIndex === idx
                                            ? "border-green-500 shadow-md"
                                            : "border-gray-200 dark:border-gray-600 hover:border-green-300"
                                            }`}
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={img} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* RIGHT: Details */}
                    <div className="md:w-[55%] p-6 md:pl-2">
                        {/* Title */}
                        <div className="flex justify-between items-start gap-4">
                            <h2
                                className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-1 cursor-pointer hover:text-green-600 transition-colors flex-1"
                                onClick={() => { onClose(); router.push(`/shop/product/${product.id}`); }}
                            >
                                {product.name}
                            </h2>
                            <button
                                onClick={(e) => { e.stopPropagation(); toggleWishlist(product.id); }}
                                className={`p-2 rounded-full border transition-all flex-shrink-0 ${isInWishlist(product.id)
                                    ? "bg-red-50 border-red-200 text-red-500"
                                    : "border-gray-200 dark:border-gray-700 hover:bg-red-50 hover:text-red-500 hover:border-red-200"
                                    }`}
                            >
                                <Heart className={`w-5 h-5 ${isInWishlist(product.id) ? "fill-current" : ""}`} />
                            </button>
                        </div>

                        <div className="flex items-center justify-between mb-3">
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                {mockSpecs.grade} - {product.brand || product.itemGroup}
                            </p>
                            <Link
                                href={`/shop/product/${product.id}`}
                                onClick={onClose}
                                className="text-xs font-bold text-green-600 hover:underline"
                            >
                                {t("shop.viewFullDetails") || "View Full Details"} &rarr;
                            </Link>
                        </div>

                        {/* Rating + Reviews + Stock Badge */}
                        <div className="flex items-center gap-3 mb-4 flex-wrap">
                            <div className="flex items-center gap-1">
                                {renderStars(mockRating)}
                            </div>
                            <span className="text-sm text-gray-600 dark:text-gray-400">
                                {mockRating} ({mockReviews} {t("shop.reviews") || "reviews"})
                            </span>
                            <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 text-xs font-semibold rounded-full">
                                {t("shop.inStockBadge") || "In Stock"}
                            </span>
                        </div>

                        {/* Price */}
                        <div className="mb-1">
                            <div className="flex items-baseline gap-3">
                                <span className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                                    {product.price.toFixed(2)} €
                                </span>
                                <span className="text-sm text-gray-400 dark:text-gray-500">
                                    {t("shop.perCase") || "per case"}
                                </span>
                                {mockOldPrice > product.price && (
                                    <span className="text-sm text-gray-400 line-through">
                                        {mockOldPrice.toFixed(2)}€
                                    </span>
                                )}
                            </div>
                            {mockDiscount > 0 && (
                                <p className="text-xs text-green-600 dark:text-green-400 mt-1 font-medium">
                                    Save {(mockOldPrice - product.price).toFixed(2)}€ ({mockDiscount}% off) · Bulk pricing available
                                </p>
                            )}
                        </div>

                        {/* Quantity + Unit Selector */}
                        <div className="flex items-center gap-4 my-5">
                            <span className="text-sm text-gray-600 dark:text-gray-400 font-medium">
                                {t("shop.quantity")}:
                            </span>
                            <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => updateQuantity(-1)}
                                    className="px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
                                >
                                    <Minus className="w-4 h-4" />
                                </button>
                                <span className="px-5 py-2 text-base font-semibold text-gray-900 dark:text-gray-100 min-w-[48px] text-center border-x border-gray-300 dark:border-gray-600">
                                    {quantity}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => updateQuantity(1)}
                                    className="px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>

                            <span className="text-sm text-gray-600 dark:text-gray-400 font-medium">
                                {t("shop.unitLabel") || "Unit"}:
                            </span>
                            <select
                                value={selectedUnit}
                                onChange={(e) => setSelectedUnit(e.target.value)}
                                className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500"
                            >
                                <option value={product.uom}>{product.uom}</option>
                            </select>
                        </div>

                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                            {mockSpecs.caseSize} {t("shop.perCase") || "per case"}
                        </p>

                        {/* Add to Cart button */}
                        <button
                            type="button"
                            className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors mb-5 text-base shadow-md hover:shadow-lg"
                        >
                            {t("shop.addToCart")} <ShoppingCart className="w-5 h-5" />
                        </button>

                        {/* Delivery Info */}
                        <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 mb-5 space-y-2.5">
                            <div className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
                                <Truck className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" />
                                <span>{t("shop.freeDelivery") || "Free delivery on orders over 100€"}</span>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
                                <Calendar className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" />
                                <span>{t("shop.nextDelivery") || "Next delivery: 25/01/2026 - 8:00 to 14:00"}</span>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
                                <ShieldCheck className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" />
                                <span>{t("shop.freshnessGuarantee") || "Freshness guaranteed or money back"}</span>
                            </div>
                        </div>

                        {/* Product Specifications */}
                        <div className="border-t border-gray-200 dark:border-gray-700 pt-5">
                            <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-4">
                                {t("shop.productSpecs") || "Product Specifications"}
                            </h3>
                            <div className="grid grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.origin") || "Origin"}:</span>
                                    <span className="text-gray-800 dark:text-gray-200 font-medium">{mockSpecs.origin}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.caseSize") || "Case Size"}:</span>
                                    <span className="text-gray-800 dark:text-gray-200 font-medium">{mockSpecs.caseSize}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.variety") || "Variety"}:</span>
                                    <span className="text-gray-800 dark:text-gray-200 font-medium">{mockSpecs.variety}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.count") || "Count"}:</span>
                                    <span className="text-gray-800 dark:text-gray-200 font-medium">{mockSpecs.count}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.grade") || "Grade"}:</span>
                                    <span className="text-gray-800 dark:text-gray-200 font-medium">{mockSpecs.grade}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.shelfLife") || "Shelf Life"}:</span>
                                    <span className="text-gray-800 dark:text-gray-200 font-medium">{mockSpecs.shelfLife}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.organic") || "Organic"}:</span>
                                    <span className={`font-medium ${mockSpecs.organic ? "text-green-600 dark:text-green-400" : "text-gray-800 dark:text-gray-200"}`}>
                                        {mockSpecs.organic ? "Certified" : "No"}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500 dark:text-gray-400">{t("shop.storage") || "Storage"}:</span>
                                    <span className="text-gray-800 dark:text-gray-200 font-medium">{mockSpecs.storage}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
