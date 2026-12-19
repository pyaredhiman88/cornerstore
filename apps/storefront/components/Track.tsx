"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/track";

// A page view each time the address changes; on a product page, a product view too
export default function Track({ productId }: { productId?: number }) {
  const path = usePathname();
  useEffect(() => {
    if (productId) track("product_view", { productId });
    else track("page_view");
  }, [path, productId]);
  return null;
}
