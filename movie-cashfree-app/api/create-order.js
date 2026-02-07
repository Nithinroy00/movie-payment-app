export default async function handler(req, res) {
    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }
  
    const orderId = "order_" + Date.now();
  
    const response = await fetch("https://sandbox.cashfree.com/pg/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-client-id": process.env.CF_APP_ID,
        "x-client-secret": process.env.CF_SECRET_KEY,
        "x-api-version": "2022-09-01",
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: 1000,
        order_currency: "INR",
        customer_details: {
          customer_id: "nithin_1",
          customer_email: "nithin@test.com",
          customer_phone: "6302898989",
        },
        order_meta: {
          return_url:
            "http://localhost:5173/payment-success?order_id={order_id}",
        },
      }),
    });
  
    const data = await response.json();
    res.status(200).json(data);
  }
  