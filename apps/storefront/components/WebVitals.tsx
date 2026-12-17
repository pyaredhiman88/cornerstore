"use client";
import { useReportWebVitals } from "next/web-vitals";
import { BROWSER_API } from "@/lib/browser-api";

// Real visitors' Core Web Vitals, measured in their own browser, sent to our API
export default function WebVitals() {
  useReportWebVitals(metric => {
    const body = JSON.stringify({ name: metric.name, value: metric.value, rating: metric.rating, page: location.pathname });
    fetch(`${BROWSER_API}/vitals`, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
  });
  return null;
}
