FIFTY TASTE PUBLIC WEBSITE

The Express application serves the public website and the staff workspace from the same origin.

Public pages:
  /                         Public landing page
  /our-menu.html            Live restaurant menu
  /order-online.html        Customer cart and checkout
  /reservations.html        Customer reservation requests
  /customer-register.html   Customer account registration
  /customer-login.html      Customer account sign in
  /my-account.html          Customer account overview
  /my-orders.html            Customer order history
  /account-order.html?id=ID Customer order details and payment continuation
  /my-profile.html          Profile and saved delivery addresses

Staff pages:
  /login.html               Staff sign in
  /index.html               Staff dashboard
  /orders.html              Order management
  /kitchen.html             Kitchen display

The public website reads restaurant identity, active branches and menu data from the API. Customer pages use the existing authenticated customer-portal endpoints. Reservations are requests and remain unconfirmed until restaurant staff approve them.

Configuration is served by /app-config.js. Keep RESTAURANT_SLUG aligned with the existing restaurant record in MongoDB.
