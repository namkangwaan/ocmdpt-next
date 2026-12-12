# oCMD Design System Documentation

**Version:** v0.05  
**Date:** 2026-04-13  
**Status:** Production Ready

---

## 🎨 Design Tokens

### Color Palette

#### Primary Colors

```css
/* Primary - Government Blue */
--primary: #1B3D7A;        /* Main brand color */
--primary-50: #F0F4FF;     /* Lightest background */
--primary-100: #E0E9FF;    /* Subtle backgrounds */
--primary-200: #C7D5FE;    /* Borders, dividers */
--primary-500: #5B7FC7;    /* Hover states */
--primary-600: #1B3D7A;    /* Default */
--primary-700: #163166;    /* Pressed states */
```

#### Semantic Colors

```css
/* Success - Emerald */
--success: #059669;
--success-50: #ECFDF5;
--success-100: #D1FAE5;
--success-600: #059669;
--success-700: #047857;

/* Warning - Amber */
--warning: #D97706;
--warning-50: #FFFBEB;
--warning-100: #FEF3C7;
--warning-600: #D97706;
--warning-700: #B45309;

/* Error - Rose */
--error: #E11D48;
--error-50: #FFF1F2;
--error-100: #FFE4E6;
--error-600: #E11D48;
--error-700: #BE123C;

/* Info - Sky */
--info: #0284C7;
--info-50: #F0F9FF;
--info-100: #E0F2FE;
--info-600: #0284C7;
--info-700: #0369A1;
```

#### Neutral Colors

```css
/* Slate Gray Scale */
--slate-50: #F8FAFC;
--slate-100: #F1F5F9;
--slate-200: #E2E8F0;
--slate-300: #CBD5E1;
--slate-400: #94A3B8;
--slate-500: #64748B;
--slate-600: #475569;
--slate-700: #334155;
--slate-800: #1E293B;
--slate-900: #0F172A;

/* Surface */
--surface: #FFFFFF;
--surface-secondary: #F8FAFC;
```

---

### Typography

#### Font Families

```css
/* Thai Fonts */
--font-thai: 'Noto Sans Thai Looped', sans-serif;      /* Body text */
--font-thai-display: 'Noto Sans Thai', sans-serif;     /* Headings */

/* Monospace */
--font-mono: 'Noto Sans Mono', monospace;              /* Code, data */
```

#### Font Sizes

```css
/* Micro Labels (use sparingly) */
text-xs         /* 12px - Minimum for Thai */

/* Body Text */
text-sm         /* 14px - Secondary text */
text-base       /* 16px - Default body */
text-lg         /* 18px - Emphasized body */

/* Headings */
text-xl         /* 20px - H4 */
text-2xl        /* 24px - H3 */
text-3xl        /* 30px - H2 */
text-4xl        /* 36px - H1 */
```

#### Font Weights

```css
/* Approved Weights */
font-medium     /* 500 - Labels, secondary text */
font-semibold   /* 600 - Buttons, interactive */
font-bold       /* 700 - Headings, emphasis */

/* ❌ NEVER USE */
/* font-black (900) - AI tell-sign, eliminated */
```

#### Line Heights

```css
/* Tight (display text) */
leading-tight   /* 1.25 - Headings */

/* Normal (body text) */
leading-normal  /* 1.5 - Default */
leading-relaxed /* 1.625 - Long form */

/* Loose (data, numbers) */
leading-loose   /* 2.0 - Spacious layouts */
```

---

### Spacing

#### Base Scale (4px grid)

```css
/* Small Spacing */
space-y-1  /* 4px */
space-y-2  /* 8px */
space-y-3  /* 12px */
space-y-4  /* 16px */

/* Medium Spacing */
space-y-5  /* 20px */
space-y-6  /* 24px */
space-y-8  /* 32px */

/* Large Spacing */
space-y-10  /* 40px */
space-y-12  /* 48px */
space-y-16  /* 64px */
```

#### Component Spacing

```tsx
// Buttons
className="px-4 py-2"      /* Default */
className="px-6 py-3"      /* Large */
className="px-3 py-1.5"    /* Small */

// Cards
className="p-4"            /* Compact */
className="p-6"            /* Default */
className="p-8"            /* Spacious */

// Forms
className="space-y-4"      /* Default gap */
className="space-y-6"      /* Comfortable */
```

---

### Border Radius

#### Approved Values

```css
/* Small (interactive elements) */
rounded     /* 4px - Checkboxes, small badges */
rounded-md  /* 6px - Inputs, small buttons */
rounded-lg  /* 8px - Buttons, cards, modals */

/* Medium (containers) */
rounded-xl  /* 12px - Cards, panels */

/* Large (feature sections) */
rounded-2xl /* 16px - Hero sections, large modals */
rounded-3xl /* 24px - Special feature cards */

/* ❌ NEVER USE */
/* rounded-[2rem], rounded-[2.5rem], rounded-[3rem] - Arbitrary values eliminated */
/* rounded-2xl on buttons - Too large for interactive elements */
```

---

### Shadows

#### Elevation Levels

```css
/* No shadow (flat design) */
shadow-none

/* Subtle (cards, panels) */
shadow-sm   /* Default for most cards */

/* Medium (dropdowns, modals) */
shadow      /* Default dropdown */
shadow-md   /* Elevated panels */

/* Large (overlays, popovers) */
shadow-lg   /* Modal overlays */
shadow-xl   /* Premium overlays */

/* ❌ NEVER USE */
/* shadow-lg shadow-primary/20 - AI tell-sign, eliminated */
```

---

## 🧩 Component Patterns

### Buttons

#### Primary Button

```tsx
<button className="inline-flex items-center justify-center px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg transition-colors hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed">
  บันทึก
</button>
```

**Variants:**

```tsx
// Secondary
className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"

// Destructive
className="bg-rose-600 text-white hover:bg-rose-700"

// Ghost
className="bg-transparent text-primary hover:bg-primary-50"

// Link
className="text-primary underline hover:text-primary-700"
```

**Sizes:**

```tsx
// Small
className="px-3 py-1.5 text-xs"

// Default
className="px-4 py-2 text-sm"

// Large
className="px-6 py-3 text-base"
```

---

### Form Inputs

#### Text Input

```tsx
<div className="space-y-2">
  <label htmlFor="email" className="text-sm font-medium text-slate-700">
    อีเมล
  </label>
  <input
    id="email"
    type="email"
    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
    placeholder="example@example.com"
  />
</div>
```

**States:**

```tsx
// Error
className="border-rose-300 focus:ring-rose-500"

// Success
className="border-emerald-300 focus:ring-emerald-500"

// Disabled
className="bg-slate-50 text-slate-400 cursor-not-allowed"
```

---

### Cards

#### Standard Card

```tsx
<div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
  <h3 className="text-lg font-bold text-slate-900 mb-2">
    ชื่อการ์ด
  </h3>
  <p className="text-sm text-slate-600">
    คำอธิบายการ์ด
  </p>
</div>
```

**Variants:**

```tsx
// Interactive (hover)
className="hover:shadow-md transition-shadow cursor-pointer"

// Elevated
className="shadow-md border-transparent"

// Outlined
className="border-2 border-slate-200 shadow-none"
```

---

### Badges

#### Status Badge

```tsx
<span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-700">
  สำเร็จ
</span>
```

**Semantic Colors:**

```tsx
// Success
className="bg-emerald-100 text-emerald-700"

// Warning
className="bg-amber-100 text-amber-700"

// Error
className="bg-rose-100 text-rose-700"

// Info
className="bg-sky-100 text-sky-700"

// Neutral
className="bg-slate-100 text-slate-700"
```

---

### Tables

#### Data Table

```tsx
<div className="overflow-x-auto rounded-xl border border-slate-200">
  <table className="min-w-full divide-y divide-slate-200">
    <thead className="bg-slate-50">
      <tr>
        <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
          หัวข้อ
        </th>
        <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide">
          ค่า
        </th>
      </tr>
    </thead>
    <tbody className="bg-white divide-y divide-slate-100">
      <tr>
        <td className="px-6 py-4 text-sm text-slate-900">ข้อมูล</td>
        <td className="px-6 py-4 text-sm text-slate-600">ค่า</td>
      </tr>
    </tbody>
  </table>
</div>
```

---

## 📱 Responsive Breakpoints

### Mobile-First Approach

```css
/* Default: Mobile (< 640px) */
/* Base styles */

/* Tablet (≥ 640px) */
sm:min-h-[400px]

/* Laptop (≥ 768px) */
md:grid-cols-2

/* Desktop (≥ 1024px) */
lg:grid-cols-3

/* Large Desktop (≥ 1280px) */
xl:grid-cols-4

/* Extra Large (≥ 1536px) */
2xl:container
```

### Container Widths

```css
max-w-sm    /* 640px - Small content */
max-w-md    /* 768px - Medium content */
max-w-lg    /* 1024px - Large content */
max-w-xl    /* 1280px - XL content */
max-w-2xl   /* 1536px - 2XL content */
max-w-7xl   /* 1280px - Full container */
```

---

## ♿ Accessibility Guidelines

### Color Contrast

```css
/* Minimum AA Compliance */
text-slate-600 on bg-white    /* 5.0:1 ✅ */
text-white on bg-primary      /* 8.1:1 ✅ */

/* Avoid */
text-emerald-600 on bg-emerald-100  /* 3.8:1 ⚠️ */
text-amber-600 on bg-amber-100      /* 2.9:1 ❌ */
```

### Focus Indicators

```css
/* Default focus */
:focus-visible {
  @apply outline-none ring-2 ring-primary ring-offset-2;
}

/* Input focus */
.input:focus-visible {
  @apply ring-2 ring-primary ring-offset-0;
}
```

### Touch Targets

```tsx
/* Minimum size: 44x44px */
<button className="min-w-[44px] min-h-[44px] p-3">
  <Icon className="w-5 h-5" />
</button>
```

---

## 🚫 Anti-Patterns (Eliminated)

### Typography

```tsx
// ❌ NEVER USE
className="font-black"              /* Too heavy, AI tell-sign */
className="text-[10px]"             /* Too small for Thai */
className="text-[9px]"              /* Way too small */
className="uppercase tracking-widest"  /* Breaks Thai characters */

// ✅ USE INSTEAD
className="font-semibold"           /* Interactive */
className="font-bold"               /* Headings */
className="text-xs"                 /* Minimum 12px */
className="tracking-normal"         /* Thai text */
```

### Spacing & Borders

```tsx
// ❌ NEVER USE
className="rounded-[2rem]"          /* Arbitrary value */
className="rounded-[2.5rem]"        /* Arbitrary value */
className="rounded-2xl"             /* On buttons (too large) */

// ✅ USE INSTEAD
className="rounded-lg"              /* Buttons: 8px */
className="rounded-xl"              /* Cards: 12px */
className="rounded-2xl"             /* Hero sections only */
```

### Shadows & Motion

```tsx
// ❌ NEVER USE
className="shadow-lg shadow-primary/20"  /* AI tell-sign */
className="hover:-translate-y-px"        /* Lift effect */
className="transition-all"               /* Performance issue */

// ✅ USE INSTEAD
className="shadow-sm"                    /* Subtle shadow */
className="transition-colors"            /* Specific property */
className="hover:bg-primary-700"         /* Color change */
```

---

## 📖 Usage Examples

### Dashboard Card

```tsx
<div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
  <div className="flex items-center justify-between mb-4">
    <h3 className="text-lg font-bold text-slate-900">
      คำสั่งทั้งหมด
    </h3>
    <FileText className="w-5 h-5 text-slate-400" aria-hidden="true" />
  </div>
  <p className="text-3xl font-bold text-slate-900 mb-1">
    {totalOrders}
  </p>
  <p className="text-sm text-slate-500">
    ปีงบประมาณ {fiscalYear}
  </p>
</div>
```

### Status Badge with Icon

```tsx
<span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
  <CheckCircle className="w-3 h-3" aria-hidden="true" />
  สำเร็จ
</span>
```

### Form with Validation

```tsx
<div className="space-y-2">
  <label htmlFor="email" className="text-sm font-medium text-slate-700">
    อีเมล <span className="text-rose-500">*</span>
  </label>
  <input
    id="email"
    type="email"
    required
    aria-describedby="email-error"
    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
  />
  {error && (
    <p id="email-error" className="text-xs text-rose-600 flex items-center gap-1">
      <AlertCircle className="w-3 h-3" aria-hidden="true" />
      {error}
    </p>
  )}
</div>
```

---

## 🔧 Implementation Checklist

### For New Components

- [ ] Follow design token values (no arbitrary values)
- [ ] Use semantic color names
- [ ] Include proper ARIA labels
- [ ] Ensure 44x44px minimum touch targets
- [ ] Test keyboard navigation
- [ ] Verify color contrast (WCAG AA)
- [ ] Add focus indicators
- [ ] Document in Storybook

### For New Pages

- [ ] Use semantic HTML (header, main, footer)
- [ ] Maintain heading hierarchy (h1 → h2 → h3)
- [ ] Add skip links
- [ ] Test responsive breakpoints
- [ ] Verify mobile touch targets
- [ ] Check loading states
- [ ] Add error states

---

**Status:** ✅ Production Ready  
**Last Updated:** 2026-04-13  
**Maintained By:** Design System Team
