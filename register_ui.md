# Register Page — UI Prompt

## Overview

Create a clean, modern **user registration page** with a refined aesthetic. The page should feel trustworthy, approachable, and polished — suitable for a SaaS product or web application.

---

## Fields Required

| Field | Type | Placeholder | Notes |
|---|---|---|---|
| Full Name | `text` | `Jane Smith` | Required |
| Email Address | `email` | `jane@example.com` | Required, validate format |
| Password | `password` | `Min. 8 characters` | Required, show/hide toggle |

---

## Functional Requirements

- **Validation**: Highlight fields in red on blur if invalid (empty required fields, malformed email, password under 8 characters)
- **Password toggle**: Eye icon to reveal/hide password input
- **Password strength meter**: 4-segment bar that updates as the user types (weak → fair → good → strong)
- **Submit button**: Reads "Create account"; shows a loading state on click
- **Sign-in link**: Below the form — "Already have an account? Sign in"
- **Terms notice**: Small text at the bottom — "By signing up, you agree to our Terms of Service and Privacy Policy"

---

## Design Direction

- **Aesthetic**: Refined minimalism — generous whitespace, soft surfaces, confident typography
- **Font pairing**: A serif display font for the heading + a clean sans-serif for body/labels
- **Color**: Neutral background with a single accent color for the CTA button and focus states
- **Layout**: Centered card on a muted page background; max-width ~420px
- **Icons**: Use outline icons (e.g. person, envelope, lock) inside each input on the left side
- **Motion**: Subtle fade-in on page load; smooth focus ring transitions

---

## Optional / Nice-to-Have

- OAuth buttons (Google, GitHub) below the form with an "or continue with" divider
- Dark mode support using CSS variables
- Mobile-responsive layout (stacks naturally at narrow widths)

---

## Deliverable

A single self-contained HTML file (or React `.jsx` component) with all styles and scripts included. No external dependencies beyond a web font and icon library loaded via CDN.