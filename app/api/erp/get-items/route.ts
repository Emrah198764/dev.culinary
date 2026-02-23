import { NextRequest, NextResponse } from "next/server";
import { formatToken } from "@/lib/erp";

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const token = process.env.ERP_API_TOKEN;
        const baseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL;

        if (!token || !baseUrl) {
            return NextResponse.json({ error: "Server configuration missing" }, { status: 500 });
        }

        const { searchParams } = new URL(req.url);
        const itemGroup = searchParams.get("item_group") || "";
        const brand = searchParams.get("brand") || "";
        const search = searchParams.get("search") || "";
        const page = parseInt(searchParams.get("page") || "1", 10);
        const limit = parseInt(searchParams.get("limit") || "20", 10);
        const supplier = searchParams.get("supplier") || "";
        const minPrice = searchParams.get("min_price") || "";
        const maxPrice = searchParams.get("max_price") || "";
        const sort = searchParams.get("sort") || "item_name asc";

        const fields = JSON.stringify([
            "name",
            "item_name",
            "item_group",
            "image",
            "standard_rate",
            "stock_uom",
            "description",
            "disabled",
            "brand",
            "custom_supplier_list"
        ]);

        const filters: any[] = [
            ["disabled", "=", 0],
            ["has_variants", "=", 0],
            ["is_sales_item", "=", 1]
        ];
        if (itemGroup && itemGroup !== "all") {
            filters.push(["item_group", "=", itemGroup]);
        }
        if (brand) {
            if (brand.includes(",")) {
                filters.push(["custom_supplier_list", "in", brand.split(",")]);
            } else {
                filters.push(["custom_supplier_list", "=", brand]);
            }
        }

        const allowedBrandsParam = searchParams.get("allowed_brands");
        if (allowedBrandsParam) {
            const allowedBrands = allowedBrandsParam.split(",").filter(Boolean);
            if (allowedBrands.length > 0) {
                // Filter by custom_supplier_list as that's where "Monkey Donuts" is stored
                filters.push(["custom_supplier_list", "in", allowedBrands]);
            }
        }
        if (search) {
            filters.push(["item_name", "like", `%${search}%`]);
        }
        if (minPrice) {
            filters.push(["standard_rate", ">=", parseFloat(minPrice)]);
        }
        if (maxPrice) {
            filters.push(["standard_rate", "<=", parseFloat(maxPrice)]);
        }

        const offset = (page - 1) * limit;

        // Map sort parameter to ERPNext field
        let orderBy = "item_name asc";
        if (sort === "price_asc") orderBy = "standard_rate asc";
        else if (sort === "price_desc") orderBy = "standard_rate desc";
        else if (sort === "name_asc") orderBy = "item_name asc";

        const url = `${baseUrl}/api/resource/Item?fields=${encodeURIComponent(fields)}&filters=${encodeURIComponent(JSON.stringify(filters))}&limit_page_length=${limit}&limit_start=${offset}&order_by=${encodeURIComponent(orderBy)}`;

        const res = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "Authorization": formatToken(token),
            },
            cache: "no-store",
        });

        if (!res.ok) {
            const errorText = await res.text();
            console.error("ERP get-items error:", errorText);
            return NextResponse.json({ error: "Failed to fetch items", details: errorText }, { status: 500 });
        }

        const result = await res.json();

        // Fetch disabled suppliers to filter them out
        let disabledSuppliers: string[] = [];
        try {
            const suppliersFields = JSON.stringify(["name", "disabled"]);
            const suppliersUrl = `${baseUrl}/api/resource/Supplier?fields=${encodeURIComponent(suppliersFields)}&limit_page_length=500`;
            const suppliersRes = await fetch(suppliersUrl, {
                headers: { "Authorization": formatToken(token) },
                cache: "no-store",
            });
            if (suppliersRes.ok) {
                const suppliersData = await suppliersRes.json();
                disabledSuppliers = (suppliersData?.data || [])
                    .filter((s: any) => Number(s.disabled) === 1)
                    .map((s: any) => s.name);
            }
        } catch (err) {
            console.error("Error fetching suppliers for filtering:", err);
        }

        const items = (result?.data || [])
            .filter((item: any) => !disabledSuppliers.includes(item.custom_supplier_list))
            .map((item: any) => {
                let imageUrl = null;
                if (item.image) {
                    const imgPath = item.image.startsWith("http")
                        ? new URL(item.image).pathname
                        : item.image;
                    imageUrl = `/api/erp/proxy-image?url=${encodeURIComponent(imgPath)}`;
                }
                return {
                    id: item.name,
                    name: item.item_name || item.name,
                    itemGroup: item.item_group || "",
                    image: imageUrl,
                    price: item.standard_rate || 0,
                    uom: item.stock_uom || "Nos",
                    description: item.description || "",
                    brand: item.brand || item.custom_supplier_list || "",
                };
            });

        // Get total count for pagination
        const countUrl = `${baseUrl}/api/resource/Item?filters=${encodeURIComponent(JSON.stringify(filters))}&limit_page_length=0`;
        let total = items.length;
        try {
            const countRes = await fetch(countUrl, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": formatToken(token),
                },
                cache: "no-store",
            });
            if (countRes.ok) {
                const countResult = await countRes.json();
                total = countResult?.data?.length || items.length;
            }
        } catch {
            // ignore count error, use items length
        }

        return NextResponse.json({
            success: true,
            items,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        });
    } catch (error: any) {
        console.error("Error fetching items:", error);
        return NextResponse.json({ error: error.message || "Failed to fetch items", success: false }, { status: 500 });
    }
}
