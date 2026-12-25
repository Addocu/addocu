---
version: alpha
name: Addocu for Google Sheets
description: How the Sheets add-on (sidebar and dashboard) adapts the Addocu brand inside Google Workspace.
colors:
  primary: "#1A5DBB"
  primary-on-dark: "#73aaf2"
  secondary: "#00AEEF"
  neutral: "#FAFAFA"
  on-neutral: "#1A1A1A"
  muted: "#5F6368"
  success-text: "#2E7D32"
  error: "#DC2626"
  warning: "#B45309"
  border: "#E3E5E8"
  border-control: "#80868B"
  border-button: "#C4C7CC"
  disabled: "#ECEEF0"
typography:
  brand:
    fontFamily: Manrope
    fontWeight: 700
  body:
    fontFamily: Manrope
    fontWeight: 400
---

# Addocu for Google Sheets

## Overview

The brand source is `addocu-website/DESIGN.md` (Addocu blue `#1A5DBB`, the hexagon, Manrope).
This file records only how the add-on adapts it. The add-on lives inside Sheets, so it should read
as part of Workspace first and as Addocu second: brand in the sidebar logo, the primary action and links.

## Colors

- **Primary `#1A5DBB`:** buttons, links, focus, and "info" states (`--info` in the dashboard).
  There is no second blue; the dark dashboard uses `#73aaf2`, the same lifted blue as the graph panel.
- **Secondary text and planned features:** muted grey, 4.5:1 or more on its background.
- **Status colours** (`--success`, `--warning`, `--error`) mean state, not brand, and always come with
  an icon and text. Buttons are primary blue, never green.
- **Chart colours:** one per service, only for data. GTM `#1A5DBB` (dark `#4F8FE6`), GA4 `#D97706`,
  Looker Studio `#0F9D8A` (dark `#1FA88F`). They pass contrast and colour-blindness checks in both themes;
  the brand cyan and green do not.

## Typography

- **Manrope** in both views, as the brand. Sizes: 12, 13, 14, 16 and 20 px.
- **Loading:** Manrope (SIL OFL 1.1, variable 200–800) from Google Fonts. Apps Script HtmlService
  can't serve static files, inlining costs ~32 KB per open with no cache, and the user is already on
  Google, so Google Fonts is the right host here (the website self-hosts via `next/font`).

## Components

- **Buttons:** pill shape, 36 px. One filled button per view, for the audit. The rest are outlined or text.
- **Icons:** Material icons as inline SVG, only for state and controls. No emoji in views, menus, alerts
  or sheets.
- **Copy:** sentence case, short sentences. An error says what happened and how to fix it.
- **Dashboard header:** no logo. The dialog title already names Addocu.
- **Logo:** copy assets from `addocu-website/public/images/logos/addocu/`; the `docs/` copies here
  are mirrors, not sources.

## Do's and Don'ts

- Do change brand values in `addocu-website/DESIGN.md`, then mirror them here.
- Don't add gradients, purple, a second blue, or a brand green for UI states.
