"use client";
import { useReportWebVitals } from "next/web-vitals";

// Real visitors' Core Web Vitals, measured in their own browser, sent to our API
export default function WebVitals() {
  useReportWebVitals(metric => {
    const body = JSON.stringify({ name: metric.name, value: metric.value, rating: metric.rating, page: location.pathname });
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/vitals`, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
  });
  return null;
}
