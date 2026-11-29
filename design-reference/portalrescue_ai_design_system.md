---
name: "PortalRescue AI Design System"
description: "A calm, trustworthy civic-tech SaaS design system for guiding Indian citizens through public-service portals in Hindi, Hinglish, and English."
---

## Overview

PortalRescue AI is an independent digital public-service assistance platform built to feel reliable, calm, and structured—never like an ordinary AI chatbot and never like an official government website. The visual language combines generous whitespace, crisp 1px structural borders, restrained muted-teal actions, and clear verification states so users under stress can immediately find their footing.

- **Target audience:** Indian citizens, students, and farmers navigating complex government portals across desktop and mobile devices in English, Hindi, or Hinglish.
- **Design style:** Corporate / Modern SaaS with subtle editorial clarity, tonal surface separation (`#FFFFFF` and `#F6F8FA`), and high-contrast navy typography (`#172B3A`).

## Colors

The palette anchors on crisp white (`#FFFFFF`) and very light grey (`#F6F8FA`) surfaces, deep navy (`#172B3A`) primary ink, slate grey (`#64748B`) secondary ink, muted teal (`#247B72`) for primary actions, and soft blue (`#EAF2FA`) for calm informational highlights. Semantic status colors are reserved strictly for portal health, verification states, and warnings.

- **Primary:** Muted teal (`#247B72`) for primary CTAs, active indicators, and key interactive controls.
- **Secondary Accent:** Soft blue (`#EAF2FA`) for informational badges, example chips, and calm callout containers.
- **Semantic Status:** Subtle green (`#15803D`), warm amber (`#B45309`), and muted red (`#B91C1C`) paired with soft tinted containers for verification badges and portal health.

```yaml
colors:
  primary: "#247B72"
  on-primary: "#FFFFFF"
  primary-hover: "#1D645D"
  primary-container: "#E6F3F1"
  on-primary-container: "#003732"
  secondary: "#EAF2FA"
  on-secondary: "#172B3A"
  surface: "#FFFFFF"
  on-surface: "#172B3A"
  surface-subtle: "#F6F8FA"
  on-surface-subtle: "#172B3A"
  surface-container: "#F1F5F9"
  on-surface-variant: "#475569"
  outline: "#CBD5E1"
  outline-subtle: "#E2E8F0"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#ECFDF5"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FFFBEB"
  on-warning-container: "#78350F"
  error: "#B91C1C"
  on-error: "#FFFFFF"
  error-container: "#FEF2F2"
  on-error-container: "#7F1D1D"
```

## Typography

**Inter** provides crisp geometric legibility for English and Hinglish UI, paired with **Noto Sans Devanagari** for clean Hindi script rendering and **JetBrains Mono** for domain names, timestamps, and verification codes.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-hi:
    fontFamily: "Noto Sans Devanagari"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop layouts use a centered **Fixed-Max-Width Grid** (`max-w-7xl`, 1280px within a 1440px viewport) with generous section rhythm (`64px`–`80px` vertical padding) and 12-column / 2-column / 3-column / 4-column CSS grids. Mobile layouts (`390px`) collapse to a single-column fluid stack with `16px` horizontal page padding and comfortable `44px` minimum touch targets. The Rescue Workspace uses a split two-column layout on desktop (`420px` conversation rail + fluid live-agent & rescue plan canvas) and stacked tabs/sections on mobile.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on tonal surface alternation (`surface` `#FFFFFF` vs. `surface-subtle` `#F6F8FA`) and crisp `1px` `outline-subtle` (`#E2E8F0`) borders rather than heavy drop shadows. Interactive cards use a subtle `shadow-sm` on hover with a gentle border shift. No glassmorphism, no `backdrop-blur` dependency, and no glowing gradients.

## Shapes

Corners are moderately rounded to feel approachable yet structured—never pill-bloated or boxy.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is calm, immediate, and functional. Button and link transitions resolve in `150ms` with `ease-out`; panel reveals and state transitions settle in `220ms`. Nothing loops endlessly or floats decoratively.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, plain-spoken, helpful, and transparent. Never use hype words ("Revolutionize", "Magic", "Seamlessly") or official government phrasing.
- **Capitalisation:** Sentence case for headings, buttons, and body copy; uppercase `label-sm` only for concise category eyebrows and verification status tags.
- **Transparency:** Always distinguish between illustrative sample data and live verified sources. Never show unverified AI guesses as official facts.
- **Languages:** Support English, Hinglish, and Hindi (`Noto Sans Devanagari`) naturally with an explicit language toggle and detected-language indicator.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
