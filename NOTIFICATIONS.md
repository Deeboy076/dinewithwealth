# Automated Order Notifications

The checkout sends order data to `/api/orders`. The server can notify the restaurant through Resend email and Twilio SMS.

## Start locally

1. Copy `.env.example` to `.env`.
2. Add the provider credentials.
3. Run `node --env-file=.env server.js`.

## Resend

Set `RESEND_API_KEY`, `EMAIL_FROM`, and `RESTAURANT_EMAIL`. Verify the sending domain before using a custom `EMAIL_FROM` address.

## Twilio

Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, and `RESTAURANT_SMS_NUMBER`.

A configured provider receives the customer name, phone, optional email, delivery address, order items, and estimated total. Email and SMS are optional and can be enabled independently.
