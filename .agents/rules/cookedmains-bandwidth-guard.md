---
trigger: always_on
description: Mandatory Render bandwidth, egress, and billing impact warning for all CookedMains work
---

# CookedMains Bandwidth & Billing Guardrail (Mandatory Across All Chats)

Whenever proposing, adding, or modifying **any** feature, file, route, asset, or background task in **CookedMains** (`upsc-mains-evaluator`):

1. **Always Warn & Disclose Billing/Bandwidth Impact First**:
   - Explicitly include a **Billing & Bandwidth Impact Check** before or alongside any implementation.
   - Warn the user upfront if a change could increase Render **HTTP Responses** (`5 GB/month` free cap, `$0.15/GB` overage), **Service-Initiated Outbound**, **Instance Hours** (`750 hrs/month`), **Pipeline Minutes** (`500 min/month`), or **Supabase egress**.
2. **Strict Low-Cost Defaults**:
   - Never add 24/7 polling loops, large uncached `.json`/image payloads on Render, or `no-store` cache headers on large static pages.
   - Prefer **jsDelivr CDN** (`https://cdn.jsdelivr.net/gh/shivram0711/CookedMains@main/...` with `/static/` fallback) or compressed client-side assets for large static data/images, and protect SSR routes from aggressive scrapers in `static/robots.txt`.
   - When adding a new feature that carries *any* bandwidth or billing risk, warn the user clearly and offer a zero-cost/low-bandwidth alternative first.
