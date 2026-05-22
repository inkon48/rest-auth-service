# Login Page — UI Prompt
 
## Overview
 
Create a clean, modern **user login page** with a refined aesthetic. The page should feel secure, welcoming, and frictionless — suitable for a SaaS product or web application.
 
---
 
## Fields Required
 
| Field | Type | Placeholder | Notes |
|---|---|---|---|
| Email Address | `email` | `jane@example.com` | Required, validate format |
| Password | `password` | `Enter your password` | Required, show/hide toggle |
 
---
 
## Functional Requirements
 
- **Validation**: Highlight fields in red on blur if invalid (empty required fields, malformed email)
- **Password toggle**: Eye icon to reveal/hide password input
- **Remember me**: Checkbox below the password field — "Remember me for 30 days"
- **Forgot password link**: Aligned to the right of the password label — "Forgot password?"
- **Submit button**: Reads "Sign in"; shows a loading state on click
- **Register link**: Below the form — "Don't have an account? Create one"
- **Error state**: Show an inline error banner if credentials are wrong — "Incorrect email or password."
---
 
## Design Direction
 
- **Aesthetic**: Refined minimalism — generous whitespace, soft surfaces, confident typography
- **Font pairing**: A serif display font for the heading + a clean sans-serif for body/labels
- **Color**: Neutral background with a single accent color for the CTA button and focus states
- **Layout**: Centered card on a muted page background; max-width ~420px
- **Icons**: Outline icons (envelope, lock) inside each input on the left side
- **Motion**: Subtle fade-in on page load; smooth focus ring and error state transitions
---
 
## Optional / Nice-to-Have
 
- OAuth buttons (Google, GitHub) above the form with an "or continue with" divider
- Dark mode support using CSS variables
- Mobile-responsive layout (stacks naturally at narrow widths)
- Accessible labels and ARIA attributes on all inputs
---
 
## Deliverable
 
A single self-contained HTML file (or React `.jsx` component) with all styles and scripts included. No external dependencies beyond a web font and icon library loaded via CDN.