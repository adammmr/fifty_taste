# Phase 5 operational notes

## Socket.IO client contract

Connect to the API origin using Socket.IO and pass the current access token in the handshake auth object:

```js
import { io } from "socket.io-client";
const socket = io("http://localhost:7001", {
  auth: { token: accessToken },
  transports: ["websocket", "polling"]
});
socket.on("order:new", event => refreshOrders(event));
socket.on("order:updated", event => refreshOrder(event.orderId));
socket.on("kitchen:order-updated", event => refreshKitchenQueue());
socket.on("payment:updated", event => refreshPayment(event.orderId));
```

A staff member is joined to rooms for their assigned branches. An owner or administrator can request an additional branch room:

```js
socket.emit("branch:subscribe", branchId, acknowledgement => {
  if (!acknowledgement.success) console.error(acknowledgement.message);
});
```

The server authenticates the socket and rechecks that the membership and tenant remain active during connection. A socket connection is authenticated at connection time; clients should reconnect with a fresh access token after token refresh. Use REST endpoints for all mutations and authoritative reads.

## Operational limitations

- Socket.IO currently uses the in-process adapter. For horizontal API scaling, configure a Socket.IO Redis adapter and sticky sessions at the load balancer before running multiple API instances.
- Recipe deductions run in a MongoDB transaction when an order enters `preparing`; MongoDB replica-set support is required.
- Ingredients without a configured recipe are not deducted. Configure recipes before enabling live stock control for those products.
- Guest online orders are created as unpaid. Do not begin preparation until staff confirms the order and the appropriate payment workflow is complete.
- The guest tracking token is a bearer secret. Store it in a secure customer session and do not place it in analytics, logs, or publicly shared URLs.
- Public storefront routes are rate-limited. Add edge/WAF controls and monitoring before a high-traffic public launch.
