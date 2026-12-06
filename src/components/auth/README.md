# src/components/auth

The sign-in pages and the account page.

- `auth-form.tsx`, `google-button.tsx` and `sign-out-button.tsx`: the sign-in and sign-up forms, the Google button and the sign-out button.
- `account-ui.tsx`, `account-theme.tsx` and `account.module.css`: the look of those pages: icons, the brand, the sign-in artwork, and the light and dark theme with its toggle.
- `change-password-dialog.tsx`: the dialog for changing a password.
- `profile-photo-form.tsx`: choosing, framing and saving a profile photo.
- `units-form.tsx` and `rest-alerts-form.tsx`: the account settings for kilograms or pounds, kilometres or miles, and the rest-end alerts.
- `billing-controls.tsx`, `billing-panel.tsx` and `trial-button.tsx`: the billing panel, with start trial and the Stripe buttons.

The `.test.tsx` files test the billing controls, Google button, profile photo form, rest alerts form and units form. The logic is in `src/lib/auth/`, `src/lib/billing/` and `src/lib/units/`.
