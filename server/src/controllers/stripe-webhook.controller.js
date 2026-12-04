import { ObjectId } from "mongodb";

export function createStripeWebhookController({ database, stripe, webhookSecret }) {
  return async function handleStripeWebhook(request, response) {
    if (!stripe || !webhookSecret) {
      return response.status(503).send("Stripe webhook is not configured.");
    }

    let event;
    try {
      event = stripe.webhooks.constructEvent(
        request.body,
        request.headers["stripe-signature"],
        webhookSecret,
      );
    } catch {
      return response.status(400).send("Invalid Stripe webhook signature.");
    }

    try {
      const session = event.data.object;
      const rawOrderId = session.metadata?.orderId;
      if (!ObjectId.isValid(rawOrderId)) return response.json({ received: true });
      const orderId = new ObjectId(rawOrderId);
      const buyerId = session.client_reference_id || session.metadata?.buyerId;
      const orders = database.collection("orders");

      if (event.type === "checkout.session.completed" && session.payment_status === "paid") {
        const shippingDetails = session.shipping_details || session.collected_information?.shipping_details;
        await orders.updateOne(
          { _id: orderId, buyerId, status: "checkout_pending" },
          {
            $set: {
              status: "paid",
              stripeSessionId: session.id,
              paidAt: new Date(),
              updatedAt: new Date(),
              ...(shippingDetails ? { shippingDetails } : {}),
            },
          },
        );
      }

      if (event.type === "checkout.session.expired") {
        const order = await orders.findOneAndUpdate(
          { _id: orderId, buyerId, status: "checkout_pending" },
          { $set: { status: "expired", updatedAt: new Date() } },
          { returnDocument: "after" },
        );
        if (order) {
          await database.collection("products").updateOne(
            { _id: order.productId, shopId: order.shopId },
            { $inc: { stockQuantity: order.quantity }, $set: { updatedAt: new Date() } },
          );
        }
      }

      return response.json({ received: true });
    } catch (error) {
      console.error("Stripe webhook processing failed:", error);
      return response.status(500).send("Stripe webhook processing failed.");
    }
  };
}